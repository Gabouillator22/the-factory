import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  corePlugins: { preflight: false }, // ne casse pas le CSS existant (globals.css reste la base)
  theme: {
    extend: {
      colors: {
        g: { cash: "var(--g-cash)", mission: "var(--g-mission)", side: "var(--g-side)", challenge: "var(--g-challenge)", vicePink: "var(--g-vice-pink)", viceCyan: "var(--g-vice-cyan)", viceOrange: "var(--g-vice-orange)", heat: "var(--g-heat)", policeBlue: "var(--g-police-blue)", paper: "var(--g-paper)", water: "var(--g-water)", road: "var(--g-road)" },
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        surface: "var(--bg-surface)",
        border: "var(--border-glass)",
        platform: {
          instagram: "var(--platform-instagram)",
          tiktok: "var(--platform-tiktok)",
          youtube: "var(--platform-youtube)",
          linkedin: "var(--platform-linkedin)",
          x: "var(--platform-x)",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Arial", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
