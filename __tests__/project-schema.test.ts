import { projectSchema } from "~/lib/validators/schema";

const thisYear = new Date().getFullYear();
const minYear = thisYear - 19;

const base = {
  userId: "user_123",
  title: "Valid Title",
  description: "",
  timeline: { start: null as unknown as null, end: null as unknown as null },
  ongoing: false,
  media: [],
  link: [],
  tags: [],
  contributors: [],
} as const;

function parse(data: unknown) {
  return projectSchema.safeParse(data);
}

describe("projectSchema", () => {
  it("passes valid happy path", () => {
    const res = parse({
      ...base,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: { year: String(thisYear - 1), month: "December" },
      },
    });
    expect(res.success).toBe(true);
  });

  it("fails whitespace title", () => {
    const res = parse({ ...base, title: "   " });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/Title is required/);
  });

  it("fails title >100", () => {
    const res = parse({ ...base, title: "a".repeat(101) });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues.some((i) => i.message.includes("100"))).toBe(
        true,
      );
  });

  it("fails description >300", () => {
    const res = parse({ ...base, description: "a".repeat(301) });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toMatch(/300/);
  });

  it("fails year out of range low", () => {
    const res = parse({
      ...base,
      timeline: { start: { year: String(minYear - 1) }, end: null },
    });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toMatch(/between/);
  });

  it("fails year out of range high", () => {
    const res = parse({
      ...base,
      timeline: { start: { year: String(thisYear + 1) }, end: null },
    });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toMatch(/between/);
  });

  it("fails invalid month", () => {
    const res = parse({
      ...base,
      timeline: {
        start: { month: "Foo", year: String(thisYear) } as unknown as {
          month: string;
          year: string;
        },
        end: null,
      },
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/Invalid month/);
  });

  it("fails ongoing true with end non-null", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: { year: String(thisYear) },
      },
    });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toMatch(/ongoing/);
  });

  it("fails end before start", () => {
    const res = parse({
      ...base,
      timeline: {
        start: { year: String(thisYear) },
        end: { year: String(thisYear - 1) },
      },
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/before start/);
  });

  it("passes end equal start", () => {
    const y = String(thisYear - 1);
    const res = parse({
      ...base,
      timeline: {
        start: { year: y, month: "January" } as unknown as {
          month: string;
          year: string;
        },
        end: { year: y, month: "January" } as unknown as {
          month: string;
          year: string;
        },
      },
    });
    expect(res.success).toBe(true);
  });

  it("fails both null timeline when not ongoing", () => {
    const res = parse({ ...base, timeline: { start: null, end: null } });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(
        res.error.issues.some((i) =>
          i.message.includes("Start date is required"),
        ),
      ).toBe(true);
      expect(
        res.error.issues.some((i) =>
          i.message.includes("End date is required"),
        ),
      ).toBe(true);
    }
  });

  it("fails when start is null and ongoing is false", () => {
    const res = parse({
      ...base,
      timeline: { start: null, end: { year: String(thisYear - 1) } },
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues.some((i) => i.path.includes("start"))).toBe(true);
  });

  it("fails when end is null and ongoing is false", () => {
    const res = parse({
      ...base,
      timeline: { start: { year: String(thisYear - 1) }, end: null },
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues.some((i) => i.path.includes("end"))).toBe(true);
  });

  it("fails when start is null and ongoing is true", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: { start: null, end: null },
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues.some((i) => i.path.includes("start"))).toBe(true);
  });

  it("fails when media exceeds 10", () => {
    const media = Array.from({ length: 11 }, () => ({
      type: "photo" as const,
      metadata: {
        url: "https://x.com/a.jpg",
        filename: "a.jpg",
        mimeType: "image/jpeg",
        size: 100,
        width: 10,
        height: 10,
      },
    }));
    const res = parse({ ...base, media });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toMatch(/Maximum 10/);
  });

  it("fails pdf media for project", () => {
    const res = parse({
      ...base,
      media: [
        {
          type: "pdf" as const,
          metadata: {
            url: "https://x.com/a.pdf",
            filename: "a.pdf",
            mimeType: "application/pdf",
            size: 100,
          },
        },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/Only images/);
  });

  it("fails gif mime for project", () => {
    const res = parse({
      ...base,
      media: [
        {
          type: "photo" as const,
          metadata: {
            url: "https://x.com/a.gif",
            filename: "a.gif",
            mimeType: "image/gif",
            size: 100,
            width: 10,
            height: 10,
          },
        },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/Only images/);
  });
  it("passes with 3 links", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: null,
      },
      link: [
        { tag: "github", value: "https://github.com/a" },
        { tag: "figma", value: "https://figma.com/b" },
        { tag: "other", value: "example.com" },
      ],
    });
    expect(res.success).toBe(true);
  });

  it("fails with 4 links", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: null,
      },
      link: [
        { tag: "github", value: "https://github.com/a" },
        { tag: "figma", value: "https://figma.com/b" },
        { tag: "behance", value: "https://behance.net/c" },
        { tag: "other", value: "example.com" },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toMatch(/Max of 3/);
  });

  it("fails with duplicate github links", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: null,
      },
      link: [
        { tag: "github", value: "https://github.com/a" },
        { tag: "github", value: "https://github.com/b" },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/Duplicate link types/);
  });

  it("allows multiple other links", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: null,
      },
      link: [
        { tag: "other", value: "one.com" },
        { tag: "other", value: "two.com" },
        { tag: "other", value: "three.com" },
      ],
    });
    expect(res.success).toBe(true);
  });

  it("allows unique non-other with multiple other", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: null,
      },
      link: [
        { tag: "github", value: "https://github.com/a" },
        { tag: "other", value: "one.com" },
        { tag: "other", value: "two.com" },
      ],
    });
    expect(res.success).toBe(true);
  });

  it("fails duplicate non-other even with other present", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: {
        start: { year: String(thisYear - 1) },
        end: null,
      },
      link: [
        { tag: "github", value: "https://github.com/a" },
        { tag: "github", value: "https://github.com/b" },
        { tag: "other", value: "one.com" },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues[0].message).toMatch(/Duplicate link types/);
  });

  it("passes with the maximum of 8 tags", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: { start: { year: String(thisYear - 1) }, end: null },
      tags: [
        "React",
        "Next.js",
        "UI",
        "Design",
        "Convex",
        "Zod",
        "Vitest",
        "CSS",
      ],
    });
    expect(res.success).toBe(true);
  });

  it("fails with more than 8 tags", () => {
    const res = parse({
      ...base,
      tags: Array.from({ length: 9 }, (_, index) => `tag-${index}`),
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(
        res.error.issues.some((i) => /Maximum 8 tags/.test(i.message)),
      ).toBe(true);
  });

  it("fails tags longer than 32 characters", () => {
    const res = parse({ ...base, tags: ["a".repeat(33)] });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(
        res.error.issues.some((i) =>
          /cannot exceed 32 characters/.test(i.message),
        ),
      ).toBe(true);
  });

  it("fails duplicate tags case-insensitively", () => {
    const res = parse({ ...base, tags: ["React", "react"] });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(
        res.error.issues.some((i) => /Duplicate tags/.test(i.message)),
      ).toBe(true);
  });

  it("fails blank tags", () => {
    const res = parse({ ...base, tags: ["   "] });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(
        res.error.issues.some((i) => /cannot be empty/.test(i.message)),
      ).toBe(true);
  });

  it("passes with the maximum of 10 contributors", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: { start: { year: String(thisYear - 1) }, end: null },
      contributors: Array.from(
        { length: 10 },
        (_, index) => `profile-${index}`,
      ),
    });
    expect(res.success).toBe(true);
  });

  it("fails with more than 10 contributors", () => {
    const res = parse({
      ...base,
      ongoing: true,
      timeline: { start: { year: String(thisYear - 1) }, end: null },
      contributors: Array.from(
        { length: 11 },
        (_, index) => `profile-${index}`,
      ),
    });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(
        res.error.issues.some((i) => /Maximum 10 contributors/.test(i.message)),
      ).toBe(true);
  });

  it("fails duplicate contributors", () => {
    const res = parse({ ...base, contributors: ["profile-a", "profile-a"] });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(
        res.error.issues.some((i) => /Duplicate contributors/.test(i.message)),
      ).toBe(true);
  });
});

describe("longDescription word limit", () => {
  const validBase = {
    ...base,
    timeline: { start: { year: "2024" }, end: null as unknown as null },
    ongoing: true,
  };

  it("passes when omitted or within 5000 words", () => {
    expect(parse({ ...validBase, longDescription: undefined }).success).toBe(
      true,
    );
    expect(
      parse({ ...validBase, longDescription: "one two three" }).success,
    ).toBe(true);
  });

  it("passes at exactly 5000 words", () => {
    const words = Array.from({ length: 5000 }, () => "w").join(" ");
    expect(parse({ ...validBase, longDescription: words }).success).toBe(true);
  });

  it("fails over 5000 words", () => {
    const words = Array.from({ length: 5001 }, () => "w").join(" ");
    const res = parse({ ...validBase, longDescription: words });
    expect(res.success).toBe(false);
    if (!res.success)
      expect(res.error.issues.some((i) => /5000 words/.test(i.message))).toBe(
        true,
      );
  });
});
