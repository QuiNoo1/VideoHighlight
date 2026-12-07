import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { AppProviders } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Ssemble — AI Clip Maker: YouTube to Shorts, Reels & TikTok",
  description:
    "AI auto-clips, captions, and posts your videos to TikTok, YouTube, Instagram & X. Reassemble long videos into viral shorts automatically.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${inter.variable} ${jakarta.variable} font-sans min-h-screen`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
