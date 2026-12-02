import type { Metadata } from "next";
import { Montserrat, Raleway } from "next/font/google";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { SITE } from "@/lib/content/site";
import "./globals.css";

const raleway = Raleway({ variable: "--font-body", subsets: ["latin"] });
const montserrat = Montserrat({ variable: "--font-heading", subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  description:
    "Structural engineering, rigging design and project management for public art, events, film and TV, and high-risk works.",
  openGraph: { siteName: SITE.name, locale: "en_AU", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${raleway.variable} ${montserrat.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
