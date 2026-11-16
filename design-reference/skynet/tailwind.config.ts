import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"], theme: { extend: { colors: { ink: "#06141b", accent: "rgb(var(--accent-rgb) / <alpha-value>)" }, fontFamily: { sans: ["var(--font-geist-sans)", "Arial", "sans-serif"], mono: ["var(--font-geist-mono)", "monospace"] } } }, plugins: [] };
export default config;
