import { MANIFEST } from "@/lib/finder/manifest";

export const GET = () => Response.json(MANIFEST, { headers: { "content-type": "application/manifest+json" } });
