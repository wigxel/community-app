import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { RATE_UNIT_SCHEMA } from "../lib/rate-band";

const link_schema = v.array(
  v.object({
    tag: v.string(),
    value: v.string(),
    title: v.string(),
  }),
);

const deprecated_projects_schema = v.array(
  v.object({
    title: v.string(),
    timeline: v.object({
      start: v.number(),
      end: v.number(),
    }),
    description: v.string(),
    media: v.array(
      v.object({
        type: v.union(v.literal("photo"), v.literal("pdf"), v.literal("video")),
        metadata: v.any(),
      }),
    ),
    link: v.optional(v.array(v.string())),
  }),
);

const project_media_schema = v.object({
  type: v.union(v.literal("photo"), v.literal("pdf"), v.literal("video")),
  metadata: v.object({
    url: v.string(),
    title: v.optional(v.string()),
    filename: v.string(),
    mimeType: v.string(),
    size: v.number(),
    duration: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    storageId: v.optional(v.string()),
    blurhash: v.optional(v.string()),
    blurDataURL: v.optional(v.string()),
  }),
});

const project_link_schema = v.object({
  tag: v.union(
    v.literal("github"),
    v.literal("figma"),
    v.literal("behance"),
    v.literal("linkedin"),
    v.literal("other"),
  ),
  value: v.string(),
});

export const project_schema = {
  userId: v.string(),
  lastUpdatedAt: v.optional(v.number()),
  contributors: v.optional(v.array(v.id("profile"))),
  title: v.string(),
  // Readable public URL key: kebab-case title + 6-char doc-id suffix.
  // Derived in project.createProject / updateProject; backfilled for legacy
  // rows. Absent only briefly before backfill.
  slug: v.optional(v.string()),
  // Denormalized running total of `projectFavourites` rows for this project.
  // Maintained by favourites.toggle; legacy projects read as 0.
  favouriteCount: v.optional(v.number()),
  tags: v.optional(v.array(v.string())),
  timeline: v.object({
    start: v.union(
      v.null(),
      v.object({ year: v.string() }),
      v.object({ month: v.string(), year: v.string() }),
    ),
    end: v.union(
      v.null(),
      v.object({ year: v.string() }),
      v.object({ month: v.string(), year: v.string() }),
    ),
  }),
  ongoing: v.boolean(),
  description: v.string(),
  media: v.array(project_media_schema),
  link: v.array(project_link_schema),
  // Publication state. `false` hides the project from every public surface —
  // the detail page 404s and profile/home/search listings exclude it — so
  // search engines never see it. Undefined reads as published, so legacy
  // rows need no migration.
  published: v.optional(v.boolean()),
};

const profile_location_schema = v.object({
  city: v.string(),
  country: v.string(),
});

const profile_work_experience_schema = v.array(
  v.object({
    position: v.string(),
    company: v.string(),
    startDate: v.number(),
    endDate: v.optional(v.union(v.number(), v.null())),
    description: v.optional(v.string()),
  }),
);

const work_experience_schema = v.object({
  userId: v.string(),
  logo: v.optional(v.string()),
  companyName: v.string(),
  location: v.union(
    v.literal("remote"),
    v.literal("hybrid"),
    v.literal("onsite"),
  ),
  type: v.union(v.literal("contract"), v.literal("full-time")),
  timeline: v.object({
    start: v.number(),
    end: v.optional(v.number()),
  }),
  description: v.string(),
  position: v.string(),
});

