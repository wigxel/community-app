"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import NavAuth from "~/app/_components/NavAuth";
import { Container } from "./container";
import { MobileMenu, NavHeaderDesktop } from "./navigation";

export type AppContextHeaderProps = {
  children: React.ReactNode;
  className?: string;
};

export function AppContextHeader(props: AppContextHeaderProps) {
  const { children, className } = props;

  const headerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const setHeaderHeight = () => {
      document.body.style.setProperty(
        "--header-height",
        `${el.offsetHeight}px`,
      );
    };

    setHeaderHeight();

    const observer = new ResizeObserver(setHeaderHeight);
    observer.observe(el);

    return () => {
      observer.disconnect();
      document.body.style.removeProperty("--header-height");
    };
  }, []);

  return (
    <header ref={headerRef} className={className}>
      {children}
    </header>
  );
}

export function PublicHeader() {
  return (
    <AppContextHeader className="slice-backdrop-effect sticky top-0 z-40 h-18 py-4">
      <Container
        level="max"
        className="flex items-center justify-between gap-2"
      >
        <BrandLogo />
        <NavHeaderDesktop />
        <div className="inline-flex flex-1 items-center justify-end gap-2">
          <NavAuth />
          <MobileMenu />
        </div>
      </Container>
    </AppContextHeader>
  );
}

export function BrandLogo() {
  return (
    <Link href="/" className="flex-1">
      <Image
        src="/brand-logo-light.svg"
        alt={"Rever"}
        width={69}
        height={12}
        className="translate-y-[25%] transform"
      />
    </Link>
  );
}
