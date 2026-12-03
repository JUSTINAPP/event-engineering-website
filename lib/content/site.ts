/** Site-wide settings (taken from the live site's header, footer and contact page). */
import { WP_ORIGIN } from "./config";

/** WordPress uploads, or their copies in Supabase Storage once scripts/migrate-images.ts has run. */
const UPLOADS = process.env.NEXT_PUBLIC_MEDIA_URL?.replace(/\/$/, "") ?? `${WP_ORIGIN}/wp-content/uploads`;
const upload = (p: string) => `${UPLOADS}/${p}`;

export const SITE = {
  name: "Event Engineering",
  legalName: "Event Engineering Pty Ltd",
  description:
    "Structural engineering, rigging design and project management for public art, events, film and TV, and high-risk works.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? WP_ORIGIN,
  logo: { src: upload("2024/05/EVENT-ENGINEERING_EXT_600x262.png"), width: 600, height: 262 },
  address: "241 – 243 Abercrombie St, Darlington, NSW 2008",
  /** The same address, split up for structured data. */
  postalAddress: {
    streetAddress: "241–243 Abercrombie Street",
    addressLocality: "Darlington",
    addressRegion: "NSW",
    postalCode: "2008",
    addressCountry: "AU",
  },
  phone: "+61 2 9690 1734",
  email: "info@eventengineering.com.au",
  newsletterText: "Hear about our projects and case studies.",
  /** Main navigation, in the live site's order (the live menu has no dropdowns). */
  nav: [
    { label: "About", href: "/about/" },
    { label: "Engineering Services", href: "/engineering-services/" },
    { label: "Portfolio", href: "/engineering-portfolio/" },
    { label: "Partners & Clients", href: "/clients-people-we-work-with/" },
    { label: "News", href: "/news/" },
    { label: "Contact", href: "/contact-us/" },
  ],
  footer: {
    accreditations: [
      { src: upload("2024/05/Professional_engineers_1000x370.png"), width: 1000, height: 370, alt: "Board of Professional Engineers of Queensland" },
      { src: upload("2024/05/VBA_Logo-1.png"), width: 382, height: 100, alt: "Victorian Building Authority" },
      { src: upload("2024/05/Asset2-640w.png"), width: 1334, height: 632, alt: "Engineers Australia" },
    ],
    about:
      "Event Engineering offers over 25 years of expertise in delivering unique solutions through a team-based approach, from concept development to complete project management and engineering design.",
    links: [
      { label: "Services", href: "/engineering-services/" },
      { label: "Engineering Portfolio", href: "/engineering-portfolio/" },
      { label: "People We Work With", href: "/clients-people-we-work-with/" },
      { label: "Charity Work", href: "/engineering-services/charity-work/" },
      { label: "World Records & Patents", href: "/world-records-patents/" },
      { label: "Careers", href: "/careers/" },
    ],
    contactAddress: "241 – 243 Abercrombie Street, Darlington NSW 2008",
    social: [
      { label: "Instagram", href: "https://www.instagram.com/eventengineeringaustralia" },
      { label: "Facebook", href: "https://www.facebook.com/eventengineeringsydney/" },
    ],
  },
};
