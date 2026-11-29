import { Footer } from "~/components/layouts/footer";
import { PublicHeader } from "~/components/layouts/header";

export type PublicLayoutProps = {
  children: React.ReactNode;
};

export default function PublicLayout(props: PublicLayoutProps) {
  const { children } = props;

  return (
    <>
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
