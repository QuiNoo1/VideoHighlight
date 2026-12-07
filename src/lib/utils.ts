import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${tenths}`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function scoreColor(score: number): string {
  if (score >= 90) return "text-emerald-400 border-emerald-500/40 bg-emerald-500/15";
  if (score >= 80) return "text-violet-400 border-violet-500/40 bg-violet-500/15";
  if (score >= 70) return "text-amber-400 border-amber-500/40 bg-amber-500/15";
  return "text-slate-400 border-slate-500/40 bg-slate-500/15";
}

export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && id.length >= 6 ? id.slice(0, 11) : null;
    }
    if (host.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v && v.length >= 6) return v.slice(0, 11);
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live", "v"].includes(parts[0]) && parts[1]) {
        return parts[1].slice(0, 11);
      }
    }
  } catch {
    // Allow bare 11-char video ID fallback
    if (/^[a-zA-Z0-9_-]{11}$/.test(url.trim())) {
      return url.trim();
    }
  }
  return null;
}

export function extractVideoTitleFromUrl(url: string): string {
  const ytId = extractYouTubeVideoId(url);
  if (ytId) {
    return `YouTube Video (${ytId})`;
  }
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("twitch")) {
      const slug = parsed.pathname.split("/").filter(Boolean).pop() || "stream";
      return `Twitch VOD — ${slug}`;
    }
    return `Imported Video — ${parsed.hostname}`;
  } catch {
    return "Imported Video Project";
  }
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
