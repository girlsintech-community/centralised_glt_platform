import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Navigation } from "@/ui/Navigation";
import { current } from "@/server/session";
import Link from "next/link";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Girls Leading Tech",
  description:
    "A community for women in tech to connect, learn and build together.",
  icons: { icon: "/glt-192.png", apple: "/glt-192.png" },
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await current();
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Navigation
          member={!!s?.access.complete}
          admin={!!s?.access.capabilities.includes("member.lookup")}
          signedIn={!!s}
        />
        <main id="main">{children}</main>
        <footer>
          <div className="wrap flex justify-between flex-wrap gap-4">
            <span>© Girls Leading Tech</span>
            <Link href="/guidelines">Community guidelines & privacy</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
