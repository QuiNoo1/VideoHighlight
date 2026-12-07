"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Coins,
  Film,
  Globe,
  Link2,
  Loader2,
  Sparkles,
  UploadCloud,
  Youtube,
} from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Modal } from "@/components/ui/primitives";
import { CAPTION_TEMPLATES, LANGUAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AspectRatio, CaptionTemplate, ProjectRecord } from "@/types";

export function NewProjectModal({
  open,
  onClose,
  onCreated,
  initialUrl = "",
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (project: ProjectRecord) => void;
  initialUrl?: string;
}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"url" | "upload">(initialUrl ? "url" : "url");
  const [sourceUrl, setSourceUrl] = useState(initialUrl);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("9:16");
  const [sourceLanguage, setSourceLanguage] = useState("en");
  const [audioTrack, setAudioTrack] = useState("original");
  const [captionLanguage, setCaptionLanguage] = useState("en");
  const [presetStyle, setPresetStyle] = useState<CaptionTemplate>("BOLD");
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleFilePick = (picked: File | null) => {
    if (!picked) return;
    setFile(picked);
    setMode("upload");
    if (!title) {
      setTitle(picked.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "url" && !sourceUrl.trim()) {
      toast({
        title: "Enter a video link",
        description: "Paste any YouTube or Twitch URL to start AI clipping.",
        variant: "error",
      });
      return;
    }
    if (mode === "upload" && !file) {
      toast({
        title: "Select a video file",
        description: "Drop an MP4, MOV, or MKV file to upload.",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      let res: Response;
      if (mode === "upload" && file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", title || file.name.replace(/\.[^/.]+$/, ""));
        fd.append("aspectRatio", aspectRatio);
        fd.append("sourceLanguage", sourceLanguage);
        fd.append("audioTrack", audioTrack);
        fd.append("captionLanguage", captionLanguage);
        fd.append("presetStyle", presetStyle);
        res = await fetch("/api/projects", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceUrl: sourceUrl.trim(),
            title: title.trim() || undefined,
            aspectRatio,
            sourceLanguage,
            audioTrack,
            captionLanguage,
            presetStyle,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create project");
      }

      toast({
        title: "AI pipeline started!",
        description: "Transcribing & scoring viral moments in the background.",
        variant: "success",
      });

      setSourceUrl("");
      setFile(null);
      setTitle("");
      onCreated(data.project);
      onClose();
    } catch (err) {
      toast({
        title: "Could not start project",
        description: err instanceof Error ? err.message : "Unknown error",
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
      title="Create Viral Clips with AI"
      subtitle="Paste a YouTube/Twitch link or drop a long-form video — no timeline editing required."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Source Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-secondary/70 border border-border">
          <button
            type="button"
            onClick={() => setMode("url")}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all",
              mode === "url"
                ? "bg-card text-foreground shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Youtube className="w-4 h-4 text-rose-400" />
            YouTube / Twitch URL
          </button>
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all",
              mode === "upload"
                ? "bg-card text-foreground shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <UploadCloud className="w-4 h-4 text-violet-400" />
            Upload Local Video
          </button>
        </div>

        {/* Source Input */}
        {mode === "url" ? (
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Video Link (YouTube, Twitch VOD, Podcast)
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-input bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: "Try AI Founder Podcast",
                  url: "https://www.youtube.com/watch?v=ssembleDemoPodcast2026",
                  title: "Why AI Creators Are Outgrowing Media Agencies",
                },
                {
                  label: "Try Twitch Highlight VOD",
                  url: "https://www.twitch.tv/videos/224488991",
                  title: "Insane Ranked Comeback + Chat Reactions",
                },
              ].map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setSourceUrl(sample.url);
                    setTitle(sample.title);
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 border border-violet-500/20 transition-colors"
                >
                  + {sample.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) handleFilePick(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all",
              dragging
                ? "border-violet-500 bg-violet-500/10"
                : "border-border hover:border-violet-500/60 hover:bg-secondary/40"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/x-matroska,video/webm,.mp4,.mov,.mkv"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
            />
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 text-violet-400 flex items-center justify-center mx-auto mb-3">
              {file ? <Film className="w-6 h-6" /> : <UploadCloud className="w-6 h-6" />}
            </div>
            {file ? (
              <div>
                <p className="text-sm font-bold text-foreground">{file.name}</p>
                <p className="text-xs text-emerald-400 mt-1">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB • Ready for AI processing
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Drag & drop your video or click to browse
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Supports MP4, MOV, MKV up to 250MB (up to 20 mins = 1 credit)
                </p>
              </div>
            )}
          </div>
        )}

        {/* Optional Custom Title */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Project Title (Optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Auto-detected from link or filename..."
            className="mt-1.5 w-full h-10 px-3.5 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Target Aspect Ratio
          </label>
          <div className="grid grid-cols-3 gap-2.5 mt-1.5">
            {(
              [
                { id: "9:16", label: "9:16 Vertical", desc: "TikTok, Shorts, Reels" },
                { id: "1:1", label: "1:1 Square", desc: "Feed, LinkedIn, X" },
                { id: "16:9", label: "16:9 Wide", desc: "YouTube Highlights" },
              ] as const
            ).map((ar) => (
              <button
                key={ar.id}
                type="button"
                onClick={() => setAspectRatio(ar.id)}
                className={cn(
                  "p-3 rounded-xl border text-left transition-all",
                  aspectRatio === ar.id
                    ? "border-violet-500 bg-violet-500/12 ring-1 ring-violet-500/50"
                    : "border-border bg-background hover:bg-secondary/50"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">{ar.label}</span>
                  {aspectRatio === ar.id && <Check className="w-4 h-4 text-violet-400" />}
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{ar.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Languages & Audio Track */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" /> Source Language
            </label>
            <select
              value={sourceLanguage}
              onChange={(e) => setSourceLanguage(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.flag} {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Audio Track</label>
            <select
              value={audioTrack}
              onChange={(e) => setAudioTrack(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
            >
              <option value="original">Original Audio</option>
              <option value="voice-isolate">AI Voice Isolation</option>
              <option value="dub-en">English Multi-Track</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Caption Language</label>
            <select
              value={captionLanguage}
              onChange={(e) => setCaptionLanguage(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.flag} {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Preset Caption Style */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Preset Caption Style
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1.5">
            {CAPTION_TEMPLATES.filter((t) => t.id !== "OFF").map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setPresetStyle(tpl.id)}
                className={cn(
                  "p-2.5 rounded-xl border text-center transition-all",
                  presetStyle === tpl.id
                    ? "border-violet-500 bg-violet-500/15"
                    : "border-border bg-background hover:bg-secondary/50"
                )}
              >
                <div className="h-9 flex items-center justify-center rounded-lg bg-slate-950 mb-1.5 overflow-hidden px-1">
                  <span className={cn("text-xs", tpl.previewClass)}>VIRAL</span>
                </div>
                <p className="text-xs font-semibold text-foreground">{tpl.name}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Footer Submit */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>
              Cost: <strong className="text-foreground">1 credit</strong> (up to 20 mins)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Queuing AI Job...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Viral Clips
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
