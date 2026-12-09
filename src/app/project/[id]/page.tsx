"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  Download,
  ExternalLink,
  Flame,
  Gamepad2,
  KeyRound,
  Languages,
  Layers,
  Loader2,
  Mic,
  Music2,
  Palette,
  RefreshCw,
  ScanFace,
  Sparkles,
  Square,
  Subtitles,
  Type,
  Volume2,
  Wand2,
  ZoomIn,
} from "lucide-react";
import { ApiKeysModal } from "@/components/api-keys-panel";
import { ClipPreviewPlayer } from "@/components/editor/clip-preview-player";
import { ScheduleClipModal } from "@/components/editor/schedule-clip-modal";
import { useToast } from "@/components/providers";
import { Badge, Button, Modal, Skeleton, Switch } from "@/components/ui/primitives";
import { getApiKeyHeaders, hasAnyConfiguredKey, loadUserApiKeys } from "@/lib/api-keys";
import {
  CAPTION_TEMPLATES,
  DUBBING_VOICE_PRESETS,
  GAMEPLAY_LIBRARY,
  LANGUAGES,
  MUSIC_LIBRARY,
} from "@/lib/constants";
import { cn, formatDuration, scoreColor } from "@/lib/utils";
import type { BrandKitRecord, ClipRecord, ProjectRecord } from "@/types";

type RightTab = "captions" | "dubbing" | "hook" | "layout" | "audio" | "brand";

interface ExportResult {
  exportedUrl: string;
  fileSizeBytes: number;
  renderedWithFfmpeg: boolean;
  ffmpegCommand: string;
  assPreview: string;
  resolution: string;
}

function ProjectEditorContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const projectId = params?.id;
  const ytQueryParam = searchParams.get("v");
  const titleQueryParam = searchParams.get("title");
  const { toast } = useToast();

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [clips, setClips] = useState<ClipRecord[]>([]);
  const [brandKit, setBrandKit] = useState<BrandKitRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedClipId, setSelectedClipId] = useState<string>("");
  const [currentTime, setCurrentTime] = useState(0);
  const [rightTab, setRightTab] = useState<RightTab>("captions");
  const [saving, setSaving] = useState(false);

  // Batch edit mode
  const [batchMode, setBatchMode] = useState(false);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [applyingBatch, setApplyingBatch] = useState(false);

  // Inline word editing
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editingWordDraft, setEditingWordDraft] = useState("");

  // AI action states
  const [regeneratingHook, setRegeneratingHook] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [syncingTranscript, setSyncingTranscript] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [generatingDub, setGeneratingDub] = useState(false);
  const [dubScriptDraft, setDubScriptDraft] = useState("");
  const [browserVoices, setBrowserVoices] = useState<Array<{ name: string; lang: string }>>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis
        .getVoices()
        .map((v) => ({ name: v.name, lang: v.lang }));
      if (list.length > 0) setBrowserVoices(list);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  // Export, Schedule & API Keys Modals
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);

  useEffect(() => {
    setHasKeys(hasAnyConfiguredKey(loadUserApiKeys()));
  }, []);

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    try {
      const qs = new URLSearchParams();
      if (ytQueryParam) qs.set("v", ytQueryParam);
      if (titleQueryParam) qs.set("title", titleQueryParam);
      const queryStr = qs.toString() ? `?${qs.toString()}` : "";
      const res = await fetch(`/api/projects/${projectId}${queryStr}`, {
        cache: "no-store",
        headers: getApiKeyHeaders(),
      });
      if (!res.ok) throw new Error("Project not found");
      const data = await res.json();
      setProject(data.project);
      const sorted: ClipRecord[] = (data.project.clips || []).sort(
        (a: ClipRecord, b: ClipRecord) => b.viralityScore - a.viralityScore
      );
      setClips(sorted);
      setBrandKit(data.brandKit || null);
      if (sorted.length > 0 && !selectedClipId) {
        setSelectedClipId(sorted[0].id);
      }
    } catch {
      toast({ title: "Could not load project", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [projectId, ytQueryParam, titleQueryParam, selectedClipId, toast]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const activeClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) || clips[0] || null,
    [clips, selectedClipId]
  );

  // Keep editable dubbing script synced when switching clip or dubbing language
  useEffect(() => {
    if (!activeClip) return;
    const lang = activeClip.dubbingLanguage || "vi";
    const words =
      lang !== "en" && activeClip.translatedWords?.[lang]?.length
        ? activeClip.translatedWords[lang]
        : activeClip.transcriptWords;
    setDubScriptDraft(words.map((w) => w.word).join(" "));
  }, [activeClip?.id, activeClip?.dubbingLanguage, activeClip?.translatedWords, activeClip?.transcriptWords]);

  const persistClipPatch = useCallback(
    async (clipId: string, patch: Partial<ClipRecord>) => {
      // Optimistic local state update
      setClips((prev) =>
        prev.map((c) => (c.id === clipId ? { ...c, ...patch } : c))
      );
      setSaving(true);
      try {
        const res = await fetch(`/api/clips/${clipId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Save failed");
      } catch {
        toast({ title: "Could not save clip changes", variant: "error" });
      } finally {
        setSaving(false);
      }
    },
    [toast]
  );

  const handleWordEditCommit = () => {
    if (!activeClip || !editingWordId) return;
    const trimmed = editingWordDraft.trim();
    if (!trimmed) {
      setEditingWordId(null);
      return;
    }

    if (
      activeClip.captionLanguage !== "en" &&
      activeClip.translatedWords?.[activeClip.captionLanguage]
    ) {
      const updatedLangWords = activeClip.translatedWords[activeClip.captionLanguage].map((w) =>
        w.id === editingWordId ? { ...w, word: trimmed } : w
      );
      persistClipPatch(activeClip.id, {
        translatedWords: {
          ...activeClip.translatedWords,
          [activeClip.captionLanguage]: updatedLangWords,
        },
      });
    } else {
      const updatedWords = activeClip.transcriptWords.map((w) =>
        w.id === editingWordId ? { ...w, word: trimmed } : w
      );
      persistClipPatch(activeClip.id, { transcriptWords: updatedWords });
    }
    setEditingWordId(null);
  };

  const handleRegenerateHook = async () => {
    if (!activeClip) return;
    setRegeneratingHook(true);
    try {
      const res = await fetch(`/api/clips/${activeClip.id}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getApiKeyHeaders() },
        body: JSON.stringify({
          action: "regenerate_hook",
          clipSnapshot: activeClip,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      if (data.clip) {
        setClips((prev) => prev.map((c) => (c.id === activeClip.id ? data.clip : c)));
      }
      toast({
        title: "Fresh AI Hook Generated",
        description: data.viralityTip || "Hook & CTA updated on your canvas.",
        variant: "success",
      });
    } catch {
      toast({ title: "Could not regenerate hook", variant: "error" });
    } finally {
      setRegeneratingHook(false);
    }
  };

  const handleTranslateCaptions = async (targetLanguage: string) => {
    if (!activeClip) return;
    setTranslating(true);
    try {
      const res = await fetch(`/api/clips/${activeClip.id}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getApiKeyHeaders() },
        body: JSON.stringify({
          action: "translate_captions",
          targetLanguage,
          clipSnapshot: activeClip,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation failed");
      if (data.clip) {
        setClips((prev) => prev.map((c) => (c.id === activeClip.id ? data.clip : c)));
      }
      const langLabel = LANGUAGES.find((l) => l.code === targetLanguage)?.label || targetLanguage;
      const engLabel =
        data.engine === "openai"
          ? "GPT-4o Context AI"
          : data.engine === "gemini"
            ? "Gemini Context AI"
            : "MyMemory";
      toast({
        title: `Đã dịch sang ${langLabel} (${engLabel})`,
        description: "Giữ chuẩn mốc thời gian từng câu.",
        variant: "success",
      });
    } catch {
      toast({ title: "Translation failed", variant: "error" });
    } finally {
      setTranslating(false);
    }
  };

  const handleSyncRealTranscript = async () => {
    if (!activeClip) return;
    setSyncingTranscript(true);
    setSyncError(null);
    try {
      const resolvedSourceUrl =
        project?.sourceUrl ||
        (ytQueryParam ? `https://www.youtube.com/watch?v=${ytQueryParam}` : undefined);
      const res = await fetch(`/api/clips/${activeClip.id}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getApiKeyHeaders() },
        body: JSON.stringify({
          action: "sync_youtube_transcript",
          sourceUrl: resolvedSourceUrl,
          projectTitle: project?.title,
          allClipIds: clips.map((c) => c.id),
          clipSnapshot: activeClip,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsApiKey) {
          setApiKeysOpen(true);
        }
        const msg = data.error || "Sync failed";
        setSyncError(msg);
        throw new Error(msg);
      }
      if (Array.isArray(data.clips) && data.clips.length > 0) {
        setClips(data.clips);
        setCurrentTime(0);
      } else if (data.clip) {
        setClips((prev) => prev.map((c) => (c.id === activeClip.id ? data.clip : c)));
        setCurrentTime(0);
      }
      setSyncError(null);
      const engineName =
        data.engine === "gemini-video"
          ? "Gemini Video AI"
          : data.engine === "supadata"
            ? "Supadata API"
            : "YouTube Captions";
      toast({
        title: `Đã đồng bộ ${data.wordCount || 0} từ thật (${engineName})!`,
        description: "Toàn bộ 4 clips đã khớp đúng nội dung & mốc thời gian gốc của video.",
        variant: "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Video này có thể đang tắt phụ đề.";
      setSyncError(msg);
      toast({
        title: "Không thể lấy phụ đề từ YouTube",
        description: msg,
        variant: "error",
      });
    } finally {
      setSyncingTranscript(false);
    }
  };

  const handleGenerateDubbing = async (
    overrideLang?: string,
    opts?: { customScript?: string; forceRetranslate?: boolean }
  ) => {
    if (!activeClip) return;
    const targetLanguage = overrideLang || activeClip.dubbingLanguage || "vi";
    setGeneratingDub(true);
    try {
      const res = await fetch(`/api/clips/${activeClip.id}/dub`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getApiKeyHeaders() },
        body: JSON.stringify({
          targetLanguage,
          voice: activeClip.dubbingVoice || "nova",
          speed: activeClip.dubbingSpeed ?? 1.05,
          pitch: activeClip.dubbingPitch ?? 1.0,
          originalVolume: activeClip.dubbingOriginalVolume ?? 0.08,
          syncCaptions: true,
          forceRetranslate: opts?.forceRetranslate ?? false,
          customScript: opts?.customScript,
          clipSnapshot: {
            projectId: activeClip.projectId,
            title: activeClip.title,
            startSeconds: activeClip.startSeconds,
            endSeconds: activeClip.endSeconds,
            transcriptWords: activeClip.transcriptWords,
            transcriptSource: activeClip.transcriptSource,
            translatedWords: activeClip.translatedWords,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Dubbing failed");
      if (data.clip) {
        setClips((prev) =>
          prev.map((c) => (c.id === activeClip.id ? { ...c, ...data.clip } : c))
        );
      }
      if (typeof data.script === "string") {
        setDubScriptDraft(data.script);
      }
      const langName = LANGUAGES.find((l) => l.code === targetLanguage)?.label || targetLanguage;
      const engineBadge =
        data.engine === "elevenlabs"
          ? "ElevenLabs Studio"
          : data.engine === "openai-tts"
            ? "OpenAI TTS-1-HD"
            : data.engine === "gemini-tts"
              ? "Gemini Studio TTS"
              : "Neural MP3";
      toast({
        title: `Lồng tiếng ${engineBadge} (${langName}) sẵn sàng!`,
        description:
          data.mp3ReadyCount > 0
            ? `Đã tạo ${data.mp3ReadyCount}/${data.segmentCount} câu audio thật (dịch: ${data.translationEngine}). Bấm Play để nghe!`
            : "Đã dịch xong và bật giọng đọc đồng bộ. Bấm Play để nghe ngay!",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Không tạo được lồng tiếng",
        description: err instanceof Error ? err.message : "Thử lại sau",
        variant: "error",
      });
    } finally {
      setGeneratingDub(false);
    }
  };

  const handlePreviewDubVoice = async () => {
    if (!activeClip) return;
    const firstMp3 = activeClip.dubbingSegments?.find((s) => Boolean(s.audioDataUrl))?.audioDataUrl;
    if (firstMp3) {
      const audio = new Audio(firstMp3);
      audio.playbackRate = activeClip.dubbingSpeed ?? 1.05;
      audio.play().catch(() => {});
      return;
    }

    // Generate real MP3 immediately if not yet synthesized, then play sample
    await handleGenerateDubbing(activeClip.dubbingLanguage || "vi");
  };

  const handleApplyBatchStyle = async () => {
    if (!activeClip || batchIds.length === 0) return;
    setApplyingBatch(true);
    try {
      const stylePatch = {
        captionTemplate: activeClip.captionTemplate,
        wordByWordHighlight: activeClip.wordByWordHighlight,
        showHookBanner: activeClip.showHookBanner,
        hookPosition: activeClip.hookPosition,
        aiFaceTracking: activeClip.aiFaceTracking,
        splitScreenEnabled: activeClip.splitScreenEnabled,
        splitScreenGameplay: activeClip.splitScreenGameplay,
        autoZoomTransitions: activeClip.autoZoomTransitions,
        bRollOverlay: activeClip.bRollOverlay,
        bgMusicTrack: activeClip.bgMusicTrack,
        bgMusicVolume: activeClip.bgMusicVolume,
        autoDucking: activeClip.autoDucking,
        brandKitEnabled: activeClip.brandKitEnabled,
      };

      const res = await fetch("/api/clips/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipIds: batchIds, patch: stylePatch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Batch update failed");

      const updatedMap = new Map((data.clips as ClipRecord[]).map((c) => [c.id, c]));
      setClips((prev) => prev.map((c) => updatedMap.get(c.id) || c));
      toast({
        title: `Applied style to ${data.updatedCount} clips`,
        description: "Captions, layout, music & brand kit synced across selected clips.",
        variant: "success",
      });
      setBatchMode(false);
      setBatchIds([]);
    } catch {
      toast({ title: "Batch edit failed", variant: "error" });
    } finally {
      setApplyingBatch(false);
    }
  };

  const handleExportHd = async () => {
    if (!activeClip) return;
    setExporting(true);
    try {
      const res = await fetch(`/api/clips/${activeClip.id}/export`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Export failed");
      setExportResult(data);
      toast({
        title: "HD MP4 Export Ready!",
        description: data.renderedWithFfmpeg
          ? "Rendered cleanly via FFmpeg pipeline."
          : "Prepared downloadable clip + FFmpeg/ASS spec.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Export error",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const displayWords = useMemo(() => {
    if (!activeClip) return [];
    if (
      activeClip.captionLanguage !== "en" &&
      activeClip.translatedWords?.[activeClip.captionLanguage]?.length
    ) {
      return activeClip.translatedWords[activeClip.captionLanguage];
    }
    return activeClip.transcriptWords;
  }, [activeClip]);

  if (loading) {
    return (
      <div className="h-screen bg-background p-6 flex flex-col gap-4">
        <Skeleton className="h-14 w-full" />
        <div className="grid grid-cols-12 gap-4 flex-1">
          <Skeleton className="col-span-3 h-full" />
          <Skeleton className="col-span-5 h-full" />
          <Skeleton className="col-span-4 h-full" />
        </div>
      </div>
    );
  }

  if (!project || !activeClip) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-display font-bold text-2xl">Project not ready or not found</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Return to your dashboard to inspect processing status or create a new project.
        </p>
        <Link href="/dashboard" className="mt-5">
          <Button>
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-background text-foreground lg:overflow-hidden">
      {/* Top Action Bar */}
      <header className="h-14 shrink-0 border-b border-border bg-card/90 backdrop-blur-xl px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="w-8 h-8 rounded-lg border border-border bg-background hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm sm:text-base truncate">
              {project.title}
            </h1>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="font-semibold text-violet-400">{project.aspectRatio}</span>
              <span>•</span>
              <span>{clips.length} Viral Clips</span>
              <span>•</span>
              <span>{saving ? "Saving..." : "All changes saved"}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setApiKeysOpen(true)}
            className={cn(
              hasKeys
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
            )}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{hasKeys ? "API Keys ✓" : "API Keys"}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setScheduleOpen(true)}
          >
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Schedule Post</span>
          </Button>
          <Button size="sm" onClick={handleExportHd} disabled={exporting}>
            {exporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Rendering HD...
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Export HD MP4
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Main 3-Panel Studio Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT PANEL: AI Ranked Clips + Batch Edit Mode */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-border bg-card/40 flex flex-col min-h-0">
          <div className="p-3.5 border-b border-border flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-400" /> AI Viral Clips
              </h2>
            </div>
            <button
              onClick={() => {
                setBatchMode((m) => !m);
                setBatchIds(batchMode ? [] : clips.map((c) => c.id));
              }}
              className={cn(
                "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1",
                batchMode
                  ? "bg-violet-600 text-white border-violet-500"
                  : "bg-secondary/70 text-muted-foreground border-border hover:text-foreground"
              )}
            >
              <Layers className="w-3 h-3" />
              {batchMode ? "Cancel Batch" : "Batch Edit"}
            </button>
          </div>

          {batchMode && (
            <div className="p-3 bg-violet-500/10 border-b border-violet-500/25 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-violet-300">
                  {batchIds.length} of {clips.length} selected
                </span>
                <button
                  onClick={() =>
                    setBatchIds(batchIds.length === clips.length ? [] : clips.map((c) => c.id))
                  }
                  className="text-violet-400 hover:underline font-medium"
                >
                  {batchIds.length === clips.length ? "Unselect all" : "Select all"}
                </button>
              </div>
              <Button
                size="sm"
                className="w-full"
                disabled={batchIds.length === 0 || applyingBatch}
                onClick={handleApplyBatchStyle}
              >
                {applyingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Apply Current Style to {batchIds.length} Clips
              </Button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {clips.map((clip, idx) => {
              const isSelected = clip.id === activeClip.id;
              const isChecked = batchIds.includes(clip.id);
              return (
                <div
                  key={clip.id}
                  onClick={() => {
                    setSelectedClipId(clip.id);
                    setCurrentTime(0);
                  }}
                  className={cn(
                    "rounded-xl border p-3 cursor-pointer transition-all space-y-2",
                    isSelected
                      ? "border-violet-500 bg-violet-500/12 ring-1 ring-violet-500/40"
                      : "border-border bg-card hover:border-violet-500/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {batchMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBatchIds((prev) =>
                              prev.includes(clip.id)
                                ? prev.filter((id) => id !== clip.id)
                                : [...prev, clip.id]
                            );
                          }}
                          className="text-violet-400 shrink-0"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-muted-foreground" />
                          )}
                        </button>
                      )}
                      <span className="text-[11px] font-mono text-muted-foreground">
                        #{idx + 1}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {formatDuration(clip.durationSeconds)}
                      </span>
                    </div>

                    <span
                      className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black border shrink-0",
                        scoreColor(clip.viralityScore)
                      )}
                    >
                      {clip.viralityScore}/100
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-bold text-foreground leading-snug line-clamp-2">
                    {clip.title}
                  </p>

                  <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                    {clip.viralityReason}
                  </p>

                  <div className="flex flex-wrap gap-1 pt-0.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground font-semibold">
                      {clip.captionTemplate}
                    </span>
                    {clip.splitScreenEnabled && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 font-semibold">
                        Split-Screen
                      </span>
                    )}
                    {clip.captionLanguage !== "en" && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold uppercase">
                        {clip.captionLanguage}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER PANEL: Live 9:16 Video Preview + Trim Handles */}
        <section className="lg:col-span-5 bg-gradient-to-b from-background via-secondary/20 to-background flex items-center justify-center min-h-[540px] lg:min-h-0">
          <ClipPreviewPlayer
            clip={activeClip}
            aspectRatio={project.aspectRatio}
            sourceUrl={
              project.sourceUrl ||
              (ytQueryParam ? `https://www.youtube.com/watch?v=${ytQueryParam}` : null)
            }
            brandKit={brandKit}
            currentTime={currentTime}
            onTimeChange={setCurrentTime}
            onTrimChange={(startSeconds, endSeconds) =>
              persistClipPatch(activeClip.id, {
                startSeconds,
                endSeconds,
                durationSeconds: Math.max(3, Number((endSeconds - startSeconds).toFixed(1))),
              })
            }
          />
        </section>

        {/* RIGHT PANEL: Speed Editing Controls */}
        <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-border bg-card/50 flex flex-col min-h-0">
          {/* Tab Bar */}
          <div className="grid grid-cols-6 border-b border-border bg-card p-1.5 gap-1">
            {(
              [
                { id: "captions", label: "Captions", icon: Subtitles },
                { id: "dubbing", label: "Dubbing", icon: Mic },
                { id: "hook", label: "Hook", icon: Type },
                { id: "layout", label: "Layout", icon: ScanFace },
                { id: "audio", label: "Audio", icon: Music2 },
                { id: "brand", label: "Brand", icon: Palette },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setRightTab(tab.id)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[10px] font-semibold transition-all",
                    rightTab === tab.id
                      ? "bg-[#3782F7] text-white shadow"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* 1. TRANSCRIPT & CAPTIONS TAB */}
            {rightTab === "captions" && (
              <>
                {/* Caption Templates */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Caption Template
                    </h3>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">Word Highlight</span>
                      <Switch
                        checked={activeClip.wordByWordHighlight}
                        onCheckedChange={(val) =>
                          persistClipPatch(activeClip.id, { wordByWordHighlight: val })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {CAPTION_TEMPLATES.map((tpl) => {
                      const active = activeClip.captionTemplate === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          onClick={() =>
                            persistClipPatch(activeClip.id, { captionTemplate: tpl.id })
                          }
                          className={cn(
                            "p-2 rounded-xl border text-center transition-all",
                            active
                              ? "border-violet-500 bg-violet-500/15 ring-1 ring-violet-500/40"
                              : "border-border bg-background hover:bg-secondary/50"
                          )}
                        >
                          <div className="h-8 rounded-lg bg-slate-950 flex items-center justify-center mb-1 px-1 overflow-hidden">
                            <span className={cn("text-[11px]", tpl.previewClass)}>
                              {tpl.id === "OFF" ? "Hidden" : "VIRAL"}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold">{tpl.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Translate Captions */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
                  <label className="text-xs font-bold text-foreground flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <Languages className="w-4 h-4 text-emerald-400" />
                      AI Caption Translation
                    </span>
                    {translating && <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400" />}
                  </label>
                  <select
                    value={activeClip.captionLanguage}
                    disabled={translating}
                    onChange={(e) => handleTranslateCaptions(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-input bg-card text-xs font-medium text-foreground"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.flag} {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Interactive Word-by-Word Transcript Editor */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Transcript (Click word to edit)
                    </h3>
                    <button
                      type="button"
                      onClick={handleSyncRealTranscript}
                      disabled={syncingTranscript}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#3782F7]/12 text-[#3782F7] hover:bg-[#3782F7]/20 text-[10px] font-bold transition-colors disabled:opacity-50"
                      title="Fetch exact word-level timestamps directly from YouTube"
                    >
                      <RefreshCw
                        className={cn("w-3 h-3", syncingTranscript && "animate-spin")}
                      />
                      Sync Real YT
                    </button>
                  </div>
                  {/* Clear transcript source warning when Vercel was blocked by YouTube */}
                  {activeClip.transcriptSource !== "youtube" && (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2">
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 leading-relaxed">
                        ⚠️ Đang hiển thị transcript mẫu vì YouTube chặn IP máy chủ Vercel. Dán{" "}
                        <strong>Gemini API Key (miễn phí)</strong> hoặc{" "}
                        <strong>Supadata Key</strong> rồi bấm <strong>Sync Real YT</strong> để lấy
                        đúng 100% lời thoại thật!
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="brand"
                          onClick={() => setApiKeysOpen(true)}
                          className="h-7 text-[11px]"
                        >
                          <KeyRound className="w-3 h-3" />
                          Nhập API Key
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleSyncRealTranscript}
                          disabled={syncingTranscript}
                          className="h-7 text-[11px]"
                        >
                          <RefreshCw
                            className={cn("w-3 h-3", syncingTranscript && "animate-spin")}
                          />
                          Thử Sync Lại
                        </Button>
                      </div>
                      {syncError && (
                        <p className="text-[11px] font-mono text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg p-2 break-words">
                          Chi tiết lỗi: {syncError}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl border border-border bg-background p-3.5 flex flex-wrap gap-1.5 leading-relaxed">
                    {displayWords.map((w) => {
                      const isCurrent = currentTime >= w.start && currentTime <= w.end + 0.12;
                      const isEditing = editingWordId === w.id;

                      if (isEditing) {
                        return (
                          <input
                            key={w.id}
                            autoFocus
                            value={editingWordDraft}
                            onChange={(e) => setEditingWordDraft(e.target.value)}
                            onBlur={handleWordEditCommit}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleWordEditCommit();
                              if (e.key === "Escape") setEditingWordId(null);
                            }}
                            className="px-1.5 py-0.5 rounded bg-violet-600/25 border border-violet-500 text-xs font-semibold text-foreground w-24 focus:outline-none"
                          />
                        );
                      }

                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            setCurrentTime(w.start);
                            setEditingWordId(w.id);
                            setEditingWordDraft(w.word);
                          }}
                          className={cn(
                            "px-1.5 py-0.5 rounded text-xs transition-colors",
                            isCurrent
                              ? "bg-violet-600 text-white font-bold"
                              : "hover:bg-secondary text-foreground/90"
                          )}
                          title={`Jump to ${w.start}s & edit word`}
                        >
                          {w.word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* 1B. AI VOICE DUBBING TAB (LỒNG TIẾNG) */}
            {rightTab === "dubbing" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-[#3782F7]/30 bg-[#3782F7]/8 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <Mic className="w-4 h-4 text-[#3782F7] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        AI Voice Dubbing (Lồng tiếng)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Tự động dịch &amp; đọc lồng tiếng khớp theo nhịp nói của clip
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(activeClip.dubbingEnabled)}
                    onCheckedChange={(val) => {
                      if (val && !activeClip.dubbingLanguage) {
                        handleGenerateDubbing("vi");
                      } else {
                        persistClipPatch(activeClip.id, { dubbingEnabled: val });
                      }
                    }}
                  />
                </div>

                {/* Dubbing Language */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                    Ngôn ngữ lồng tiếng (Target Language)
                  </label>
                  <select
                    value={activeClip.dubbingLanguage || "vi"}
                    onChange={(e) => {
                      const nextLang = e.target.value;
                      persistClipPatch(activeClip.id, { dubbingLanguage: nextLang });
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-input bg-card text-xs font-semibold text-foreground"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.flag} {l.label}
                      </option>
                    ))}
                  </select>

                  <Button
                    size="sm"
                    className="w-full"
                    disabled={generatingDub}
                    onClick={() =>
                      handleGenerateDubbing(activeClip.dubbingLanguage || "vi", {
                        forceRetranslate: true,
                      })
                    }
                  >
                    {generatingDub ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Đang dịch chuẩn &amp; tạo audio MP3...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Dịch Chuẩn &amp; Tạo Lồng Tiếng MP3
                      </>
                    )}
                  </Button>

                  {activeClip.dubbingSegments && activeClip.dubbingSegments.length > 0 && (
                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      ✓ Đã tạo xong{" "}
                      {activeClip.dubbingSegments.filter((s) => Boolean(s.audioDataUrl)).length}/
                      {activeClip.dubbingSegments.length} đoạn audio MP3 khớp từng câu
                    </p>
                  )}
                </div>

                {/* Voice Selection */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Giọng đọc AI (Voice)
                    </label>
                    <button
                      type="button"
                      onClick={handlePreviewDubVoice}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3782F7] hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Nghe thử giọng
                    </button>
                  </div>

                  <select
                    value={activeClip.dubbingVoice || "nova"}
                    onChange={(e) =>
                      persistClipPatch(activeClip.id, { dubbingVoice: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-input bg-card text-xs font-medium text-foreground"
                  >
                    <optgroup label="AI Studio Presets">
                      {DUBBING_VOICE_PRESETS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </optgroup>
                    {browserVoices.filter((v) =>
                      v.lang
                        .toLowerCase()
                        .startsWith((activeClip.dubbingLanguage || "vi").toLowerCase())
                    ).length > 0 && (
                      <optgroup label="System / Browser Neural Voices">
                        {browserVoices
                          .filter((v) =>
                            v.lang
                              .toLowerCase()
                              .startsWith((activeClip.dubbingLanguage || "vi").toLowerCase())
                          )
                          .slice(0, 12)
                          .map((v) => (
                            <option key={v.name} value={v.name}>
                              {v.name} ({v.lang})
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                {/* Speed, Pitch, Original Voice Volume */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-muted-foreground">Âm lượng tiếng gốc (Original Audio)</span>
                      <span className="font-mono text-[#3782F7]">
                        {Math.round((activeClip.dubbingOriginalVolume ?? 0.12) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeClip.dubbingOriginalVolume ?? 0.12}
                      onChange={(e) =>
                        persistClipPatch(activeClip.id, {
                          dubbingOriginalVolume: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#3782F7]"
                    />
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Đặt 0% để tắt hẳn giọng gốc, hoặc 10–15% để giữ không khí nền.
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-muted-foreground">Tốc độ đọc (Speed)</span>
                      <span className="font-mono text-[#3782F7]">
                        {(activeClip.dubbingSpeed ?? 1.05).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.4}
                      step={0.05}
                      value={activeClip.dubbingSpeed ?? 1.05}
                      onChange={(e) =>
                        persistClipPatch(activeClip.id, {
                          dubbingSpeed: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#3782F7]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-muted-foreground">Cao độ giọng (Pitch)</span>
                      <span className="font-mono text-[#3782F7]">
                        {(activeClip.dubbingPitch ?? 1.0).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.2}
                      step={0.05}
                      value={activeClip.dubbingPitch ?? 1.0}
                      onChange={(e) =>
                        persistClipPatch(activeClip.id, {
                          dubbingPitch: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#3782F7]"
                    />
                  </div>
                </div>

                {/* Editable Dubbing Script */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Kịch bản lồng tiếng ({(activeClip.dubbingLanguage || "vi").toUpperCase()})
                    </p>
                    <span className="text-[10px] text-muted-foreground">Chỉnh sửa trực tiếp</span>
                  </div>
                  <textarea
                    rows={4}
                    value={dubScriptDraft}
                    onChange={(e) => setDubScriptDraft(e.target.value)}
                    placeholder="Nhập hoặc sửa lời lồng tiếng..."
                    className="w-full p-2.5 rounded-lg border border-input bg-card text-xs text-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#3782F7]"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={generatingDub || !dubScriptDraft.trim()}
                    onClick={() =>
                      handleGenerateDubbing(activeClip.dubbingLanguage || "vi", {
                        customScript: dubScriptDraft,
                      })
                    }
                  >
                    <Mic className="w-3.5 h-3.5 text-[#3782F7]" />
                    Áp Dụng Kịch Bản Này &amp; Tạo Lại MP3
                  </Button>
                </div>
              </div>
            )}

            {/* 2. HOOK TITLE & CTA TAB */}
            {rightTab === "hook" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Show Hook Banner & CTA</p>
                    <p className="text-xs text-muted-foreground">
                      Displays scroll-stopping title overlay during the clip
                    </p>
                  </div>
                  <Switch
                    checked={activeClip.showHookBanner}
                    onCheckedChange={(val) =>
                      persistClipPatch(activeClip.id, { showHookBanner: val })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Top Hook Title
                    </label>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleRegenerateHook}
                      disabled={regeneratingHook}
                    >
                      {regeneratingHook ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5 text-violet-400" />
                      )}
                      Regenerate with AI
                    </Button>
                  </div>
                  <textarea
                    rows={2}
                    value={activeClip.hookTitle}
                    onChange={(e) =>
                      persistClipPatch(activeClip.id, { hookTitle: e.target.value })
                    }
                    className="w-full p-3 rounded-xl border border-input bg-background text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Call-to-Action Pill
                  </label>
                  <input
                    type="text"
                    value={activeClip.hookCta}
                    onChange={(e) =>
                      persistClipPatch(activeClip.id, { hookCta: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Hook Banner Position
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["top", "center"] as const).map((pos) => (
                      <button
                        key={pos}
                        onClick={() => persistClipPatch(activeClip.id, { hookPosition: pos })}
                        className={cn(
                          "py-2 rounded-xl border text-xs font-semibold capitalize",
                          activeClip.hookPosition === pos
                            ? "border-violet-500 bg-violet-500/15 text-foreground"
                            : "border-border bg-background text-muted-foreground"
                        )}
                      >
                        {pos} Overlay
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
                  <p className="text-xs font-bold text-emerald-400 mb-1">
                    AI Virality Analysis ({activeClip.viralityScore}/100)
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {activeClip.viralityReason}
                  </p>
                </div>
              </div>
            )}

            {/* 3. LAYOUT & VISUALS TAB */}
            {rightTab === "layout" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div className="flex items-start gap-2.5">
                    <ScanFace className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">AI Face Tracking</p>
                      <p className="text-xs text-muted-foreground">
                        Auto-centers active speaker in {project.aspectRatio} frame
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={activeClip.aiFaceTracking}
                    onCheckedChange={(val) =>
                      persistClipPatch(activeClip.id, { aiFaceTracking: val })
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div className="flex items-start gap-2.5">
                    <ZoomIn className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Auto-Zoom Punch Transitions</p>
                      <p className="text-xs text-muted-foreground">
                        Subtle dynamic zoom-ins on hook and key emphasis beats
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={activeClip.autoZoomTransitions}
                    onCheckedChange={(val) =>
                      persistClipPatch(activeClip.id, { autoZoomTransitions: val })
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">AI B-Roll Cutaway Overlay</p>
                      <p className="text-xs text-muted-foreground">
                        Adds visual pattern-interrupt moments mid-clip
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={activeClip.bRollOverlay}
                    onCheckedChange={(val) =>
                      persistClipPatch(activeClip.id, { bRollOverlay: val })
                    }
                  />
                </div>

                {/* Split-Screen Gameplay */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-start gap-2.5">
                      <Gamepad2 className="w-4 h-4 text-fuchsia-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">Split-Screen Gameplay Mode</p>
                        <p className="text-xs text-muted-foreground">
                          High-retention visual loop on the lower 50%
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={activeClip.splitScreenEnabled}
                      onCheckedChange={(val) =>
                        persistClipPatch(activeClip.id, { splitScreenEnabled: val })
                      }
                    />
                  </div>

                  {activeClip.splitScreenEnabled && (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                      {GAMEPLAY_LIBRARY.map((g) => {
                        const selected = activeClip.splitScreenGameplay === g.id;
                        return (
                          <button
                            key={g.id}
                            onClick={() =>
                              persistClipPatch(activeClip.id, { splitScreenGameplay: g.id })
                            }
                            className={cn(
                              "rounded-xl border p-2.5 text-left transition-all",
                              selected
                                ? "border-violet-500 bg-violet-500/15"
                                : "border-border hover:bg-secondary/60"
                            )}
                          >
                            <div
                              className={cn(
                                "h-10 rounded-lg bg-gradient-to-r mb-2 flex items-end p-1.5",
                                g.accent
                              )}
                            >
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white">
                                {g.category}
                              </span>
                            </div>
                            <p className="text-xs font-semibold truncate">{g.name}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. AUDIO TAB */}
            {rightTab === "audio" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div>
                    <p className="text-sm font-semibold">Auto-Ducking Behind Speech</p>
                    <p className="text-xs text-muted-foreground">
                      Automatically drops music -12dB whenever speaker talks
                    </p>
                  </div>
                  <Switch
                    checked={activeClip.autoDucking}
                    onCheckedChange={(val) =>
                      persistClipPatch(activeClip.id, { autoDucking: val })
                    }
                  />
                </div>

                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Music Volume</span>
                    <span className="font-mono text-violet-400">
                      {Math.round(activeClip.bgMusicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.8}
                    step={0.02}
                    value={activeClip.bgMusicVolume}
                    onChange={(e) =>
                      persistClipPatch(activeClip.id, {
                        bgMusicVolume: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-violet-500"
                  />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Royalty-Free Music Library
                  </h3>
                  <div className="space-y-2">
                    {MUSIC_LIBRARY.map((track) => {
                      const active = activeClip.bgMusicTrack === track.id;
                      return (
                        <button
                          key={track.id}
                          onClick={() =>
                            persistClipPatch(activeClip.id, { bgMusicTrack: track.id })
                          }
                          className={cn(
                            "w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all",
                            active
                              ? "border-violet-500 bg-violet-500/15"
                              : "border-border bg-background hover:bg-secondary/50"
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={cn(
                                "w-8 h-8 rounded-lg flex items-center justify-center",
                                active ? "bg-violet-600 text-white" : "bg-secondary text-muted-foreground"
                              )}
                            >
                              <Music2 className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-foreground">{track.name}</p>
                              <p className="text-[11px] text-muted-foreground">{track.mood}</p>
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-violet-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 5. BRAND KIT TAB */}
            {rightTab === "brand" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div>
                    <p className="text-sm font-semibold">Apply Brand Kit</p>
                    <p className="text-xs text-muted-foreground">
                      Overlay logo watermark, custom font & accent colors
                    </p>
                  </div>
                  <Switch
                    checked={activeClip.brandKitEnabled}
                    onCheckedChange={(val) =>
                      persistClipPatch(activeClip.id, { brandKitEnabled: val })
                    }
                  />
                </div>

                {brandKit && (
                  <div className="rounded-2xl border border-border bg-background p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{brandKit.name}</span>
                      <Badge>Active</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-secondary/60">
                        <p className="text-muted-foreground text-[10px] uppercase">Font</p>
                        <p className="font-semibold mt-0.5">{brandKit.fontFamily}</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/60">
                        <p className="text-muted-foreground text-[10px] uppercase">Watermark</p>
                        <p className="font-semibold mt-0.5 truncate">{brandKit.watermarkText}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      {[
                        { label: "Primary", hex: brandKit.primaryColor },
                        { label: "Secondary", hex: brandKit.secondaryColor },
                        { label: "Caption Pop", hex: brandKit.captionAccent },
                      ].map((swatch) => (
                        <div
                          key={swatch.label}
                          className="flex-1 rounded-lg border border-border p-2 flex items-center gap-2"
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="text-[10px] font-medium truncate">{swatch.label}</span>
                        </div>
                      ))}
                    </div>
                    <Link href="/settings?tab=brand" className="block pt-1">
                      <Button variant="outline" size="sm" className="w-full">
                        <ExternalLink className="w-3.5 h-3.5" />
                        Customize Brand Kit in Settings
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* HD MP4 Export Result Modal */}
      <Modal
        open={Boolean(exportResult)}
        onClose={() => setExportResult(null)}
        title="HD MP4 Export Ready"
        subtitle={exportResult?.resolution}
      >
        {exportResult && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-emerald-400">
                  {exportResult.renderedWithFfmpeg
                    ? "Rendered with local FFmpeg H.264/AAC pipeline"
                    : "Export package ready for download"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  File size: {(exportResult.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB •
                  Word-by-word ASS captions generated
                </p>
              </div>
              <a
                href={exportResult.exportedUrl}
                download={`ssemble-${activeClip.id}.mp4`}
                className="shrink-0"
              >
                <Button size="sm">
                  <Download className="w-4 h-4" />
                  Download MP4
                </Button>
              </a>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                FFmpeg Render Command
              </p>
              <pre className="p-3 rounded-xl bg-slate-950 text-cyan-300 text-[11px] overflow-x-auto font-mono border border-border">
                {exportResult.ffmpegCommand}
              </pre>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Generated Karaoke ASS Subtitle Script
              </p>
              <pre className="p-3 rounded-xl bg-slate-950 text-violet-200 text-[11px] max-h-40 overflow-auto font-mono border border-border">
                {exportResult.assPreview}
              </pre>
            </div>
          </div>
        )}
      </Modal>

      {/* Schedule Modal */}
      <ScheduleClipModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        clips={clips.map((c) => ({
          id: c.id,
          title: c.title,
          hookTitle: c.hookTitle,
          viralityScore: c.viralityScore,
          projectTitle: project.title,
        }))}
        defaultClipId={activeClip.id}
      />

      {/* API Keys Modal */}
      <ApiKeysModal
        open={apiKeysOpen}
        onClose={() => setApiKeysOpen(false)}
        onSaved={(savedKeys) => {
          setHasKeys(hasAnyConfiguredKey(savedKeys));
          if (savedKeys.geminiApiKey || savedKeys.supadataApiKey) {
            handleSyncRealTranscript();
          }
        }}
      />
    </div>
  );
}

export default function ProjectEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen bg-background p-6 flex flex-col gap-4">
          <Skeleton className="h-14 w-full" />
          <div className="grid grid-cols-12 gap-4 flex-1">
            <Skeleton className="col-span-3 h-full" />
            <Skeleton className="col-span-5 h-full" />
            <Skeleton className="col-span-4 h-full" />
          </div>
        </div>
      }
    >
      <ProjectEditorContent />
    </Suspense>
  );
}
