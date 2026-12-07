"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  ScheduleClipModal,
  type SchedulableClipOption,
} from "@/components/editor/schedule-clip-modal";
import { useToast } from "@/components/providers";
import { Badge, Button, Modal, Skeleton } from "@/components/ui/primitives";
import { SOCIAL_PLATFORMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ScheduledPostRecord, SocialAccountRecord, SocialPlatform, UserRecord } from "@/types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function CalendarPage() {
  const { toast } = useToast();

  const [posts, setPosts] = useState<ScheduledPostRecord[]>([]);
  const [clips, setClips] = useState<SchedulableClipOption[]>([]);
  const [accounts, setAccounts] = useState<SocialAccountRecord[]>([]);
  const [user, setUser] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [inspectPost, setInspectPost] = useState<ScheduledPostRecord | null>(null);

  const loadCalendar = useCallback(async () => {
    try {
      const res = await fetch("/api/calendar", { cache: "no-store" });
      const data = await res.json();
      setPosts(data.posts || []);
      setClips(data.availableClips || []);
      setAccounts(data.socialAccounts || []);
      setUser(data.user || null);
    } catch {
      toast({ title: "Could not load calendar", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const handleToggleAccount = async (platform: SocialPlatform, currentlyConnected: boolean) => {
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialToggle: { platform, connect: !currentlyConnected },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Failed");
      setAccounts(data.socialAccounts || []);
      toast({
        title: !currentlyConnected ? "Social account connected" : "Social account disconnected",
        description: `${platform.replace("_", " ")} OAuth status updated.`,
        variant: "success",
      });
    } catch {
      toast({ title: "Could not update social connection", variant: "error" });
    }
  };

  const handlePublishNow = async (postId: string) => {
    try {
      const res = await fetch(`/api/calendar/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PUBLISHED" }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({
        title: "Clip published!",
        description: "Post marked as live on target platform.",
        variant: "success",
      });
      setInspectPost(null);
      loadCalendar();
    } catch {
      toast({ title: "Publish action failed", variant: "error" });
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/calendar/${postId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setInspectPost(null);
      toast({ title: "Scheduled post removed", variant: "info" });
    } catch {
      toast({ title: "Delete failed", variant: "error" });
    }
  };

  const postsByDay = useMemo(() => {
    const map = new Map<string, ScheduledPostRecord[]>();
    for (const p of posts) {
      const key = toDateKey(new Date(p.scheduledFor));
      const existing = map.get(key) || [];
      existing.push(p);
      map.set(key, existing);
    }
    return map;
  }, [posts]);

  const calendarDays = useMemo(() => {
    if (viewMode === "week") {
      const start = new Date(cursorDate);
      start.setDate(start.getDate() - start.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { date: d, inMonth: true };
      });
    }

    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return { date: d, inMonth: d.getMonth() === month };
    });
  }, [cursorDate, viewMode]);

  const shiftPeriod = (dir: -1 | 1) => {
    setCursorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === "week") next.setDate(next.getDate() + dir * 7);
      else next.setMonth(next.getMonth() + dir);
      return next;
    });
  };

  const todayKey = toDateKey(new Date());

  return (
    <AppShell
      user={user}
      actionSlot={
        <Button
          size="sm"
          onClick={() => {
            setModalDefaultDate(undefined);
            setScheduleModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          Schedule Clip
        </Button>
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {/* Header & Connected Accounts */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              Social Scheduler & Calendar
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Auto-publish clips across TikTok, YouTube Shorts, Instagram Reels, and X.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SOCIAL_PLATFORMS.map((plat) => {
              const acc = accounts.find((a) => a.platform === plat.id);
              const connected = Boolean(acc?.connected);
              return (
                <button
                  key={plat.id}
                  onClick={() => handleToggleAccount(plat.id, connected)}
                  className={cn(
                    "inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all",
                    connected
                      ? plat.bgClass
                      : "border-dashed border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                  title={connected ? `Connected as ${acc?.handle}` : `Connect ${plat.name}`}
                >
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full",
                      connected ? "bg-emerald-400" : "bg-slate-500"
                    )}
                  />
                  <span>{plat.shortName}</span>
                  {connected ? (
                    <span className="opacity-80 hidden sm:inline">{acc?.handle}</span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-[10px]">
                      <Link2 className="w-3 h-3" /> Connect
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Calendar + Upcoming Sidebar */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Calendar Board */}
          <div className="lg:col-span-9 rounded-2xl border border-border bg-card overflow-hidden">
            {/* Toolbar */}
            <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button size="icon" variant="outline" onClick={() => shiftPeriod(-1)}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setCursorDate(new Date())}
                >
                  Today
                </Button>
                <Button size="icon" variant="outline" onClick={() => shiftPeriod(1)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <h2 className="font-display font-bold text-base sm:text-lg ml-2">
                  {cursorDate.toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  })}
                </h2>
              </div>

              <div className="flex items-center p-1 rounded-xl border border-border bg-background text-xs font-semibold">
                <button
                  onClick={() => setViewMode("month")}
                  className={cn(
                    "px-3 py-1 rounded-lg transition-colors",
                    viewMode === "month"
                      ? "bg-violet-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setViewMode("week")}
                  className={cn(
                    "px-3 py-1 rounded-lg transition-colors",
                    viewMode === "week"
                      ? "bg-violet-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Weekly
                </button>
              </div>
            </div>

            {/* Day Headers */}
            <div className="grid grid-cols-7 border-b border-border bg-secondary/40 text-center py-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {DAY_NAMES.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            {/* Day Grid */}
            {loading ? (
              <div className="p-6">
                <Skeleton className="h-[460px] w-full" />
              </div>
            ) : (
              <div className="grid grid-cols-7">
                {calendarDays.map(({ date, inMonth }) => {
                  const key = toDateKey(date);
                  const dayPosts = postsByDay.get(key) || [];
                  const isToday = key === todayKey;

                  return (
                    <div
                      key={key}
                      onClick={() => {
                        setModalDefaultDate(key);
                        setScheduleModalOpen(true);
                      }}
                      className={cn(
                        "border-b border-r border-border/70 p-2 cursor-pointer hover:bg-secondary/35 transition-colors flex flex-col gap-1.5",
                        viewMode === "week" ? "min-h-[320px]" : "min-h-[112px]",
                        !inMonth && "bg-secondary/15 opacity-55"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                            isToday
                              ? "bg-violet-600 text-white"
                              : "text-muted-foreground"
                          )}
                        >
                          {date.getDate()}
                        </span>
                        {dayPosts.length > 0 && (
                          <span className="text-[10px] font-semibold text-muted-foreground">
                            {dayPosts.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {dayPosts.map((post) => {
                          const plat = SOCIAL_PLATFORMS.find((s) => s.id === post.platform);
                          const timeStr = new Date(post.scheduledFor).toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                          });
                          return (
                            <button
                              key={post.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectPost(post);
                              }}
                              className={cn(
                                "w-full text-left px-2 py-1 rounded-lg border text-[10px] font-semibold truncate transition-transform hover:scale-[1.02]",
                                plat?.bgClass || "bg-violet-500/15 text-violet-300 border-violet-500/30"
                              )}
                            >
                              <span className="font-bold">{plat?.shortName}</span> • {timeStr}
                              <div className="truncate font-normal opacity-90">
                                {post.clipTitle}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Queue */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-violet-400" />
                  Scheduled Queue
                </h3>
                <Badge>{posts.length}</Badge>
              </div>

              {posts.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  Click any day on the calendar to schedule your first viral clip.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {posts.map((post) => {
                    const plat = SOCIAL_PLATFORMS.find((s) => s.id === post.platform);
                    return (
                      <div
                        key={post.id}
                        onClick={() => setInspectPost(post)}
                        className="rounded-xl border border-border bg-background p-3 cursor-pointer hover:border-violet-500/45 transition-colors space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                              plat?.bgClass
                            )}
                          >
                            {plat?.shortName}
                          </span>
                          <span
                            className={cn(
                              "text-[10px] font-bold uppercase",
                              post.status === "PUBLISHED"
                                ? "text-emerald-400"
                                : "text-amber-400"
                            )}
                          >
                            {post.status}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-foreground line-clamp-1">
                          {post.clipTitle}
                        </p>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(post.scheduledFor).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Schedule Modal */}
      <ScheduleClipModal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        clips={clips}
        defaultDate={modalDefaultDate}
        onScheduled={loadCalendar}
      />

      {/* Inspect Scheduled Post Modal */}
      <Modal
        open={Boolean(inspectPost)}
        onClose={() => setInspectPost(null)}
        title={inspectPost?.clipTitle || "Scheduled Post"}
        subtitle={
          inspectPost
            ? `${inspectPost.platform.replace("_", " ")} • ${new Date(
                inspectPost.scheduledFor
              ).toLocaleString()}`
            : undefined
        }
      >
        {inspectPost && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge
                className={
                  inspectPost.status === "PUBLISHED"
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                }
              >
                {inspectPost.status === "PUBLISHED" ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <Clock className="w-3 h-3" />
                )}
                {inspectPost.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Project: {inspectPost.projectTitle}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Caption
              </p>
              <p className="text-sm text-foreground whitespace-pre-wrap">{inspectPost.caption}</p>
              {inspectPost.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {inspectPost.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-semibold text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-md"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <Button
                size="sm"
                variant="destructive"
                onClick={() => handleDeletePost(inspectPost.id)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Post
              </Button>
              {inspectPost.status !== "PUBLISHED" && (
                <Button size="sm" onClick={() => handlePublishNow(inspectPost.id)}>
                  <Send className="w-3.5 h-3.5" />
                  Publish Now
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
