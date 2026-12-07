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
  title: "Ssemble AI — No Timeline. Long Video In, Viral Clips Out.",
  description:
    "AI-powered video clipping, word-by-word animated captioning, active speaker reframing, and social scheduling for TikTok, YouTube Shorts, Reels, and X.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} ${jakarta.variable} font-sans min-h-screen`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
