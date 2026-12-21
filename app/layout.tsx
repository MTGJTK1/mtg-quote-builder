import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { versionLabel } from "@/lib/version";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MT Group Quote Builder",
  description:
    "Structured quote intake for The MT Group — produces the internal draft and the sponsor-facing quote from one form.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {/* Which release is running, so a deploy can be checked at a glance. */}
        <footer className="mt-auto px-6 py-4 text-center font-mono text-xs opacity-40">
          MT Group Quote Builder {versionLabel()}
        </footer>
      </body>
    </html>
  );
}
