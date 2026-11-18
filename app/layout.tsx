import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./black-theme.css";
import "./gta-layer.css";
import "./lyfe-mobile.css";
import "./work.css";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Anton } from "next/font/google";
import AppChrome from '../components/app-chrome';
import { Toaster } from 'sonner';
import { PwaRegister } from '../components/pwa-register';
import GameLayout from './(game)/layout';
import type { Viewport } from 'next';
const display = Anton({ subsets: ["latin"], weight: "400", variable: "--gta-display", display: "swap" });

export const metadata = {
  title: "L.Y.F.E · Leverage Your Full Existence",
  description: "Your life as a game: missions, map, proof, money and the cast.",
  applicationName: "L.Y.F.E",
  appleWebApp: { capable: true, title: "L.Y.F.E", statusBarStyle: "black-translucent" as const },
  icons: { icon: [{ url: "/icons/lyfe-mark.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${GeistSans.variable} ${GeistMono.variable} ${display.variable}`}><PwaRegister /><AppChrome><GameLayout>{children}</GameLayout></AppChrome><Toaster theme="dark" position="bottom-right" /></body></html>;
}
