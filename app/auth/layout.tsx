import { AppContextHeader, BrandLogo } from "~/components/layouts/header";
import { MobileMenu } from "~/components/layouts/navigation";

export type AuthLayoutProps = {
  children: React.ReactNode;
};

export default function AuthLayout(props: AuthLayoutProps) {
  const { children } = props;

  return (
    <div className="flex min-h-svh flex-col gap-(--auth-layout-gap) bg-linear-120 p-2 [--auth-layout-gap:0.5rem] [--auth-layout-radius:0.5rem] md:p-4">
      <AppContextHeader>
        <header className="corner-sharp bg-muted/50 flex w-full items-center rounded-(--auth-layout-radius) px-8 py-4">
          <BrandLogo />

          <div className="-me-4">
            <MobileMenu />
          </div>
        </header>
      </AppContextHeader>

      <div className="flex flex-1 gap-(--auth-layout-gap)">
        <div className="flex basis-full flex-col gap-(--auth-layout-gap) lg:basis-8/12">
          <section className="bg-muted corner-sharp relative flex flex-1 items-center justify-center rounded-(--auth-layout-radius) p-8 *:min-w-full lg:*:min-w-xl">
            {children}
          </section>

          <div className="corner-sharp border-muted text-muted-foreground rounded-(--auth-layout-radius) border p-4 font-mono text-xs">
            <p>Real people making great work.</p>
            <p>Home to african's next billion creators</p>
          </div>
        </div>

        <div className="corner-sharp bg-muted hidden flex-1 basis-4/12 rounded-(--auth-layout-radius) lg:block"></div>
      </div>
    </div>
  );
}
