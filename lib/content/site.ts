/** Site-wide settings (taken from the live site's header, footer and contact page). */
import { WP_ORIGIN } from "./config";

export const SITE = {
  name: "Event Engineering",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? WP_ORIGIN,
  logo: {
    src: `${WP_ORIGIN}/wp-content/uploads/2024/05/EVENT-ENGINEERING_EXT_600x262.png`,
    width: 600,
    height: 262,
  },
  address: "241 – 243 Abercrombie St, Darlington, NSW 2008",
  phone: "+61 2 9690 1734",
  email: "info@eventengineering.com.au",
  newsletterText: "Hear about our projects and case studies.",
  /** Main navigation, in the live site's order. `services` expands to the six service pages. */
  nav: [
    { label: "About", href: "/about/" },
    { label: "Engineering Services", href: "/engineering-services/", children: "services" as const },
    { label: "Portfolio", href: "/engineering-portfolio/" },
    { label: "Partners & Clients", href: "/clients-people-we-work-with/" },
    { label: "News", href: "/news/" },
    { label: "Contact", href: "/contact-us/" },
  ],
};
