/** So Project Finder can be added to a phone's home screen and open like an app (docs/stage-2.md 19–20). */
export const MANIFEST = {
  name: "Project Finder",
  short_name: "Finder",
  description: "Find Event Engineering's past projects and send them to a client.",
  id: "/finder/",
  start_url: "/finder/",
  scope: "/finder/",
  display: "standalone",
  background_color: "#f3f3f3",
  theme_color: "#0a69ad",
  icons: [
    { src: "/finder/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/finder/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  ],
};

