"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Coins,
  Crown,
  FolderKanban,
  Moon,
  Settings,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/providers";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { UserRecord } from "@/types";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 group select-none">
      {/* Authentic colorful layered S-mark icon matching ssemble.com */}
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 group-hover:scale-105 transition-transform"
      >
        <defs>
          <linearGradient id="ssemble-top" x1="4" y1="4" x2="32" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF7A59" />
            <stop offset="55%" stopColor="#FF4D8D" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="ssemble-mid" x1="6" y1="12" x2="30" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="55%" stopColor="#F43F5E" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
          <linearGradient id="ssemble-bot" x1="6" y1="20" x2="30" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="50%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#2E90FA" />
          </linearGradient>
        </defs>
        <path
          d="M25.5 6.5C22.4 4.3 15.8 4 11.4 6.6C8.1 8.5 7.5 12.7 10.6 14.9C13.5 17 20.6 17.1 24.4 15.3C27.5 13.8 28.8 8.9 25.5 6.5Z"
          fill="url(#ssemble-top)"
        />
        <path
          d="M11.2 14.3C8.5 16.4 9.2 20.4 12.6 21.8C16.8 23.5 23.1 23.3 25.8 20.4C28.1 17.9 26.8 14.2 22.9 13.6C18.6 13 13.7 12.3 11.2 14.3Z"
          fill="url(#ssemble-mid)"
          fillOpacity="0.92"
        />
        <path
          d="M25.4 20.3C22.2 18.2 15.3 18.4 11.1 21.1C7.9 23.2 8.2 27.6 11.9 29.7C16.2 32.1 22.6 31.6 26.1 28.7C28.9 26.4 28.5 22.3 25.4 20.3Z"
          fill="url(#ssemble-bot)"
        />
      </svg>
      {!compact && (
        <span className="font-bold text-[21px] tracking-tight text-foreground lowercase leading-none">
          ssemble
        </span>
      )}
    </Link>
  );
}

export function AppShell({
  user,
  children,
  actionSlot,
}: {
  user?: UserRecord | null;
  children: React.ReactNode;
  actionSlot?: React.ReactNode;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  const navLinks = [
    { href: "/dashboard", label: "Projects", icon: FolderKanban },
    { href: "/calendar", label: "Social Calendar", icon: Calendar },
    { href: "/settings", label: "Brand Kit & Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-40 h-16 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <BrandLogo />
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors",
                      active
                        ? "bg-[#3782F7]/10 text-[#3782F7]"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {actionSlot}

            {/* Credit Balance Pill */}
            <Link
              href="/settings?tab=billing"
              title="1 credit = 1 video up to 20 mins"
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-background hover:border-[#3782F7]/50 transition-colors"
            >
              <Coins className="w-4 h-4 text-amber-500" />
              <div className="text-xs leading-none">
                <span className="font-bold text-foreground">{user?.credits ?? 28}</span>
                <span className="text-muted-foreground">
                  /{user?.monthlyCreditLimit ?? 30} credits
                </span>
              </div>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#3782F7]/12 text-[#3782F7]">
                {user?.planTier ?? "PRO"}
              </span>
            </Link>

            <Link href="/settings?tab=billing">
              <Button size="sm" variant="brand" className="hidden lg:inline-flex rounded-md">
                <Crown className="w-3.5 h-3.5" />
                Upgrade
              </Button>
            </Link>

            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/settings"
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl border border-border bg-background hover:bg-muted transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-r from-[#2e90fa] to-[#c7bbfd] flex items-center justify-center text-xs font-bold text-white">
                {(user?.name || "AR")
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-foreground max-w-[96px] truncate">
                {user?.name || "Alex Rivera"}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur-xl px-4 py-2 flex items-center justify-around">
        {navLinks.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-medium",
                active ? "text-[#3782F7]" : "text-muted-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
              {item.label.split(" ")[0]}
            </Link>
          );
        })}
      </div>

      <main className="flex-1 pb-20 md:pb-10">{children}</main>
    </div>
  );
}
