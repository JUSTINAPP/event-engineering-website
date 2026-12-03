import { SITE } from "@/lib/content/site";

/**
 * schema.org LocalBusiness for Event Engineering, on every page.
 * Built from lib/content/site.ts, so it matches the footer and contact page.
 */
export function LocalBusinessJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE.url}/#business`,
    name: SITE.name,
    legalName: SITE.legalName,
    description: SITE.description,
    url: `${SITE.url}/`,
    logo: SITE.logo.src,
    image: SITE.logo.src,
    telephone: SITE.phone,
    email: SITE.email,
    address: { "@type": "PostalAddress", ...SITE.postalAddress },
    areaServed: { "@type": "Country", name: "Australia" },
    sameAs: SITE.footer.social.map((s) => s.href),
  };
  return (
    <script
      type="application/ld+json"
      // Escape "<" so content can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
