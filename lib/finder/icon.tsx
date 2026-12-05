import { ImageResponse } from "next/og";

/** The Project Finder's home-screen icon: "EE" on the brand blue. There's no square logo file yet. */
export function finderIcon(size: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a69ad", color: "#fff", fontSize: size * 0.42, fontWeight: 700, letterSpacing: size * -0.01 }}>
        EE
      </div>
    ),
    { width: size, height: size },
  );
}
