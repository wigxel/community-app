import { cleanup, render } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => <img {...props} alt="" />,
}));

vi.mock("~/app/_components/NavAuth", () => ({
  default: () => <div data-testid="nav-auth" />,
}));

// The header pulls MobileMenu, which imports auth-client and with it env
// validation; stub the session instead of requiring real env vars.
vi.mock("~/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}));

import { AppContextHeader } from "~/components/layouts/header";

function mockHeaderHeight(height: number) {
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    value: height,
  });
}

describe("Header — --header-height", () => {
  afterEach(() => {
    cleanup();
    document.body.style.removeProperty("--header-height");
  });

  it("sets --header-height on the body from the header element", () => {
    mockHeaderHeight(72);

    render(<AppContextHeader>nav</AppContextHeader>);

    expect(document.body.style.getPropertyValue("--header-height")).toBe(
      "72px",
    );
  });

  it("removes --header-height when the header unmounts", () => {
    mockHeaderHeight(72);

    const { unmount } = render(<AppContextHeader>nav</AppContextHeader>);
    unmount();

    expect(document.body.style.getPropertyValue("--header-height")).toBe("");
  });
});
