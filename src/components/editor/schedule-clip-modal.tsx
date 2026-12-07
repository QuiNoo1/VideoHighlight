"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check, Hash, Loader2, Send, Sparkles } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Modal } from "@/components/ui/primitives";
import { SOCIAL_PLATFORMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { SocialPlatform } from "@/types";

export interface SchedulableClipOption {
  id: string;
  title: string;
  hookTitle: string;
  viralityScore: number;
  projectTitle?: string;
}

export function ScheduleClipModal({
  open,
  onClose,
  clips,
  defaultClipId,
  defaultDate,
  onScheduled,
}: {
  open: boolean;
  onClose: () => void;
  clips: SchedulableClipOption[];
  defaultClipId?: string;
  defaultDate?: string; // YYYY-MM-DD
  onScheduled?: () => void;
}) {
  const { toast } = useToast();

  const [clipId, setClipId] = useState(defaultClipId || clips[0]?.id || "");
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(["TIKTOK", "YOUTUBE_SHORTS"]);
  const [dateStr, setDateStr] = useState(() => {
    if (defaultDate) return defaultDate;
    const tomorrow = new Date(Date.now() + 86400_000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [timeStr, setTimeStr] = useState("18:00");
  const [caption, setCaption] = useState("");
  const [hashtagInput, setHashtagInput] = useState("aitools, shortform, contentcreator, viral");
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultClipId) setClipId(defaultClipId);
    else if (!clipId && clips[0]?.id) setClipId(clips[0].id);
  }, [defaultClipId, clips, clipId]);

  useEffect(() => {
    if (defaultDate) setDateStr(defaultDate);
  }, [defaultDate]);

  useEffect(() => {
    const selected = clips.find((c) => c.id === clipId);
    if (selected && !caption) {
      setCaption(`${selected.hookTitle} — Watch until the end!`);
    }
  }, [clipId, clips, caption]);

  const togglePlatform = (plat: SocialPlatform) => {
    setPlatforms((prev) =>
      prev.includes(plat) ? prev.filter((p) => p !== plat) : [...prev, plat]
    );
  };

  const handleGenerateAI = async () => {
    if (!clipId) return;
    setGenerating(true);
    try {
      const res = await fetch(`/api/clips/${clipId}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_social_copy",
          platform: platforms[0] || "TIKTOK",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI generation failed");
      setCaption(data.caption);
      setHashtagInput((data.hashtags || []).join(", "));
      toast({
        title: "Platform copy & hashtags generated",
        description: `Optimized for ${platforms[0] || "TikTok"} engagement.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "AI generation error",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clipId || platforms.length === 0) {
      toast({
        title: "Select a clip and at least one platform",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const scheduledFor = new Date(`${dateStr}T${timeStr}:00`).toISOString();
      const hashtags = hashtagInput
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean);

      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clipId,
          platforms,
          scheduledFor,
          caption,
          hashtags,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to schedule");

      toast({
        title: `Scheduled to ${platforms.length} platform${platforms.length > 1 ? "s" : ""}`,
        description: `Queued for ${dateStr} at ${timeStr}.`,
        variant: "success",
      });
      onScheduled?.();
      onClose();
    } catch (err) {
      toast({
        title: "Scheduling failed",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Schedule Viral Clip"
      subtitle="Auto-publish to TikTok, YouTube Shorts, Instagram Reels, and X with AI-tailored copy."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Clip Picker */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Select Clip
          </label>
          <select
            value={clipId}
            onChange={(e) => {
              setClipId(e.target.value);
              const found = clips.find((c) => c.id === e.target.value);
              if (found) setCaption(`${found.hookTitle} — Watch until the end!`);
            }}
            className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
          >
            {clips.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.viralityScore}/100] {c.title}
              </option>
            ))}
          </select>
        </div>

        {/* Platform Multi-select */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Target Social Channels
          </label>
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            {SOCIAL_PLATFORMS.map((p) => {
              const selected = platforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePlatform(p.id)}
                  className={cn(
                    "flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all",
                    selected
                      ? "border-violet-500 bg-violet-500/15 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{p.name}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-violet-400" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Date
            </label>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Publish Time</label>
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
              required
            />
          </div>
        </div>

        {/* AI Caption Box */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Post Caption
            </label>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleGenerateAI}
              disabled={generating || !clipId}
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              )}
              AI Generate Copy
            </Button>
          </div>
          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a scroll-stopping caption..."
            className="w-full p-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        {/* Hashtags */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
            <Hash className="w-3.5 h-3.5" /> Hashtags (comma-separated)
          </label>
          <input
            type="text"
            value={hashtagInput}
            onChange={(e) => setHashtagInput(e.target.value)}
            className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Schedule Post{platforms.length > 1 ? `s (${platforms.length})` : ""}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
