import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/**
 * Web App Manifest — tells the browser ASETA can be installed as a PWA via the
 * "Install app" menu on Chrome/Edge Android. Next.js exposes this convention
 * automatically at `/manifest.webmanifest`.
 *
 * `start_url` points at the dashboard because `/` is only the marketing page;
 * an installed app should open straight into the main experience.
 *
 * Icons are served from `public/icons/` and rasterized from `app/icon.svg`
 * (the Fractional Circle mark) with the installed `sharp` package:
 * - `icon-192.png` / `icon-512.png`: full-bleed #064E3B, purpose "any".
 * - `icon-maskable-512.png`: same background with the mark scaled into the
 *   central safe zone so Android's circular mask cannot clip it; this is also
 *   the artwork Android uses for the splash screen.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ASETA — Tabungan Receh & Investasi Otomatis",
    short_name: "ASETA",
    description: "Aplikasi finansial dan investasi terkelola berbasis gamifikasi.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#064E3B",
    theme_color: "#064E3B",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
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
