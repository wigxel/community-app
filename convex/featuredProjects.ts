import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";

// Keep in sync with FEATURED_LIMIT in convex/project.ts.
const FEATURED_LIMIT = 20;
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
// Upper bound on favourites read per window, well under Convex's 32,000
// documents-scanned limit. A window busier than this is truncated, and the
// oldest favourites in it win.
const MAX_FAVOURITES_PER_WINDOW = 20_000;

/** A project's tally inside one 30-day window. */
type WindowEntry = {
  projectId: Id<"project">;
  windowCount: number;
};

/** The few fields the snapshot needs from a project document. */
type ProjectSummary = {
  projectId: Id<"project">;
  favouriteCount: number | null;
  projectCreationTime: number;
};

/** A window entry joined with its project, ready to rank. */
type Ranked = WindowEntry & {
  favouriteCount: number;
  projectCreationTime: number;
};

type SnapshotEntry = {
  projectId: Id<"project">;
  favouriteCount: number;
};

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Tally favourites per project, in no particular order. */
const tallyByProject = (
  favourites: Doc<"projectFavourites">[],
): WindowEntry[] =>
  [
    ...favourites.reduce(
      (counts, favourite) =>
        counts.set(
          favourite.projectId,
          (counts.get(favourite.projectId) ?? 0) + 1,
        ),
      new Map<Id<"project">, number>(),
    ),
  ].map(([projectId, windowCount]) => ({ projectId, windowCount }));

/** Window count first, then newer project. */
const byRank = (a: Ranked, b: Ranked) =>
  b.windowCount - a.windowCount ||
  b.projectCreationTime - a.projectCreationTime;

/**
 * Join candidates with their project docs, drop anything already featured,
 * and take the top `slots`.
 */
const pickSlots = (
  takenIds: ReadonlySet<Id<"project">>,
  candidates: readonly WindowEntry[],
  projects: readonly ProjectSummary[],
  slots: number,
): SnapshotEntry[] => {
  const projectsById = new Map(projects.map((p) => [p.projectId, p]));

  return candidates
    .flatMap((candidate) => {
      const project = projectsById.get(candidate.projectId);
      return project
        ? [
            {
              projectId: candidate.projectId,
              windowCount: candidate.windowCount,
              favouriteCount: project.favouriteCount ?? candidate.windowCount,
              projectCreationTime: project.projectCreationTime,
            },
          ]
        : [];
    })
    .sort(byRank)
    .filter((entry) => !takenIds.has(entry.projectId))
    .slice(0, slots)
    .map(({ projectId, favouriteCount }) => ({ projectId, favouriteCount }));
};

// ---------------------------------------------------------------------------
// Internal query – favourite counts per project within [start, end), highest
// first, limited to the top `limit`. One index range, no per-project reads.
// ---------------------------------------------------------------------------
export const rankWindow = internalQuery({
  args: { start: v.number(), end: v.number(), limit: v.number() },
  async handler(ctx, { start, end, limit }): Promise<WindowEntry[]> {
    const favourites = await ctx.db
      .query("projectFavourites")
      .withIndex("by_creation_time", (q) =>
        q.gte("_creationTime", start).lt("_creationTime", end),
      )
      .take(MAX_FAVOURITES_PER_WINDOW);

    return tallyByProject(favourites)
      .sort((a, b) => b.windowCount - a.windowCount)
      .slice(0, limit);
  },
});

// ---------------------------------------------------------------------------
// Internal query – the snapshot fields for a set of projects. Deleted and
// unpublished projects are skipped.
// ---------------------------------------------------------------------------
export const projectsByIds = internalQuery({
  args: { projectIds: v.array(v.id("project")) },
  async handler(ctx, { projectIds }): Promise<ProjectSummary[]> {
    const projects = await Promise.all(
      projectIds.map((projectId) => ctx.db.get(projectId)),
    );

    return projects.flatMap((project) =>
      project && project.published !== false
        ? [
            {
              projectId: project._id,
              favouriteCount: project.favouriteCount ?? null,
              projectCreationTime: project._creationTime,
            },
          ]
        : [],
    );
  },
});

