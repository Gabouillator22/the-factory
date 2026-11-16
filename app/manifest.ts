import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "L.Y.F.E · Leverage Your Full Existence",
    short_name: "L.Y.F.E",
    description: "Your life as a game: missions, map, proof, money and the cast.",
    id: "/today",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    categories: ["productivity", "lifestyle", "health"],
    icons: [
      { src: "/icons/lyfe-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Live board", url: "/today", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Map", url: "/map", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Missions", url: "/missions", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Capture", url: "/captures", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
