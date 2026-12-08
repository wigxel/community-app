/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const FAKE_USER = { _id: "user_test_123", email: "test@example.com" };

vi.mock("./auth", () => ({
  authComponent: {
    getAuthUser: vi.fn(),
  },
}));

import { authComponent } from "./auth";
const mockGetAuthUser = vi.mocked(
  authComponent.getAuthUser,
) as unknown as ReturnType<typeof vi.fn>;

function validProject(overrides?: Record<string, unknown>) {
  return {
    userId: FAKE_USER._id,
    title: "Test Project",
    description: "A test project",
    timeline: {
      start: { year: "2024" },
      end: null,
    },
    ongoing: true,
    media: [],
    link: [],
    tags: [],
    contributors: [],
    ...overrides,
  };
}

describe("project mutations — link guards", () => {
  let t: ReturnType<typeof convexTest>;

  beforeEach(() => {
    vi.useFakeTimers();
    t = convexTest(schema, modules);
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("createProject", () => {
    it("throws on more than 3 links", async () => {
      await expect(
        t.mutation(api.project.createProject, {
          project: validProject({
            link: [
              { tag: "github", value: "https://github.com/a" },
              { tag: "figma", value: "https://figma.com/b" },
              { tag: "behance", value: "https://behance.net/c" },
              { tag: "other", value: "https://example.com" },
            ],
          }),
        }),
      ).rejects.toThrow("Max of 3 links per project");
    });

    it("throws on duplicate non-other tags", async () => {
      await expect(
        t.mutation(api.project.createProject, {
          project: validProject({
            link: [
              { tag: "github", value: "https://github.com/a" },
              { tag: "github", value: "https://github.com/b" },
            ],
          }),
        }),
      ).rejects.toThrow("Duplicate link types are not allowed");
    });

    it("allows multiple other tags", async () => {
      await expect(
        t.mutation(api.project.createProject, {
          project: validProject({
            link: [
              { tag: "other", value: "https://one.com" },
              { tag: "other", value: "https://two.com" },
              { tag: "other", value: "https://three.com" },
            ],
          }),
        }),
      ).resolves.toBeDefined();
    });

    it("allows unique non-other with other", async () => {
      await expect(
        t.mutation(api.project.createProject, {
          project: validProject({
            link: [
              { tag: "github", value: "https://github.com/a" },
              { tag: "figma", value: "https://figma.com/b" },
              { tag: "other", value: "https://one.com" },
            ],
          }),
        }),
      ).resolves.toBeDefined();
    });

    it("succeeds with 3 valid unique links", async () => {
      await expect(
        t.mutation(api.project.createProject, {
          project: validProject({
            link: [
              { tag: "github", value: "https://github.com/a" },
              { tag: "figma", value: "https://figma.com/b" },
              { tag: "behance", value: "https://behance.net/c" },
            ],
          }),
        }),
      ).resolves.toBeDefined();
    });

    it("throws when not authenticated", async () => {
      mockGetAuthUser.mockResolvedValue(null);
      await expect(
        t.mutation(api.project.createProject, {
          project: validProject(),
        }),
      ).rejects.toThrow("Not authenticated");
    });
  });

  describe("updateProject", () => {
    let projectId: string;

    beforeEach(async () => {
      await t.mutation(api.project.createProject, {
        project: validProject(),
      });
      await t.finishInProgressScheduledFunctions();
      const projects = await t.query(api.project.listProjectByUserId, {
        userId: FAKE_USER._id,
        paginationOpts: { numItems: 10, cursor: null },
      });
      projectId = projects.page[0]._id;
    });

    it("throws on more than 3 links", async () => {
      await expect(
        t.mutation(api.project.updateProject, {
          project: {
            _id: projectId,
            ...validProject({
              link: [
                { tag: "github", value: "https://github.com/a" },
                { tag: "figma", value: "https://figma.com/b" },
                { tag: "behance", value: "https://behance.net/c" },
                { tag: "other", value: "https://example.com" },
              ],
            }),
          },
        }),
      ).rejects.toThrow("Max of 3 links per project");
    });

    it("throws on duplicate non-other tags", async () => {
      await expect(
        t.mutation(api.project.updateProject, {
          project: {
            _id: projectId,
            ...validProject({
              link: [
                { tag: "github", value: "https://github.com/a" },
                { tag: "github", value: "https://github.com/b" },
              ],
            }),
          },
        }),
      ).rejects.toThrow("Duplicate link types are not allowed");
    });

    it("allows multiple other tags", async () => {
      await expect(
        t.mutation(api.project.updateProject, {
          project: {
            _id: projectId,
            ...validProject({
              link: [
                { tag: "other", value: "https://one.com" },
                { tag: "other", value: "https://two.com" },
                { tag: "other", value: "https://three.com" },
              ],
            }),
          },
        }),
      ).resolves.toBeDefined();
    });
  });
});

describe("project mutations — tag guards", () => {
  let t: ReturnType<typeof convexTest>;

  beforeEach(() => {
    vi.useFakeTimers();
    t = convexTest(schema, modules);
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("throws when createProject receives more than 8 tags", async () => {
    await expect(
      t.mutation(api.project.createProject, {
        project: validProject({
          tags: Array.from({ length: 9 }, (_, index) => `tag-${index}`),
        }),
      }),
    ).rejects.toThrow("Max of 8 tags per project");
  });

  it("throws when a tag exceeds 32 characters", async () => {
    await expect(
      t.mutation(api.project.createProject, {
        project: validProject({ tags: ["a".repeat(33)] }),
      }),
    ).rejects.toThrow("Tags cannot exceed 32 characters");
  });

  it("normalizes tags before persisting on create", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ tags: ["  UI  ", "ui", "Design"] }),
    });
    await t.finishInProgressScheduledFunctions();

    const projects = await t.query(api.project.listProjectByUserId, {
      userId: FAKE_USER._id,
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(projects.page[0].tags).toEqual(["ui", "design"]);
  });

  it("normalizes tags before persisting on update", async () => {
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();

    const created = await t.query(api.project.listProjectByUserId, {
      userId: FAKE_USER._id,
      paginationOpts: { numItems: 10, cursor: null },
    });

    await t.mutation(api.project.updateProject, {
      project: {
        ...validProject({ tags: ["Web", "web", " Mobile "] }),
        _id: created.page[0]._id,
      },
    });

    const updated = await t.query(api.project.listProjectByUserId, {
      userId: FAKE_USER._id,
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(updated.page[0].tags).toEqual(["web", "mobile"]);
  });

  it("backfills legacy tags to hashtag form", async () => {
    const projectId = await t.run((ctx) =>
      ctx.db.insert("project", {
        ...validProject(),
        tags: ["  UI  Design ", "#React", "C++", "react"],
      }),
    );

    await t.mutation(internal.project.backfillProjectTags, {});

    const project = await t.run((ctx) => ctx.db.get(projectId));

    expect(project?.tags).toEqual(["ui_design", "react", "c"]);
  });
});

describe("project mutations — denormalized projectCount", () => {
  let t: ReturnType<typeof convexTest>;
  let profileId: Id<"profile">;

  const readCount = async (id: Id<"profile">) =>
    t.run((ctx) => ctx.db.get(id)).then((p) => p?.projectCount);

  const insertProfile = (projectCount?: number) =>
    t.run((ctx) =>
      ctx.db.insert("profile", {
        userId: FAKE_USER._id,
        email: FAKE_USER.email,
        firstName: "Test",
        lastName: "User",
        username: `user${projectCount ?? "x"}${Date.now()}`,
        phoneNumbers: [],
        profileImage: null,
        title: null,
        ...(projectCount === undefined ? {} : { projectCount }),
      }),
    );

  beforeEach(async () => {
    vi.useFakeTimers();
    t = convexTest(schema, modules);
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
    profileId = await insertProfile();
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("bumps to 1 on create", async () => {
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();
    expect(await readCount(profileId)).toBe(1);
  });

  it("bumps to 2 on a second create", async () => {
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();
    expect(await readCount(profileId)).toBe(2);
  });

  it("drops back to 1 on delete", async () => {
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();
    const id = await t.run((ctx) => ctx.db.query("project").first());
    await t.mutation(api.project.deleteProject, { _id: id!._id });
    expect(await readCount(profileId)).toBe(1);
  });

  it("floors at 0 instead of going negative", async () => {
    // Counter already drifted to 0 while a project row still exists.
    await t.run((ctx) => ctx.db.insert("project", validProject()));
    await t.run((ctx) => ctx.db.patch(profileId, { projectCount: 0 }));
    const id = await t.run((ctx) => ctx.db.query("project").first());
    await t.mutation(api.project.deleteProject, { _id: id!._id });
    expect(await readCount(profileId)).toBe(0);
  });

  it("still creates the project when no profile exists", async () => {
    await t.run((ctx) => ctx.db.delete(profileId));
    await expect(
      t.mutation(api.project.createProject, { project: validProject() }),
    ).resolves.toBeDefined();
  });

  it("seeds the count at profile creation for pre-existing projects", async () => {
    await t.run((ctx) => ctx.db.delete(profileId));
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();

    const freshId = await t.mutation(api.profiles.createProfile, {
      firstName: "Test",
      lastName: "User",
      username: `seeded${Date.now()}`,
    });
    expect(await readCount(freshId)).toBe(2);
  });
});

describe("project favourites lifecycle", () => {
  // Keeps the schema generic so index names inside t.run type-check.
  const makeTest = () => convexTest(schema, modules);
  let t: ReturnType<typeof makeTest>;

  const readFavourites = (projectId: Id<"project">) =>
    t.run((ctx) =>
      ctx.db
        .query("projectFavourites")
        .withIndex("by_projectId", (q) => q.eq("projectId", projectId))
        .collect(),
    );

  beforeEach(() => {
    vi.useFakeTimers();
    t = makeTest();
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const createOwnedProject = async () => {
    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();
    const projects = await t.query(api.project.listProjectByUserId, {
      userId: FAKE_USER._id,
      paginationOpts: { numItems: 10, cursor: null },
    });
    return projects.page[0];
  };

  const readProjectCount = async (projectId: Id<"project">) => {
    const doc = await t.run((ctx) => ctx.db.get(projectId));
    return doc?.favouriteCount;
  };

  it("deleteProject removes its favourite rows instead of orphaning them", async () => {
    const project = await createOwnedProject();
    await t.run((ctx) =>
      ctx.db.insert("projectFavourites", {
        userId: FAKE_USER._id,
        projectId: project._id,
      }),
    );

    await t.mutation(api.project.deleteProject, { _id: project._id });

    expect(await readFavourites(project._id)).toHaveLength(0);
  });

  it("toggle keeps the denormalized favouriteCount in sync", async () => {
    const project = await createOwnedProject();

    await t.mutation(api.favourites.toggle, { projectId: project._id });
    expect(await readProjectCount(project._id)).toBe(1);

    await t.mutation(api.favourites.toggle, { projectId: project._id });
    expect(await readProjectCount(project._id)).toBe(0);
  });

  it("getProjectFavourite reads the denormalized count", async () => {
    const project = await createOwnedProject();
    await t.mutation(api.favourites.toggle, { projectId: project._id });

    const data = await t.query(api.favourites.getProjectFavourite, {
      projectId: project._id,
    });

    expect(data).toEqual({ count: 1, isFavourited: true });
  });
});

describe("project search", () => {
  let t: ReturnType<typeof convexTest>;
  let profileId: Id<"profile">;

  beforeEach(async () => {
    t = convexTest(schema, modules);
    profileId = await t.run((ctx) =>
      ctx.db.insert("profile", {
        userId: FAKE_USER._id,
        email: FAKE_USER.email,
        firstName: "Test",
        lastName: "User",
        username: "testuser",
        phoneNumbers: [],
        profileImage: null,
        title: null,
      }),
    );
  });

  it("returns empty page for empty query", async () => {
    const result = await t.query(api.project.search, {
      q: "",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("returns empty page for whitespace-only query", async () => {
    const result = await t.query(api.project.search, {
      q: "   ",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("finds project by title", async () => {
    await t.run((ctx) =>
      ctx.db.insert("project", {
        ...validProject({ title: "Unique Searchable Project" }),
        userId: FAKE_USER._id,
      }),
    );

    const result = await t.query(api.project.search, {
      q: "Unique",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0]?.title).toBe("Unique Searchable Project");
    expect(result.page[0]?.username).toBe("testuser");
    expect(result.page[0]?.ownerName).toBe("Test User");
  });

  it("returns no results for non-matching query", async () => {
    await t.run((ctx) =>
      ctx.db.insert("project", {
        ...validProject({ title: "Another Project" }),
        userId: profileId,
      }),
    );

    const result = await t.query(api.project.search, {
      q: "zzzznotfound",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("trims leading and trailing whitespace from query", async () => {
    await t.run((ctx) =>
      ctx.db.insert("project", {
        ...validProject({ title: "Trimmed Match" }),
        userId: profileId,
      }),
    );

    const result = await t.query(api.project.search, {
      q: "  Trimmed  ",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0]?.title).toBe("Trimmed Match");
  });

  it("falls back to @anonymous when owner profile is missing", async () => {
    await t.run((ctx) =>
      ctx.db.insert("project", {
        ...validProject({ title: "Orphan Project" }),
        userId: "user_nonexistent",
      }),
    );

    const result = await t.query(api.project.search, {
      q: "Orphan",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0]?.username).toBe("@anonymous");
    expect(result.page[0]?.ownerName).toBeNull();
  });
});

describe("publication status", () => {
  let t: ReturnType<typeof convexTest>;
  let projectId: Id<"project">;

  beforeEach(async () => {
    vi.useFakeTimers();
    t = convexTest(schema, modules);
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);

    await t.mutation(api.project.createProject, { project: validProject() });
    await t.finishInProgressScheduledFunctions();
    const projects = await t.query(api.project.listProjectByUserId, {
      userId: FAKE_USER._id,
      paginationOpts: { numItems: 10, cursor: null },
    });
    projectId = projects.page[0]._id;
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("defaults new projects to published", async () => {
    const doc = await t.run((ctx) => ctx.db.get(projectId));
    expect(doc?.published).toBe(true);
  });

  it("honors published: false on create", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ title: "Hidden Project", published: false }),
    });

    const hidden = await t.run((ctx) =>
      ctx.db
        .query("project")
        .filter((q) => q.eq(q.field("title"), "Hidden Project"))
        .first(),
    );
    expect(hidden?.published).toBe(false);
  });

  it("lets the owner unpublish and publish again", async () => {
    await t.mutation(api.project.setProjectPublished, {
      _id: projectId,
      published: false,
    });
    expect((await t.run((ctx) => ctx.db.get(projectId)))?.published).toBe(
      false,
    );

    await t.mutation(api.project.setProjectPublished, {
      _id: projectId,
      published: true,
    });
    expect((await t.run((ctx) => ctx.db.get(projectId)))?.published).toBe(true);
  });

  it("rejects unpublishing someone else's project", async () => {
    mockGetAuthUser.mockResolvedValue({
      _id: "user_other_456",
      email: "other@example.com",
    } as any);
    await expect(
      t.mutation(api.project.setProjectPublished, {
        _id: projectId,
        published: false,
      }),
    ).rejects.toThrow("Unauthorized action");
  });

  it("throws when not authenticated", async () => {
    mockGetAuthUser.mockResolvedValue(null);
    await expect(
      t.mutation(api.project.setProjectPublished, {
        _id: projectId,
        published: false,
      }),
    ).rejects.toThrow("Not authenticated");
  });

  it("hides unpublished projects from getProject and public listings", async () => {
    await t.mutation(api.project.setProjectPublished, {
      _id: projectId,
      published: false,
    });

    mockGetAuthUser.mockResolvedValue(null);
    const visitorFetch = await t.query(api.project.getProject, {
      id: projectId,
    });
    expect(visitorFetch).toHaveProperty("left");

    mockGetAuthUser.mockResolvedValue({
      ...FAKE_USER,
      _id: "user_other_456",
    } as any);
    const otherFetch = await t.query(api.project.getProject, {
      id: projectId,
    });
    expect(otherFetch).toHaveProperty("left");

    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
    const ownerFetch = await t.query(api.project.getProject, { id: projectId });
    expect(ownerFetch).toHaveProperty("right");

    // getProjectBySlug serves the public detail page and gets the same gate.
    const doc = await t.run((ctx) => ctx.db.get(projectId));
    const slug = doc?.slug as string;

    mockGetAuthUser.mockResolvedValue(null);
    expect(
      await t.query(api.project.getProjectBySlug, { slug }),
    ).toHaveProperty("left");

    mockGetAuthUser.mockResolvedValue({
      ...FAKE_USER,
      _id: "user_other_456",
    } as any);
    expect(
      await t.query(api.project.getProjectBySlug, { slug }),
    ).toHaveProperty("left");

    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
    expect(
      await t.query(api.project.getProjectBySlug, { slug }),
    ).toHaveProperty("right");

    expect(
      (
        await t.query(api.project.listProjectByUserId, {
          userId: FAKE_USER._id,
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page,
    ).toHaveLength(0);
    expect(
      (
        await t.query(api.project.listAll, {
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page,
    ).toHaveLength(0);
    expect(
      (
        await t.query(api.project.search, {
          q: "Test Project",
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page,
    ).toHaveLength(0);

    expect(
      (
        await t.query(api.project.listProject, {
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page,
    ).toHaveLength(1);
  });

  it("keeps published projects publicly readable and listed", async () => {
    const project = await t.query(api.project.getProject, { id: projectId });
    expect(project).toHaveProperty("right");
    expect(
      (
        await t.query(api.project.listAll, {
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page,
    ).toHaveLength(1);
  });

  it("treats legacy projects with no published field as published", async () => {
    await t.run((ctx) =>
      ctx.db.insert("project", {
        ...validProject(),
        title: "Legacy Project",
      }),
    );

    const listed = await t.query(api.project.listAll, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(listed.page).toHaveLength(2);
    const fetched = await t.query(api.project.getProject, { id: projectId });
    expect(fetched).toHaveProperty("right");
  });
});

describe("long-form project descriptions (projectDescription table)", () => {
  let t: ReturnType<typeof convexTest>;

  beforeEach(() => {
    vi.useFakeTimers();
    t = convexTest(schema, modules);
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function createWithDescription(markdown?: string) {
    await t.mutation(api.project.createProject, {
      project: validProject(),
      ...(markdown === undefined ? {} : { longDescription: markdown }),
    });
    const project = await t.run((ctx) => ctx.db.query("project").first());
    return project!._id;
  }

  it("stores the markdown in a separate row on create", async () => {
    const projectId = await createWithDescription("# Built with Convex");
    expect(
      await t.query(api.projectDescription.getProjectDescription, {
        projectId,
      }),
    ).toBe("# Built with Convex");
  });

  it("returns null for legacy projects with no description row", async () => {
    const projectId = await createWithDescription();
    expect(
      await t.query(api.projectDescription.getProjectDescription, {
        projectId,
      }),
    ).toBeNull();
  });

  it("rejects descriptions over the 5000-word limit", async () => {
    const tooLong = Array.from({ length: 5001 }, (_, i) => `word${i}`).join(
      " ",
    );

    await expect(
      t.mutation(api.project.createProject, {
        project: validProject(),
        longDescription: tooLong,
      }),
    ).rejects.toThrow(/5000 words/);
  });

  it("replaces the row on update", async () => {
    const projectId = await createWithDescription("first draft");

    await t.mutation(api.project.updateProject, {
      project: validProject({ _id: projectId }),
      longDescription: "second draft",
    });

    expect(
      await t.query(api.projectDescription.getProjectDescription, {
        projectId,
      }),
    ).toBe("second draft");
  });

  it("deletes the row when the description is cleared on update", async () => {
    const projectId = await createWithDescription("first draft");

    await t.mutation(api.project.updateProject, {
      project: validProject({ _id: projectId }),
      longDescription: "  ",
    });

    expect(
      await t.query(api.projectDescription.getProjectDescription, {
        projectId,
      }),
    ).toBeNull();
  });

  it("leaves the row untouched when longDescription is omitted on update", async () => {
    const projectId = await createWithDescription("kept");

    await t.mutation(api.project.updateProject, {
      project: validProject({ _id: projectId }),
    });

    expect(
      await t.query(api.projectDescription.getProjectDescription, {
        projectId,
      }),
    ).toBe("kept");
  });

  it("removes the row when the project is deleted", async () => {
    const projectId = await createWithDescription("to be deleted");

    await t.mutation(api.project.deleteProject, { _id: projectId });

    expect(
      await t.query(api.projectDescription.getProjectDescription, {
        projectId,
      }),
    ).toBeNull();
  });
});

describe("project contributors", () => {
  let t: ReturnType<typeof convexTest>;
  let ownerProfileId: Id<"profile">;
  let collaboratorId: Id<"profile">;

  const insertProfile = (userId: string, username: string) =>
    t.run((ctx) =>
      ctx.db.insert("profile", {
        userId,
        email: `${username}@example.com`,
        firstName: "Test",
        lastName: username,
        username,
        phoneNumbers: [],
        profileImage: null,
        title: null,
      }),
    );

  const readProject = () => t.run((ctx) => ctx.db.query("project").first());
  const readRows = () =>
    t.run((ctx) => ctx.db.query("projectContributor").collect());

  beforeEach(async () => {
    vi.useFakeTimers();
    t = convexTest(schema, modules);
    mockGetAuthUser.mockResolvedValue(FAKE_USER as any);
    ownerProfileId = await insertProfile(FAKE_USER._id, "owner");
    collaboratorId = await insertProfile("user_collab", "collab");
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("persists contributor ids and join rows on create", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ contributors: [collaboratorId] }),
    });

    expect((await readProject())?.contributors).toEqual([collaboratorId]);
    expect(await readRows()).toHaveLength(1);
  });

  it("deduplicates contributors", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ contributors: [collaboratorId, collaboratorId] }),
    });

    expect((await readProject())?.contributors).toEqual([collaboratorId]);
    expect(await readRows()).toHaveLength(1);
  });

  it("drops the owner from the contributor list", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ contributors: [ownerProfileId] }),
    });

    expect((await readProject())?.contributors).toEqual([]);
    expect(await readRows()).toHaveLength(0);
  });

  it("rejects more than ten contributors", async () => {
    const ids = await t.run(async (ctx) => {
      const inserted: Id<"profile">[] = [];
      for (let index = 0; index < 11; index++) {
        inserted.push(
          await ctx.db.insert("profile", {
            userId: `bulk_${index}`,
            email: `bulk_${index}@example.com`,
            firstName: "Bulk",
            lastName: `User${index}`,
            username: `bulk${index}`,
            phoneNumbers: [],
            profileImage: null,
            title: null,
          }),
        );
      }
      return inserted;
    });

    await expect(
      t.mutation(api.project.createProject, {
        project: validProject({ contributors: ids }),
      }),
    ).rejects.toThrow("Max of 10 contributors per project");
  });

  it("replaces the join rows on update", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ contributors: [collaboratorId] }),
    });
    const project = await readProject();

    await t.mutation(api.project.updateProject, {
      project: validProject({ _id: project!._id, contributors: [] }),
    });

    expect((await readProject())?.contributors).toEqual([]);
    expect(await readRows()).toHaveLength(0);
  });

  it("removes the join rows when the project is deleted", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ contributors: [collaboratorId] }),
    });
    const project = await readProject();

    await t.mutation(api.project.deleteProject, { _id: project!._id });

    expect(await readRows()).toHaveLength(0);
  });

  it("lists a published project on the contributor's profile", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({ contributors: [collaboratorId] }),
    });

    const page = await t.query(api.project.listContributedProjects, {
      userId: "user_collab",
      paginationOpts: { cursor: null, numItems: 10 },
    });

    expect(page.page).toHaveLength(1);
    expect(page.page[0]?.contributorProfiles?.[0]?.username).toBe("collab");
  });

  it("hides unpublished projects from the contributor's profile", async () => {
    await t.mutation(api.project.createProject, {
      project: validProject({
        contributors: [collaboratorId],
        published: false,
      }),
    });

    const page = await t.query(api.project.listContributedProjects, {
      userId: "user_collab",
      paginationOpts: { cursor: null, numItems: 10 },
    });

    expect(page.page).toHaveLength(0);
  });
});
