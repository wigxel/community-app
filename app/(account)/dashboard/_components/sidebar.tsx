"use client";
import { useQuery } from "convex/react";
import { Logout } from "iconsax-reactjs";
import { type LucideProps, Menu, Trophy, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useState } from "react";
import {
  DirectNotificationIcon,
  Folder2,
  Home,
  SaveIcon,
  SettingsIcon,
  TeacherIcon,
} from "~/components/icons";
import { Button } from "~/components/ui/button";
import { api } from "~/convex/_generated/api";
import { authClient } from "~/lib/auth-client";
import { cn } from "~/lib/utils";

const IconHoc = (IconComponent: React.FC<Record<PropertyKey, unknown>>) => {
  return (props: LucideProps) => (
    <IconComponent variant={"Twotone"} {...props} />
  );
};

const navigation = [
  {
    name: "Home",
    href: "/dashboard/home",
    icon: IconHoc(Home),
  },
  {
    name: "Projects",
    href: "/dashboard/projects",
    icon: IconHoc(Folder2),
  },
  {
    name: "Leaderboard",
    href: "/dashboard/leaderboard",
    icon: IconHoc(Trophy),
  },
  {
    name: "Saves",
    href: "/dashboard/favourites",
    icon: IconHoc(SaveIcon),
  },
  {
    name: "Notifications",
    href: "/dashboard/notifications",
    icon: IconHoc(DirectNotificationIcon),
  },
  {
    name: "Tutorials",
    href: "/dashboard/mentorship",
    icon: IconHoc(TeacherIcon),
  },
  {
    name: "Settings",
    href: "/dashboard/settings",
    icon: IconHoc(SettingsIcon),
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unreadCount = useQuery(api.notifications.unreadCount);

  async function handleSignOut() {
    const { error } = await authClient.signOut();

    if (
      !error &&
      process.env.NEXT_PUBLIC_POSTHOG_KEY &&
      process.env.NEXT_PUBLIC_POSTHOG_HOST
    ) {
      posthog.reset();
    }

    router.push("/");
  }

  const SidebarContent = (
    <div className="flex h-full w-full flex-col justify-between pt-10 select-none">
      <nav className="flex flex-1 flex-col gap-1">
        {navigation.map((item) => {
          const active = pathname.startsWith(item.href);
          const badgeCount =
            item.name === "Notifications" ? unreadCount : undefined;

          return (
            <NavItem
              key={item.href}
              item={item}
              isActive={active}
              badgeCount={badgeCount}
            />
          );
        })}
      </nav>

      <div className="flex flex-col pb-4">
        <NavItem
          variant="button"
          onClick={handleSignOut}
          item={{
            name: "Logout",
            icon: () => <Logout size={24} />,
          }}
        />

        <div className="text-muted-foreground/50 mt-2 flex justify-between ps-2 text-xs">
          <span>All rights reserved</span>
          <span>&copy; 2026</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile toggle */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className="fixed top-4 left-4 z-50 rounded-xl border border-white/10 bg-slate-900/80 lg:hidden"
      >
        <Menu size={18} />
      </Button>

      {/* Mobile overlay */}
      {open && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 transition-transform lg:hidden",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen(false)}
          className="absolute top-4 right-4 z-50 text-white/50 hover:text-white"
        >
          <X size={18} />
        </Button>
        {SidebarContent}
      </div>

      {/* Desktop sidebar */}
      <aside className="flex w-full self-stretch">{SidebarContent}</aside>
    </>
  );
}

type NavItemProps = {
  item: {
    name: string;
    icon: React.FC<Record<PropertyKey, unknown>>;
    href?: string;
  };
  isActive?: boolean;
  badgeCount?: number;
  variant?: "link" | "button";
  onClick?: () => void;
};
function NavItem(props: NavItemProps) {
  const { item, isActive, badgeCount, variant = "link", onClick } = props;

  const content = (
    <>
      <item.icon
        size={"1.5rem"}
        className={cn("shrink-0", isActive ? "text-brand-primary" : "")}
      />
      <span className="flex-1 text-start">{item.name}</span>
      {badgeCount !== undefined && badgeCount > 0 && (
        <span className="bg-brand-primary rounded-full px-2 py-0.5 text-xs font-medium text-white">
          {badgeCount}
        </span>
      )}
    </>
  );

  const baseClasses = cn(
    "flex items-center gap-3 outline-none focus:outline-none rounded-lg px-3 py-2.5 text-base font-normal transition-colors",
    isActive
      ? "bg-muted text-foreground"
      : "text-foreground/50 hover:bg-muted focus:bg-muted hover:text-foreground focus:text-foreground",
  );

  if (variant === "link") {
    return (
      <Link href={item.href || "#"} className={baseClasses}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" className={baseClasses} onClick={onClick}>
      {content}
    </button>
  );
}
