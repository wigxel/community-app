import type { Doc, Id } from "../convex/_generated/dataModel";

export interface ProfileLocation {
  city: string;
  country: string;
}

/** Owner-private rate; public consumers only ever see `rateBand`. */
export interface ProfileRate {
  amount: number;
  /** ISO 4217 code, defaults to NGN. */
  currency?: string;
}

export interface Profile {
  userId?: string;
  firstName: string;
  lastName: string;
  profileImage: string | null;
  coverImage?: string | null;
  email: string;
  phoneNumbers: string[];
  username: string;
  title: Title;
  links: Link[];
  shortBio?: string;
  projects?: Project[];
  workExperience?: ProfileWorkExperience[];
  interests?: string[];
  location?: ProfileLocation;
  skills?: string[];
  verified: boolean;
  projectCount?: number;
  /** Summed years across the user's work-experience entries. */
  totalYearsOfExperience?: number;
  /** Derived from `totalYearsOfExperience` (see ProfileImpl.seniority). */
  seniority?: SeniorityLevel;
  /** Exact rate — owner-only. Public profile queries omit this. */
  rate?: ProfileRate | null;
  /** Public affordability indicator (₦ / ₦₦ / ₦₦₦ / ₦₦₦₦). */
  rateBand?: string | null;
}

export interface ProfileWorkExperience {
  position: string;
  company: string;
  startDate: number;
  endDate?: number | null;
  description?: string;
}

export interface Title {
  _id: Id<"titles">;
  name: string;
  description: string | null;
  color?: string;
}

export interface Skill {
  name: string;
  description: string | null;
}

export interface Link {
  tag: string; // eg linkedin, github, website
  value: string; // https://linkedin.com
  title: string; // LinkedIn
}

export interface ProfileSummary {
  profileId: Id<"profile">;
  name: string;
  username: string;
  profileImage: string | null;
}

export interface ProjectLink {
  tag: "github" | "figma" | "behance" | "linkedin" | "other";
  value: string;
}

interface BaseMediaMetadata {
  url: string; // filled after cloud upload
  title?: string; // user-supplied label
  filename: string; // uploaded file name
  mimeType: string; // e.g. "image/png"
  size: number; // bytes
  storageId?: string; // Convex storageId after upload
}

type PhotoMedia = {
  type: "photo";
  metadata: BaseMediaMetadata & { width: number; height: number };
};

type VideoMedia = {
  type: "video";
  metadata: BaseMediaMetadata & {
    duration: number;
    width: number;
    height: number;
  };
};
type PdfMedia = { type: "pdf"; metadata: BaseMediaMetadata };

export type Media = PhotoMedia | PdfMedia | VideoMedia;

export type TimelineDate =
  | null
  | { year: string }
  | { month: string; year: string };

export type BasicProject = Project & {
  ownerName: string | null;
  username: string | null;
  /** Signed display URL of the owner's avatar; null when unset or legacy. */
  ownerImage?: string | null;
  contributorProfiles?: ProfileSummary[];
  lastUpdatedAt?: number;
};

export interface Project extends Doc<"project"> {
  timeline: {
    start: TimelineDate;
    end: TimelineDate;
  };
  ongoing: boolean;
  description: string;
  media: Media[];
  link: ProjectLink[];
}

export type FullProject = BasicProject;

export type FavouritedProject = Project & {
  favouritedAt: number;
  owner: {
    firstName: string;
    lastName: string;
    username: string;
    profileImage: string | null;
  } | null;
};

export type SeniorityLevel =
  | "none"
  | "junior"
  | "mid-level"
  | "senior"
  | "principal";

export interface TalentProfile extends Omit<Profile, "title"> {
  _creationTime: number;
  title: Title | null;
  totalYearsOfExperience: number;
  seniority: SeniorityLevel;
}

export interface WorkExperience {
  logo?: string;
  companyName: string;
  location: "remote" | "hybrid" | "onsite";
  type: "contract" | "full-time";
  timeline: {
    start: number;
    end?: number;
  };
  description: string;
  position: string;
}
