import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useMediaQuery: vi.fn(() => false),
  usePathname: vi.fn(() => "/"),
}));

vi.mock("hooks-ts", () => ({ useMediaQuery: mocks.useMediaQuery }));
vi.mock("next/navigation", () => ({ usePathname: mocks.usePathname }));
vi.mock("morphicons/react", () => ({ MorphIcon: () => null }));
vi.mock("~/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}));
vi.mock("~/components/profile/auth-user-menu", () => ({
  AuthUserMenu: () => null,
}));
vi.mock("~/components/profile/auth-user-avatar", () => ({
  AuthUserAvatar: () => null,
}));

import { MobileMenu, NavHeaderDesktop } from "../navigation";

/** The sliding panel, found from the nav it wraps. */
const panel = () => screen.getByRole("navigation").closest(".fixed");

describe("header navigation", () => {
  beforeEach(() => {
    mocks.useMediaQuery.mockReturnValue(false);
    mocks.usePathname.mockReturnValue("/");
  });

  it("links to the primary sections", () => {
    render(<NavHeaderDesktop />);

    expect(screen.getByRole("link", { name: "Talents" })).toHaveAttribute(
      "href",
      "/talents",
    );
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
    expect(screen.getByRole("link", { name: "Mentors" })).toHaveAttribute(
      "href",
      "/mentors",
    );
  });

  it("highlights the current section and only that one", () => {
    mocks.usePathname.mockReturnValue("/jobs/senior");
    render(<NavHeaderDesktop />);

    expect(screen.getByRole("link", { name: "Jobs" })).toHaveClass(
      "font-medium",
    );
    expect(screen.getByRole("link", { name: "Talents" })).not.toHaveClass(
      "font-medium",
    );
  });

  it("renders no menu on desktop", () => {
    const { container } = render(<MobileMenu />);

    expect(container).toBeEmptyDOMElement();
  });

  it("opens on toggle and closes when a link is picked", async () => {
    mocks.useMediaQuery.mockReturnValue(true);
    const user = userEvent.setup();
    render(<MobileMenu />);

    expect(panel()).toHaveClass("pointer-events-none");

    await user.click(screen.getByRole("button"));
    expect(panel()).toHaveClass("pointer-events-auto");

    const jobs = screen.getByRole("link", { name: "Jobs" });
    // Keep jsdom from attempting a real navigation.
    jobs.addEventListener("click", (event) => event.preventDefault());
    await user.click(jobs);
    expect(panel()).toHaveClass("pointer-events-none");
  });
});
