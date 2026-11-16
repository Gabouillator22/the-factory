import "./globals.css";
import "./black-theme.css";
import "./fixes.css";
import "./mobile-menu.css";
import "./production.css";
import "./script-studio.css";
import "./ux.css";
import "./studio-theme.css";
import "./automation/automation.css";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import AppChrome from '../components/app-chrome';
import { Toaster } from 'sonner';

export const metadata = { title: "Lifesium · The Factory", description: "A proof-based life operating system" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${GeistSans.variable} ${GeistMono.variable}`}><AppChrome>{children}</AppChrome><Toaster theme="dark" position="bottom-right" /></body></html>;
}
