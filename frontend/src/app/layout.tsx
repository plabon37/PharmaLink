// Root Next.js App Router layout: configures global fonts, metadata, and browser session guard
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BrowserSessionGuard } from "@/components/auth/BrowserSessionGuard";
import "./globals.css";

// Load Geist Sans and Mono fonts as CSS variables
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Default document metadata for PharmaLink
export const metadata: Metadata = {
  title: "PharmaLink | Multi-Pharmacy Medicine Ordering Marketplace",
  description:
    "Discover approved nearby pharmacies within 5 km, browse medicines, upload prescriptions, and order safely.",
};

/**
 * Next.js layout component: root layout.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Wrap application pages in BrowserSessionGuard to enforce client session consistency */}
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <BrowserSessionGuard>{children}</BrowserSessionGuard>
      </body>
    </html>
  );
}
