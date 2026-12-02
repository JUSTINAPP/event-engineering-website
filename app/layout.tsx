import type { Metadata } from "next";
import { Karla, Montserrat, Open_Sans, Poppins, Raleway } from "next/font/google";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { SITE } from "@/lib/content/site";
import "./globals.css";

// The live site's fonts (Divi theme + module settings).
const raleway = Raleway({ variable: "--font-raleway", subsets: ["latin"], weight: ["300", "400", "500", "600", "700"] });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const openSans = Open_Sans({ variable: "--font-open-sans", subsets: ["latin"], weight: ["400", "600", "700"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["300", "400"] });
const karla = Karla({ variable: "--font-karla", subsets: ["latin"], weight: ["300", "400", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  description:
    "Structural engineering, rigging design and project management for public art, events, film and TV, and high-risk works.",
  openGraph: { siteName: SITE.name, locale: "en_AU", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fonts = [raleway, montserrat, openSans, poppins, karla].map((f) => f.variable).join(" ");
  return (
    <html lang="en-AU" className={fonts}>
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
