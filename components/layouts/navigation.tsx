"use client";
import { Button, IconButton } from "@hyperbridge/ui";
import { useMediaQuery } from "hooks-ts";
import { Menu, X } from "lucide";
import { MorphIcon } from "morphicons/react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type KeyboardEventHandler,
  type MouseEventHandler,
  useSyncExternalStore,
} from "react";
import { authClient } from "~/lib/auth-client";
import { cn } from "~/lib/utils";
import { AuthUserAvatar } from "../profile/auth-user-avatar";
import { AuthUserMenu } from "../profile/auth-user-menu";

type NavItemProps = {
  href: string;
  children: React.ReactNode;
};

function NavItem(props: NavItemProps) {
  const { href, children } = props;

  const pathname = usePathname();
  const isActive = pathname.startsWith(href);

  return (
    <Link
      href={href}
      className={cn(
        "transition-colors",
        isActive
          ? "text-foreground font-medium"
          : "text-foreground/60 hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

const navItems = [
  { href: "/talents", label: "Talents" },
  { href: "/jobs", label: "Jobs" },
  { href: "/mentors", label: "Mentors" },
];

export function NavHeaderDesktop() {
  return (
    <nav className="hidden flex-1 justify-center gap-4 md:inline-flex">
      {navItems.map((item) => (
        <NavItem key={item.href} href={item.href}>
          {item.label}
        </NavItem>
      ))}
    </nav>
  );
}

// Simple store to manage menu open/close state
const SESSION_STORAGE_KEY = "mobileMenuOpen";
const createMenuStore = () => {
  let _state = false; // Default state is now always false
  const _listeners = new Set<() => void>();

  // Remove sessionStorage logic for initial state as default is always closed
  // if (typeof sessionStorage !== "undefined") {
  //   const storedState = sessionStorage.getItem(SESSION_STORAGE_KEY);
  //   _state = storedState === "true";
  // }

  const getSnapshot = () => _state;

  const subscribe = (listener: () => void) => {
    _listeners.add(listener);
    return () => _listeners.delete(listener);
  };

  const _updateState = (newState: boolean) => {
    _state = newState;
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(SESSION_STORAGE_KEY, String(newState));
    }
    for (const listener of _listeners) {
      listener();
    }
  };

  return {
    getSnapshot,
    subscribe,
    toggle: () => _updateState(!_state),
    close: () => _updateState(false),
  };
};

const menuStore = createMenuStore();

export function MobileMenu() {
  const isMobile = useMediaQuery(
    "(max-width: 600px) or (orientation: portrait)",
  );

  const isMenuOpen = useSyncExternalStore(
    menuStore.subscribe,
    menuStore.getSnapshot,
    menuStore.getSnapshot,
  );

  if (!isMobile) {
    if (isMenuOpen) {
      menuStore.close();
    }

    return null;
  }

  const toggleButton = (
    <IconButton
      variant="level_1"
      rounded="full"
      onClick={() => menuStore.toggle()}
    >
      <MorphIcon
        strokeWidth={1}
        className="text-foreground"
        size={24}
        icon={isMenuOpen ? X : Menu}
        dur={400}
      />
    </IconButton>
  );

  const handleClick: MouseEventHandler<HTMLDivElement> = (e) => {
    const targetElement = e.target as HTMLElement;
    const closestLink = targetElement.closest("a");
    if (closestLink) {
      menuStore.close();
    }
  };

  const handleKeyboard: KeyboardEventHandler<HTMLDivElement> = (e) => {
    const targetElement = e.target as HTMLElement;
    const closestLink = targetElement.closest("a");
    if (closestLink) {
      menuStore.close();
    }
  };

  return (
    <>
      {toggleButton}

      <motion.div
        initial={{ opacity: 0, x: "100%" }}
        animate={{ opacity: isMenuOpen ? 1 : 0, x: isMenuOpen ? "0" : "100%" }}
        transition={{ duration: 0.2 }}
        className={cn(
          "fixed inset-0 top-(--header-height) z-19999 flex h-[calc(100svh-var(--header-height))] flex-col gap-8 p-2",
          isMenuOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        {/** biome-ignore lint/a11y/noStaticElementInteractions: Not important */}
        <div
          className="bg-muted flex h-full flex-col gap-8 rounded-(--app-card-radius) border p-4"
          onClick={handleClick}
          onKeyDown={handleKeyboard}
        >
          <nav className="flex flex-1 flex-col gap-4">
            {navItems.map((item) => (
              <NavItem key={item.href} href={item.href}>
                <span className="text-xl">{item.label}</span>
              </NavItem>
            ))}
          </nav>

          <ProfileInfo />
        </div>
      </motion.div>
    </>
  );
}

function ProfileInfo() {
  const { data: session, isPending } = authClient.useSession();

  return (
    <div className="[--avatar-size:2rem]">
      {isPending ? (
        <AuthUserAvatar mode="loading" className="size-(--avatar-size)" />
      ) : session ? (
        <AuthUserMenu className="size-(--avatar-size)" />
      ) : (
        <div className="flex gap-2 *:flex-1">
          <Button asChild variant="secondary">
            <Link href="/auth/sign-up">Sign up</Link>
          </Button>
          <Button variant="default" asChild>
            <Link href="/auth/sign-in">Sign in</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
