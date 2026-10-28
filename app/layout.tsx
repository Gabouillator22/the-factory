import "./globals.css";
import "./fixes.css";
import "./mobile-menu.css";
import "./production.css";
import "./script-studio.css";
import "./ux.css";
import "./studio-theme.css";
import "./automation/automation.css";
import { DM_Mono, Manrope } from 'next/font/google';
import AppChrome from '../components/app-chrome';
import { Toaster } from 'sonner';
const sans=Manrope({subsets:['latin'],variable:'--font-sans',display:'swap'}); const mono=DM_Mono({subsets:['latin'],weight:['400','500'],variable:'--font-mono'});

export const metadata = { title: "The Factory", description: "Content operating system" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${sans.variable} ${mono.variable}`}><AppChrome>{children}</AppChrome><Toaster theme="dark" position="bottom-right" /></body></html>;
}
