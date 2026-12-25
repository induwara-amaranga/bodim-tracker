import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SITE_NAME } from "@/lib/constants";
import { siteUrlSync } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrlSync()),
  title: { default: `${SITE_NAME} · Boardings near Peradeniya University`, template: `%s · ${SITE_NAME}` },
  description: "See which boardings near the University of Peradeniya have free beds right now, with prices, room sizes, photos and student reviews.",
};

export const viewport: Viewport = { themeColor: "#4f46e5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-LK" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
