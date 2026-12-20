import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContributorsSection } from "~/components/forms/project/contributors-section";
import type { ProjectFormValues } from "~/components/forms/project/project-form";
import type { Id } from "~/convex/_generated/dataModel";

const { mockUseQuery } = vi.hoisted(() => ({
  mockUseQuery: vi.fn(),
}));

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));
vi.mock("hooks-ts", () => ({
  useDebounce: (value: unknown) => value,
}));

const CURRENT_PROFILE = {
  _id: "profile-self",
  name: "Me Self",
  username: "me",
  profileImage: null,
};

const SUGGESTIONS = [
  {
    profileId: "profile-1",
    name: "Ada Okafor",
    username: "ada",
    profileImage: null,
  },
  {
    profileId: "profile-self",
    name: "Me Self",
    username: "me",
    profileImage: null,
  },
  {
    profileId: "profile-2",
    name: "Grace Hopper",
    username: "grace",
    profileImage: null,
  },
];

const DEFAULT_PROJECT: ProjectFormValues = {
  userId: "",
  title: "",
  description: "",
  timeline: { start: null, end: null },
  ongoing: false,
  media: [],
  link: [],
  tags: [],
  contributors: [],
};

function renderSection(
  initialContributors: ProjectFormValues["contributors"] = [],
) {
  const user = userEvent.setup();

  const Wrapper = () => {
    const form = useForm<ProjectFormValues>({
      defaultValues: { ...DEFAULT_PROJECT, contributors: initialContributors },
    });
    const contributors = useWatch({
      control: form.control,
      name: "contributors",
    });

    return (
      <FormProvider {...form}>
        <ContributorsSection />
        <output data-testid="contributors">{contributors.join(",")}</output>
      </FormProvider>
    );
  };

  return { user, ...render(<Wrapper />) };
}

function getContributorInput() {
  return screen.getByRole("combobox", { name: "Add a contributor" });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function profileIds(...values: string[]): Id<"profile">[] {
  return values.map((value) => value as Id<"profile">);
}

describe("ContributorsSection", () => {
  beforeEach(() => {
    mockUseQuery.mockReset();
    mockUseQuery.mockImplementation((_query: unknown, args?: unknown) => {
      if (args === "skip") return undefined;
      if (isRecord(args) && typeof args.q === "string") return SUGGESTIONS;
      if (isRecord(args) && Array.isArray(args.profileIds)) {
        const ids = args.profileIds.filter(
          (value): value is string => typeof value === "string",
        );
        return SUGGESTIONS.filter((profile) => ids.includes(profile.profileId));
      }
      return CURRENT_PROFILE;
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("suggests people and adds the selected contributor", async () => {
    const { user } = renderSection();

    await user.type(getContributorInput(), "ada");

    const option = await screen.findByRole("option", { name: /Ada Okafor/ });
    await user.click(option);

    expect(screen.getByTestId("contributors")).toHaveTextContent("profile-1");
    expect(getContributorInput()).toHaveValue("");
  });

  it("excludes the signed-in profile from suggestions", async () => {
    const { user } = renderSection();

    await user.type(getContributorInput(), "me");

    expect(screen.queryByRole("option", { name: /Me Self/ })).toBeNull();
    expect(
      screen.getByRole("option", { name: /Ada Okafor/ }),
    ).toBeInTheDocument();
  });

  it("removes a contributor from its chip", async () => {
    const { user } = renderSection(profileIds("profile-1", "profile-2"));

    await user.click(screen.getByRole("button", { name: "Remove Ada Okafor" }));

    expect(screen.getByTestId("contributors")).toHaveTextContent("profile-2");
    expect(screen.getByTestId("contributors")).not.toHaveTextContent(
      "profile-1",
    );
  });

  it("removes the last contributor on Backspace when the input is empty", async () => {
    const { user } = renderSection(profileIds("profile-1", "profile-2"));

    await user.type(getContributorInput(), "{Backspace}");

    expect(screen.getByTestId("contributors")).toHaveTextContent("profile-1");
    expect(screen.getByTestId("contributors")).not.toHaveTextContent(
      "profile-2",
    );
  });

  it("disables the input at ten contributors", () => {
    renderSection(
      profileIds(
        ...Array.from({ length: 10 }, (_, index) => `profile-${index}`),
      ),
    );

    expect(getContributorInput()).toBeDisabled();
    expect(
      screen.getByPlaceholderText("Maximum of 10 contributors reached"),
    ).toBeInTheDocument();
  });
});
