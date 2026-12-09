"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Film,
  Flame,
  Link2,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Youtube,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { NewProjectModal } from "@/components/new-project-modal";
import { useToast } from "@/components/providers";
import { Badge, Button, Skeleton } from "@/components/ui/primitives";
import { getApiKeyHeaders } from "@/lib/api-keys";
import { cn, extractYouTubeVideoId, formatDuration, formatRelativeDate } from "@/lib/utils";
import type { ProjectRecord, ProjectStatus, SystemCapabilities, UserRecord } from "@/types";

const STATUS_META: Record<
  ProjectStatus,
  { label: string; color: string; spinning?: boolean }
> = {
  QUEUED: {
    label: "Queued",
    color: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    spinning: true,
  },
  TRANSCRIBING: {
    label: "Transcribing",
    color: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
    spinning: true,
  },
  FINDING_VIRAL_MOMENTS: {
    label: "Finding Viral Moments",
    color: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    spinning: true,
  },
  RENDERING: {
    label: "Rendering",
    color: "bg-violet-500/15 text-violet-400 border-violet-500/30",
    spinning: true,
  },
  READY: {
    label: "Ready",
    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  FAILED: {
    label: "Failed",
    color: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  },
};

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [user, setUser] = useState<UserRecord | null>(null);
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [quickUrl, setQuickUrl] = useState("");
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "READY" | "PROCESSING">("ALL");

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", {
        cache: "no-store",
        headers: getApiKeyHeaders(),
      });
      const data = await res.json();
      setProjects(data.projects || []);
      setUser(data.user || null);
      setCapabilities(data.capabilities || null);
    } catch {
      toast({
        title: "Failed to load projects",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Poll /api/projects/[id]/status sequentially (never overlap requests so Gemini/AI is only called ONCE!)
  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== "READY" && p.status !== "FAILED"),
    [projects]
  );

  useEffect(() => {
    if (activeProjects.length === 0) return;

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const pollOnce = async () => {
      if (cancelled) return;
      const updates = await Promise.all(
        activeProjects.map(async (proj) => {
          try {
            const qs = new URLSearchParams({
              title: proj.title,
              createdAt: proj.createdAt,
              aspectRatio: proj.aspectRatio,
              sourceType: proj.sourceType,
              presetStyle: proj.presetStyle,
              ...(proj.sourceUrl ? { sourceUrl: proj.sourceUrl } : {}),
            });
            const res = await fetch(`/api/projects/${proj.id}/status?${qs.toString()}`, {
              cache: "no-store",
              headers: getApiKeyHeaders(),
            });
            if (!res.ok) return null;
            return await res.json();
          } catch {
            return null;
          }
        })
      );

      if (cancelled) return;

      let anyFinished = false;
      setProjects((prev) =>
        prev.map((proj) => {
          const upd = updates.find((u) => u && u.id === proj.id);
          if (!upd) return proj;
          if (proj.status !== "READY" && upd.status === "READY") {
            anyFinished = true;
          }
          return {
            ...proj,
            status: upd.status,
            progress: upd.progress,
            statusMessage: upd.statusMessage,
            clipCount: upd.clipCount,
            errorMessage: upd.errorMessage,
          };
        })
      );

      if (anyFinished) {
        toast({
          title: "Viral clips are ready!",
          description: "Click your project to review Virality Scores & edit captions.",
          variant: "success",
        });
      }

      if (!cancelled) {
        timerId = setTimeout(pollOnce, 1800);
      }
    };

    timerId = setTimeout(pollOnce, 1400);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [activeProjects, toast]);

  const handleQuickUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickUrl.trim()) {
      setModalOpen(true);
      return;
    }
    setQuickSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: quickUrl.trim(),
          aspectRatio: "9:16",
          presetStyle: "BOLD",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to queue video");
      setProjects((prev) => [data.project, ...prev]);
      if (data.user) setUser(data.user);
      setQuickUrl("");
      toast({
        title: "Processing started",
        description: "Watch live status updates on your new project card.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Could not ingest URL",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleDelete = async (projectId: string, title: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      toast({
        title: "Project deleted",
        description: `Removed "${title}" and its clips.`,
        variant: "info",
      });
    } catch {
      toast({ title: "Delete failed", variant: "error" });
    }
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        !search.trim() ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        (p.sourceUrl || "").toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL"
          ? true
          : statusFilter === "READY"
            ? p.status === "READY"
            : p.status !== "READY";
      return matchesSearch && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  return (
    <AppShell
      user={user}
      actionSlot={
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" />
          New Project
        </Button>
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Hero Quick Ingest Strip */}
        <section className="rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-600/12 via-card to-cyan-500/8 p-6 sm:p-8 relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 mb-2">
                <Badge className="bg-violet-500/15 border-violet-500/30 text-violet-400">
                  <Sparkles className="w-3 h-3" /> No-Timeline AI Pipeline
                </Badge>
                {capabilities && (
                  <Badge className="text-[11px]">
                    {capabilities.ai === "demo" ? "Interactive Demo Mode" : `AI: ${capabilities.ai.toUpperCase()}`}
                    {capabilities.ffmpeg ? " • FFmpeg Active" : ""}
                  </Badge>
                )}
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-foreground">
                Turn Any Long Video Into Viral Vertical Clips
              </h1>
              <p className="text-sm text-muted-foreground mt-1.5">
                Paste a YouTube/Twitch link or drop a file. 1 credit = 1 video up to 20 minutes.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:max-w-xl">
              <form onSubmit={handleQuickUrl} className="flex flex-1 gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                    placeholder="Paste YouTube or Twitch URL..."
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-input bg-background/90 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
                <Button type="submit" disabled={quickSubmitting} className="shrink-0 h-11">
                  {quickSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Clip It
                    </>
                  )}
                </Button>
              </form>
              <Button
                variant="outline"
                onClick={() => setModalOpen(true)}
                className="h-11 bg-card/80 shrink-0"
              >
                <UploadCloud className="w-4 h-4 text-violet-400" />
                Upload / Options
              </Button>
            </div>
          </div>
        </section>

        {/* Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-xl text-foreground">Your Projects</h2>
            <Badge>{projects.length}</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-input bg-card text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="flex items-center p-1 rounded-xl border border-border bg-card text-xs font-semibold">
              {(["ALL", "READY", "PROCESSING"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setStatusFilter(tab)}
                  className={cn(
                    "px-3 py-1 rounded-lg transition-colors",
                    statusFilter === tab
                      ? "bg-violet-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab === "ALL" ? "All" : tab === "READY" ? "Ready" : "Processing"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Projects Grid */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <Skeleton className="aspect-video w-full" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card/50 p-14 text-center">
            <div className="w-14 h-14 rounded-2xl bg-violet-500/15 text-violet-400 flex items-center justify-center mx-auto mb-4">
              <Film className="w-7 h-7" />
            </div>
            <h3 className="font-display font-bold text-lg text-foreground">No projects found</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
              Upload your first long-form video or paste a YouTube link to automatically generate
              scored short clips.
            </p>
            <Button className="mt-5" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Create First Project
            </Button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProjects.map((project) => {
              const meta = STATUS_META[project.status];
              const isReady = project.status === "READY";
              const ytId = extractYouTubeVideoId(project.sourceUrl);
              const editorHref = ytId
                ? `/project/${project.id}?v=${encodeURIComponent(ytId)}&title=${encodeURIComponent(project.title)}`
                : `/project/${project.id}`;
              return (
                <div
                  key={project.id}
                  className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-violet-500/45 transition-all flex flex-col justify-between shadow-sm hover:shadow-xl hover:shadow-violet-950/10"
                >
                  <div>
                    {/* Thumbnail */}
                    <div
                      onClick={() => isReady && router.push(editorHref)}
                      className={cn(
                        "relative aspect-video bg-slate-950 overflow-hidden",
                        isReady && "cursor-pointer"
                      )}
                    >
                      <img
                        src={project.thumbnailUrl || "/media/thumb-podcast.svg"}
                        alt={project.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                      {/* Status Badge */}
                      <div className="absolute top-3 left-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md",
                            meta.color
                          )}
                        >
                          {meta.spinning ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          {meta.label}
                        </span>
                      </div>

                      {/* Aspect Ratio & Duration */}
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-black/70 text-[11px] font-bold text-white backdrop-blur-sm">
                          {project.aspectRatio}
                        </span>
                      </div>

                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white/90">
                        <span className="inline-flex items-center gap-1 font-medium">
                          {project.sourceType === "YOUTUBE" ? (
                            <Youtube className="w-3.5 h-3.5 text-rose-400" />
                          ) : (
                            <Film className="w-3.5 h-3.5 text-violet-400" />
                          )}
                          {project.sourceType}
                        </span>
                        <span className="inline-flex items-center gap-1 bg-black/65 px-2 py-0.5 rounded text-[11px] font-mono">
                          <Clock className="w-3 h-3" />
                          {formatDuration(project.durationSeconds)}
                        </span>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="p-4 space-y-3">
                      <h3 className="font-display font-bold text-base text-foreground line-clamp-2 leading-snug">
                        {project.title}
                      </h3>

                      {/* Live Async Pipeline Progress Bar */}
                      {!isReady && project.status !== "FAILED" ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-violet-400 font-medium truncate pr-2">
                              {project.statusMessage}
                            </span>
                            <span className="font-mono font-bold text-foreground">
                              {project.progress}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-secondary overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 transition-all duration-500"
                              style={{ width: `${Math.max(8, project.progress)}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                            <Flame className="w-3.5 h-3.5 text-orange-400" />
                            {project.clipCount ?? 0} viral clips generated
                          </span>
                          <span>{formatRelativeDate(project.createdAt)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="px-4 py-3 border-t border-border/70 flex items-center justify-between gap-2 bg-secondary/20">
                    {isReady ? (
                      <Link href={editorHref} className="flex-1">
                        <Button size="sm" className="w-full">
                          <Sparkles className="w-3.5 h-3.5" />
                          Open Clip Editor
                        </Button>
                      </Link>
                    ) : (
                      <Button size="sm" variant="secondary" disabled className="flex-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {meta.label}...
                      </Button>
                    )}

                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(project.id, project.title)}
                      title="Delete project"
                      className="text-muted-foreground hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <NewProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(newProj) => {
          setProjects((prev) => [newProj, ...prev]);
          fetchProjects();
        }}
      />
    </AppShell>
  );
}
