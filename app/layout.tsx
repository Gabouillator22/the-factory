import "./globals.css";
import "./gta-layer.css";
import "./fixes.css";
import "./mobile-menu.css";
import "./production.css";
import "./script-studio.css";
import "./ux.css";
import "./studio-theme.css";
import "./automation/automation.css";
import "./black-theme.css";
import "./vice-city-theme.css";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Anton } from "next/font/google";
import AppChrome from '../components/app-chrome';
import { Toaster } from 'sonner';
const display = Anton({ subsets: ["latin"], weight: "400", variable: "--gta-display", display: "swap" });

export const metadata = { title: "Lifesium · The Factory", description: "A proof-based life operating system" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${GeistSans.variable} ${GeistMono.variable} ${display.variable}`}><AppChrome>{children}</AppChrome><Toaster theme="dark" position="bottom-right" /></body></html>;
}
