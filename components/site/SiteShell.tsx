import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { LocalBusinessJsonLd } from "./StructuredData";

/** Header, footer and structured data around every public page. /admin has its own layout. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="site-main">
        {children}
      </main>
      <Footer />
      <LocalBusinessJsonLd />
    </>
  );
}