// ---------------------------------------------------------------------------
// Internal query – creation time of the oldest favourite, so the recompute
// knows when favourite history is exhausted. Null when there are none.
// ---------------------------------------------------------------------------
export const oldestFavouriteTime = internalQuery({
  args: {},
  async handler(ctx): Promise<number | null> {
    const oldest = await ctx.db.query("projectFavourites").order("asc").first();
    return oldest?._creationTime ?? null;
  },
});

// ---------------------------------------------------------------------------
// Internal query – latest projects (newest first), used to pad the snapshot.
// ---------------------------------------------------------------------------
export const latestProjects = internalQuery({
  args: { limit: v.number() },
  async handler(ctx, { limit }) {
    const projects = await ctx.db
      .query("project")
      .order("desc")
      .filter((q) => q.neq(q.field("published"), false))
      .take(limit);
    return projects.map((p) => ({
      projectId: p._id,
      favouriteCount: p.favouriteCount ?? 0,
    }));
  },
});

// ---------------------------------------------------------------------------
// Internal mutation – atomically replaces the snapshot with the new ranking.
// ---------------------------------------------------------------------------
export const replaceSnapshot = internalMutation({
  args: {
    entries: v.array(
      v.object({ projectId: v.id("project"), favouriteCount: v.number() }),
    ),
  },
  async handler(ctx, { entries }) {
    for await (const row of ctx.db.query("featuredProjects")) {
      await ctx.db.delete(row._id);
    }

    const computedAt = Date.now();
    for (const [i, entry] of entries.entries()) {
      await ctx.db.insert("featuredProjects", {
        projectId: entry.projectId,
        favouriteCount: entry.favouriteCount,
        rank: i + 1, // 1-based rank
        computedAt,
      });
    }
  },
});

// ---------------------------------------------------------------------------
// Internal action – the daily recompute. Walks back through 30-day windows
// (most recent first), appending each window's most-favourited projects not
// already included, until FEATURED_LIMIT is reached or history runs out.
// Any remaining slots are padded with the latest projects.
// ---------------------------------------------------------------------------
export const recomputeFeatured = internalAction({
  args: {},
  async handler(ctx) {
    const now = Date.now();
    const oldest: number | null = await ctx.runQuery(
      internal.featuredProjects.oldestFavouriteTime,
      {},
    );

    let featured: SnapshotEntry[] = [];

    if (oldest !== null) {
      for (
        let end = now;
        end > oldest && featured.length < FEATURED_LIMIT;
        end -= WINDOW_MS
      ) {
        const slots = FEATURED_LIMIT - featured.length;

        // Only hydrate what could still fit, with room for unpublished
        // projects at the top of the window.
        const candidates: WindowEntry[] = await ctx.runQuery(
          internal.featuredProjects.rankWindow,
          { start: end - WINDOW_MS, end, limit: slots * 2 },
        );
        const projects: ProjectSummary[] = await ctx.runQuery(
          internal.featuredProjects.projectsByIds,
          { projectIds: candidates.map(({ projectId }) => projectId) },
        );

        featured = [
          ...featured,
          ...pickSlots(
            new Set(featured.map(({ projectId }) => projectId)),
            candidates,
            projects,
            slots,
          ),
        ];
      }
    }

    if (featured.length < FEATURED_LIMIT) {
      const latest: SnapshotEntry[] = await ctx.runQuery(
        internal.featuredProjects.latestProjects,
        { limit: FEATURED_LIMIT * 2 },
      );
      const takenIds = new Set(featured.map(({ projectId }) => projectId));

      featured = [
        ...featured,
        ...latest
          .filter(({ projectId }) => !takenIds.has(projectId))
          .slice(0, FEATURED_LIMIT - featured.length),
      ];
    }

    await ctx.runMutation(internal.featuredProjects.replaceSnapshot, {
      entries: featured,
    });

    console.log(`[Featured] Recomputed ${featured.length} featured projects`);
  },
});
