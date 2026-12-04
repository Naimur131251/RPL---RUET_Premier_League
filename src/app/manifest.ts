import type { MetadataRoute } from "next";

/**
 * Phase 11 — PWA web app manifest (Next metadata convention: this
 * file is served as /manifest.webmanifest and linked automatically).
 *
 * Icons live in public/icons/ and were generated with a PIL script:
 * navy (#0A1931) rounded square, gold ring, gold "RPL" letters; the
 * maskable variant is full-bleed navy with the art in the safe zone.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RUET Premier League",
    short_name: "RUET Premier League",
    description:
      "RUET Premier League (RPL) — role-based tournament management system",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0A1931",
    theme_color: "#0A1931",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