const schema = defineSchema({
  titles: defineTable({
    name: v.string(),
    description: v.nullable(v.string()),
    color: v.optional(v.string()),
  }).index("by_name", ["name"]),
  skills: defineTable({
    name: v.string(),
    description: v.nullable(v.string()),
  }).searchIndex("search_name", { searchField: "name" }),
  profile: defineTable({
    userId: v.optional(v.string()),
    firstName: v.string(),
    lastName: v.string(),
    email: v.string(),
    profileImage: v.nullable(v.union(v.id("_storage"), v.string())),
    coverImage: v.optional(v.nullable(v.union(v.id("_storage"), v.string()))),
    phoneNumbers: v.array(v.string()),
    username: v.string(),
    title: v.nullable(v.id("titles")),
    links: v.optional(link_schema),
    shortBio: v.optional(v.nullable(v.string())),
    projects: v.optional(deprecated_projects_schema),
    workExperience: v.optional(profile_work_experience_schema),
    interests: v.optional(v.array(v.string())),
    location: v.optional(profile_location_schema),
    skills: v.optional(v.array(v.id("skills"))),
    // Owner-private rate. Public queries strip this and expose only
    // `rateBand` (see lib/rate-band.ts).
    rate: v.optional(
      v.union(
        v.null(),
        v.object({
          // Monthly-equivalent figure; bands derive from this.
          amount: v.number(),
          // ISO 4217 code; defaults to NGN when absent.
          currency: v.optional(v.string()),
          // What the user entered in the rate wizard, for pre-filling.
          unit: v.optional(RATE_UNIT_SCHEMA),
          rawAmount: v.optional(v.number()),
          projectDays: v.optional(v.number()),
          // ms epoch of the wizard save; locks updates for 6 months.
          confirmedAt: v.optional(v.number()),
        }),
      ),
    ),
    // Denormalized running total of `project` rows for this user.
    // Maintained by project.createProject / project.deleteProject;
    // backfilled by seeds.backfillProjectCounts.
    projectCount: v.optional(v.number()),
  })
    .index("by_username", ["username"])
    .index("by_userId", ["userId"])
    .index("by_email", ["email"])
    .index("by_title", ["title"]),

  project: defineTable(project_schema)
    .index("by_userId", ["userId"])
    .index("by_slug", ["slug"])
    .searchIndex("search_title", { searchField: "title" }),

  projectContributor: defineTable({
    projectId: v.id("project"),
    profileId: v.id("profile"),
  })
    .index("by_projectId", ["projectId"])
    .index("by_profileId", ["profileId"]),

  // Long-form Markdown description, kept off `project` so feed/list payloads
  // stay small. One row per project; legacy projects have no row.
  projectDescription: defineTable({
    projectId: v.id("project"),
    markdown: v.string(),
  }).index("by_projectId", ["projectId"]),

  workExperience: defineTable(work_experience_schema).index("by_userId", [
    "userId",
  ]),

  projectFavourites: defineTable({
    userId: v.string(),
    projectId: v.id("project"),
  })
    .index("by_userId", ["userId"])
    .index("by_projectId", ["projectId"])
    .index("by_userId_projectId", ["userId", "projectId"]),

  // Daily snapshot of the featured-projects ranking shown by the landing
  // "Discover more..." marquee. One row per ranked project; replaced
  // wholesale by featuredProjects.recomputeFeatured (cron 30 0 * * * UTC).
  featuredProjects: defineTable({
    projectId: v.id("project"),
    rank: v.number(),
    favouriteCount: v.number(),
    computedAt: v.number(),
  })
    .index("by_rank", ["rank"])
    .index("by_projectId", ["projectId"]),

  // Landing-page showcase entries. `media` holds Convex storage ids in codec
  // fallback order (AV1, VP9, H.264); the creator is `profileId`.
  showCases: defineTable({
    projectId: v.id("project"),
    profileId: v.id("profile"),
    media: v.array(v.id("_storage")),
  })
    .index("by_projectId", ["projectId"])
    .index("by_profileId", ["profileId"]),

  leaderboardIndex: defineTable({
    profileId: v.id("profile"),
    titleId: v.id("titles"),
    ranking: v.number(),
    score: v.number(),
    badge: v.string(),
    stars: v.number(),
    // Denormalized profile snapshot for fast reads
    userId: v.optional(v.string()),
    firstName: v.string(),
    lastName: v.string(),
    username: v.string(),
    profileImage: v.nullable(v.string()),
    shortBio: v.optional(v.nullable(v.string())),
    location: v.optional(profile_location_schema),
    // Denormalized resolved data
    resolvedSkills: v.array(
      v.object({ name: v.string(), description: v.nullable(v.string()) }),
    ),
    resolvedExperiences: v.array(
      v.object({
        position: v.string(),
        companyName: v.string(),
        durationYears: v.number(),
      }),
    ),
    lastUpdated: v.number(),
  })
    .index("by_titleId_ranking", ["titleId", "ranking"])
    .index("by_profileId_titleId", ["profileId", "titleId"]),

  migrations: defineTable({
    name: v.string(),
    type: v.string(),
    status: v.union(v.literal("success"), v.literal("failed")),
    executedAt: v.number(),
  }).index("by_name", ["name"]),

  notifications: defineTable({
    userId: v.string(),
    type: v.union(v.literal("welcome"), v.literal("security")),
    title: v.string(),
    body: v.optional(v.string()),
    href: v.string(),
    readAt: v.optional(v.number()),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_readAt", ["userId", "readAt"]),
});

export default schema;
