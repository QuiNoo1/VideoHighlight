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
  Sparkles,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/providers";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { UserRecord } from "@/types";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-cyan-400 p-[1px] shadow-lg shadow-violet-600/25">
        <div className="w-full h-full rounded-[11px] bg-slate-950 flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-violet-300 group-hover:scale-110 transition-transform" />
        </div>
      </div>
      {!compact && (
        <div className="flex items-baseline gap-1">
          <span className="font-display font-extrabold text-lg tracking-tight text-foreground">
            Ssemble
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400 border border-violet-500/30">
            AI
          </span>
        </div>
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
      <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-background/85 backdrop-blur-xl">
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
                      "flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors",
                      active
                        ? "bg-violet-500/15 text-violet-400 border border-violet-500/25"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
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
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-card hover:border-violet-500/40 transition-colors"
            >
              <Coins className="w-4 h-4 text-amber-400" />
              <div className="text-xs leading-none">
                <span className="font-bold text-foreground">{user?.credits ?? 28}</span>
                <span className="text-muted-foreground">
                  /{user?.monthlyCreditLimit ?? 30} credits
                </span>
              </div>
              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400">
                {user?.planTier ?? "PRO"}
              </span>
            </Link>

            <Link href="/settings?tab=billing">
              <Button size="sm" variant="primary" className="hidden lg:inline-flex">
                <Crown className="w-3.5 h-3.5" />
                Upgrade
              </Button>
            </Link>

            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/settings"
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl border border-border bg-card hover:bg-secondary/60 transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-xs font-bold text-white">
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
                active ? "text-violet-400" : "text-muted-foreground"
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
