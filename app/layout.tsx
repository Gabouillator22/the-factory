import "./globals.css";
import "./fixes.css";
import "./mobile-menu.css";
import "./production.css";
import "./ux.css";
import { DM_Mono, DM_Sans } from 'next/font/google';
import AppChrome from '../components/app-chrome';
import { Toaster } from 'sonner';
const sans=DM_Sans({subsets:['latin'],variable:'--font-sans'}); const mono=DM_Mono({subsets:['latin'],weight:['400','500'],variable:'--font-mono'});

export const metadata = { title: "The Factory", description: "Content operating system" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${sans.variable} ${mono.variable}`}><AppChrome>{children}</AppChrome><Toaster theme="dark" position="bottom-right" /></body></html>;
}
