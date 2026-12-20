import z from "zod";
import type { Id } from "~/convex/_generated/dataModel";
import { MAX_PROJECT_CONTRIBUTORS } from "~/lib/contributors";
import { countWords, MAX_PROJECT_DESCRIPTION_WORDS } from "~/lib/markdown";
import { MAX_PROJECT_TAGS, MAX_TAG_LENGTH, normalizeTag } from "~/lib/tags";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const BLOCKED_MIMES = new Set([
  "application/pdf",
  "image/gif",
  "image/svg+xml",
]);

const isHostPath = (value: string) => {
  try {
    new URL(`https://${value}`);
    return true;
  } catch {
    return false;
  }
};

export const timelineDate = z.union([
  z.null(),
  z.object({ year: z.string() }).strict(),
  z.object({ month: z.string(), year: z.string() }),
]);

export const mediaSchema = z.object({
  type: z.enum(["photo", "pdf", "video"]),
  metadata: z.object({
    url: z.string(),
    title: z
      .string()
      .max(100, { message: "Title cannot exceed 100 characters." })
      .optional(),
    filename: z.string(),
    mimeType: z.string(),
    size: z.number(),
    duration: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    storageId: z.string().optional(),
  }),
});

export const projectLinkSchema = z.discriminatedUnion("tag", [
  z.object({
    tag: z.literal("github"),
    value: z.string().min(1, { message: "Please provide link to repository." }),
  }),
  z.object({
    tag: z.literal("figma"),
    value: z
      .string()
      .min(1, { message: "Please provide link to Figma document." }),
  }),
  z.object({
    tag: z.literal("behance"),
    value: z
      .string()
      .min(1, { message: "Please provide link to Behance project." }),
  }),
  z.object({
    tag: z.literal("linkedin"),
    value: z.string().min(1, { message: "Please provide link to LinkedIn." }),
  }),
  z.object({
    tag: z.literal("other"),
    value: z
      .string()
      .trim()
      .min(1, { message: "Please provide a link." })
      .refine((value) => !/^https?:\/\//i.test(value), {
        message: "Leave out the https:// prefix.",
      })
      .refine(isHostPath, { message: "Please enter a valid URL." }),
  }),
]);

export const projectSchema = z
  .object({
    _id: z.custom<Id<"project">>().optional(),
    userId: z.string(),
    title: z
      .string()
      .trim()
      .min(1, { message: "Title is required." })
      .max(100, { message: "Title cannot exceed 100 characters." }),
    description: z
      .string()
      .max(300, { message: "Description cannot exceed 300 characters." }),
    longDescription: z
      .string()
      .refine((value) => countWords(value) <= MAX_PROJECT_DESCRIPTION_WORDS, {
        message: `Description cannot exceed ${MAX_PROJECT_DESCRIPTION_WORDS} words.`,
      })
      .optional(),
    timeline: z.object({
      start: timelineDate,
      end: timelineDate,
    }),
    ongoing: z.boolean(),
    published: z.boolean().optional(),
    media: z
      .array(mediaSchema)
      .max(10, { message: "Maximum 10 media per project." }),
    link: z
      .array(projectLinkSchema)
      .max(3, { message: "Max of 3 links per project" })
      .refine(
        (links) => {
          const nonOther = links.filter((l) => l.tag !== "other");
          return new Set(nonOther.map((l) => l.tag)).size === nonOther.length;
        },
        { message: "Duplicate link types are not allowed" },
      ),
    tags: z
      .array(
        z
          .string()
          .transform(normalizeTag)
          .refine((tag) => tag.length > 0, {
            message: "Tags cannot be empty.",
          })
          .refine((tag) => tag.length <= MAX_TAG_LENGTH, {
            message: `Tags cannot exceed ${MAX_TAG_LENGTH} characters.`,
          }),
      )
      .max(MAX_PROJECT_TAGS, {
        message: `Maximum ${MAX_PROJECT_TAGS} tags per project.`,
      })
      .refine((tags) => new Set(tags).size === tags.length, {
        message: "Duplicate tags are not allowed.",
      }),
    contributors: z
      .array(
        z.custom<Id<"profile">>(
          (value) => typeof value === "string" && value.length > 0,
        ),
      )
      .max(MAX_PROJECT_CONTRIBUTORS, {
        message: `Maximum ${MAX_PROJECT_CONTRIBUTORS} contributors per project.`,
      })
      .refine((profileIds) => new Set(profileIds).size === profileIds.length, {
        message: "Duplicate contributors are not allowed.",
      }),
  })
  .superRefine((val, ctx) => {
    // media: block new pdf/gif/svg (allow read of old pdf but reject on validate)
    for (let i = 0; i < val.media.length; i++) {
      const m = val.media[i];
      const mime = m.metadata.mimeType;
      if (m.type === "pdf" || BLOCKED_MIMES.has(mime)) {
        ctx.addIssue({
          code: "custom",
          path: ["media", i, "type"],
          message: "Only images (JPEG, PNG, WebP) and videos are allowed.",
        });
      }
    }
    const thisYear = new Date().getFullYear();
    const minYear = thisYear - 19;
    const checkYear = (
      d: z.infer<typeof timelineDate>,
      path: (string | number)[],
    ) => {
      if (!d) return;
      const y = Number(d.year);
      if (Number.isNaN(y) || y < minYear || y > thisYear) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `Year must be between ${minYear} and ${thisYear}.`,
        });
      }
      if (
        "month" in d &&
        d.month &&
        !MONTHS.includes(d.month as (typeof MONTHS)[number])
      ) {
        ctx.addIssue({
          code: "custom",
          path,
          message: "Invalid month.",
        });
      }
    };
    checkYear(val.timeline.start, ["timeline", "start"]);
    checkYear(val.timeline.end, ["timeline", "end"]);
    if (val.ongoing && val.timeline.end !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["timeline", "end"],
        message: "End date must be empty when project is ongoing.",
      });
    }
    if (!val.timeline.start) {
      ctx.addIssue({
        code: "custom",
        path: ["timeline", "start"],
        message: "Start date is required.",
      });
    }
    if (!val.ongoing && !val.timeline.end) {
      ctx.addIssue({
        code: "custom",
        path: ["timeline", "end"],
        message: "End date is required when project is not ongoing.",
      });
    }
    if (val.timeline.start && val.timeline.end) {
      const toDate = (d: z.infer<typeof timelineDate>) => {
        if (!d) return null;
        const monthIdx =
          "month" in d && d.month
            ? MONTHS.indexOf(d.month as (typeof MONTHS)[number])
            : 0;
        return new Date(Number(d.year), monthIdx);
      };
      const s = toDate(val.timeline.start);
      const e = toDate(val.timeline.end);
      if (s && e && e < s) {
        ctx.addIssue({
          code: "custom",
          path: ["timeline", "end"],
          message: "End date cannot be before start date.",
        });
      }
    }
  });
