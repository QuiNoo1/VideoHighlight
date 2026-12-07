"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Gamepad2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  ScanFace,
  Scissors,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { GAMEPLAY_LIBRARY, MUSIC_LIBRARY } from "@/lib/constants";
import { cn, formatTimecode } from "@/lib/utils";
import type { AspectRatio, BrandKitRecord, ClipRecord, TranscriptWord } from "@/types";

export function ClipPreviewPlayer({
  clip,
  aspectRatio,
  brandKit,
  currentTime,
  onTimeChange,
  onTrimChange,
}: {
  clip: ClipRecord;
  aspectRatio: AspectRatio;
  brandKit?: BrandKitRecord | null;
  currentTime: number;
  onTimeChange: (t: number) => void;
  onTrimChange: (startSeconds: number, endSeconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const gameplayRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  const clipDuration = Math.max(5, Number((clip.endSeconds - clip.startSeconds).toFixed(1)));
  const [trimStartOffset, setTrimStartOffset] = useState(0);
  const [trimEndOffset, setTrimEndOffset] = useState(clipDuration);

  // Sync trim bounds when switching clips
  useEffect(() => {
    setTrimStartOffset(0);
    setTrimEndOffset(clipDuration);
    setPlaying(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [clip.id, clipDuration]);

  // Active transcript words (original or translated)
  const activeWords: TranscriptWord[] = useMemo(() => {
    if (
      clip.captionLanguage !== "en" &&
      clip.translatedWords &&
      clip.translatedWords[clip.captionLanguage]?.length
    ) {
      return clip.translatedWords[clip.captionLanguage];
    }
    return clip.transcriptWords || [];
  }, [clip.captionLanguage, clip.translatedWords, clip.transcriptWords]);

  // Smooth playback timer synced with <video>
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const delta = (now - lastTs) / 1000;
      lastTs = now;
      onTimeChange(
        currentTime + delta >= trimEndOffset ? trimStartOffset : currentTime + delta
      );
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, currentTime, trimStartOffset, trimEndOffset, onTimeChange]);

  // Keep HTML5 videos synced with play/pause state
  useEffect(() => {
    const v = videoRef.current;
    const g = gameplayRef.current;
    if (playing) {
      v?.play().catch(() => {});
      g?.play().catch(() => {});
    } else {
      v?.pause();
      g?.pause();
    }
  }, [playing, clip.splitScreenEnabled, clip.splitScreenGameplay]);

  const togglePlay = () => {
    if (!playing && currentTime >= trimEndOffset - 0.1) {
      onTimeChange(trimStartOffset);
    }
    setPlaying((p) => !p);
  };

  const seekTo = (sec: number) => {
    const clamped = Math.max(trimStartOffset, Math.min(trimEndOffset, sec));
    onTimeChange(clamped);
    if (videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = clamped % Math.max(1, videoRef.current.duration);
    }
  };

  // Determine active caption chunk (4 words at a time)
  const activeWordIndex = useMemo(() => {
    const idx = activeWords.findIndex((w) => currentTime >= w.start && currentTime <= w.end + 0.15);
    if (idx !== -1) return idx;
    // Closest previous word
    for (let i = activeWords.length - 1; i >= 0; i--) {
      if (currentTime >= activeWords[i].start) return i;
    }
    return 0;
  }, [activeWords, currentTime]);

  const chunkStart = Math.floor(activeWordIndex / 4) * 4;
  const visibleChunk = activeWords.slice(chunkStart, chunkStart + 4);
  const isSpeakingNow = activeWords.some(
    (w) => currentTime >= w.start && currentTime <= w.end + 0.08
  );

  const selectedGameplay =
    GAMEPLAY_LIBRARY.find((g) => g.id === clip.splitScreenGameplay) || GAMEPLAY_LIBRARY[0];
  const selectedMusic =
    MUSIC_LIBRARY.find((m) => m.id === clip.bgMusicTrack) || MUSIC_LIBRARY[0];

  const aspectClass =
    aspectRatio === "9:16"
      ? "aspect-[9/16] max-w-[310px]"
      : aspectRatio === "1:1"
        ? "aspect-square max-w-[400px]"
        : "aspect-video max-w-[540px]";

  const watermarkPosClass = {
    "top-left": "top-3 left-3",
    "top-right": "top-3 right-3",
    "bottom-left": "bottom-12 left-3",
    "bottom-right": "bottom-12 right-3",
  }[brandKit?.watermarkPosition || "top-right"];

  const captionAccent = clip.brandKitEnabled && brandKit?.captionAccent ? brandKit.captionAccent : "#FACC15";
  const primaryColor = clip.brandKitEnabled && brandKit?.primaryColor ? brandKit.primaryColor : "#7C3AED";
  const effectiveMusicLevel =
    selectedMusic.id === "none"
      ? 0
      : clip.autoDucking && isSpeakingNow
        ? Math.round(clip.bgMusicVolume * 35)
        : Math.round(clip.bgMusicVolume * 100);

  return (
    <div className="flex flex-col items-center justify-between h-full w-full py-3 px-4 select-none">
      {/* Live Canvas Container */}
      <div className="flex-1 flex items-center justify-center w-full min-h-0">
        <div
          className={cn(
            "relative w-full rounded-[1.75rem] border-[4px] border-slate-800/90 bg-slate-950 overflow-hidden shadow-2xl shadow-violet-950/30 flex flex-col transition-all duration-300",
            aspectClass
          )}
          style={{
            fontFamily: clip.brandKitEnabled && brandKit?.fontFamily ? brandKit.fontFamily : undefined,
          }}
        >
          {/* Main Speaker Video Pane */}
          <div
            className={cn(
              "relative w-full overflow-hidden transition-all duration-300",
              clip.splitScreenEnabled && aspectRatio === "9:16" ? "h-1/2" : "h-full"
            )}
          >
            <video
              ref={videoRef}
              src={clip.videoUrl || "/media/demo-podcast.mp4"}
              loop
              muted={muted}
              playsInline
              className={cn(
                "w-full h-full object-cover transition-transform duration-700",
                clip.autoZoomTransitions && playing && Math.floor(currentTime / 4) % 2 === 1
                  ? "scale-110"
                  : "scale-100"
              )}
            />

            {/* Optional B-Roll Overlay Badge */}
            {clip.bRollOverlay && Math.floor(currentTime / 5) % 2 === 1 && (
              <div className="absolute inset-0 bg-gradient-to-tr from-violet-900/45 via-transparent to-cyan-500/35 pointer-events-none transition-opacity duration-500">
                <span className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-black/65 text-[9px] font-bold uppercase tracking-wider text-cyan-300 border border-cyan-400/30">
                  AI B-Roll Cutaway
                </span>
              </div>
            )}

            {/* Brand Kit Watermark */}
            {clip.brandKitEnabled && brandKit && (
              <div
                className={cn("absolute z-20 pointer-events-none", watermarkPosClass)}
                style={{ opacity: brandKit.watermarkOpacity ?? 0.85 }}
              >
                {brandKit.logoUrl ? (
                  <img
                    src={brandKit.logoUrl}
                    alt="Brand logo"
                    className="h-6 w-auto rounded object-contain drop-shadow"
                  />
                ) : (
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow backdrop-blur-sm"
                    style={{ backgroundColor: `${primaryColor}cc` }}
                  >
                    {brandKit.watermarkText || "@ssemble"}
                  </span>
                )}
              </div>
            )}

            {/* Hook Title Top Banner */}
            {clip.showHookBanner && clip.hookTitle && (
              <div
                className={cn(
                  "absolute inset-x-3 z-20 pointer-events-none transition-all",
                  clip.hookPosition === "center" ? "top-1/2 -translate-y-1/2" : "top-9"
                )}
              >
                <div
                  className="rounded-xl bg-black/78 backdrop-blur-md border px-3 py-2 text-center shadow-xl"
                  style={{ borderColor: `${primaryColor}88` }}
                >
                  <p className="text-[11px] font-extrabold text-white leading-snug tracking-tight">
                    {clip.hookTitle}
                  </p>
                </div>
              </div>
            )}

            {/* AI Face Tracking Active Speaker Frame */}
            {clip.aiFaceTracking && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className={cn(
                    "w-28 h-28 rounded-2xl border border-dashed border-cyan-400/70 transition-transform duration-500 relative",
                    playing ? "translate-x-1 -translate-y-1" : "translate-x-0"
                  )}
                >
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-400/90 text-slate-950 text-[8px] font-black uppercase tracking-wider whitespace-nowrap">
                    <ScanFace className="w-2.5 h-2.5" /> Speaker Lock
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Split-Screen Gameplay Pane */}
          {clip.splitScreenEnabled && aspectRatio === "9:16" && (
            <div className="h-1/2 w-full relative border-t-2 border-violet-500/70 overflow-hidden bg-slate-900">
              <video
                ref={gameplayRef}
                src={selectedGameplay.videoUrl}
                loop
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/70 text-[9px] font-bold text-violet-300">
                <Gamepad2 className="w-2.5 h-2.5" /> {selectedGameplay.name}
              </span>
            </div>
          )}

          {/* Real-Time Word-by-Word Animated Captions */}
          {clip.captionTemplate !== "OFF" && visibleChunk.length > 0 && (
            <div
              className={cn(
                "absolute inset-x-3 z-30 text-center pointer-events-none",
                clip.splitScreenEnabled && aspectRatio === "9:16" ? "top-[44%]" : "bottom-14"
              )}
            >
              <div className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 px-2">
                {visibleChunk.map((wordObj, idx) => {
                  const globalIdx = chunkStart + idx;
                  const isCurrent = clip.wordByWordHighlight && globalIdx === activeWordIndex;

                  if (clip.captionTemplate === "BOLD") {
                    return (
                      <span
                        key={wordObj.id}
                        className={cn(
                          "text-lg sm:text-xl font-black uppercase tracking-tight transition-transform duration-100 drop-shadow-[0_3px_0_rgba(0,0,0,0.95)]",
                          isCurrent ? "scale-110" : "text-white"
                        )}
                        style={{ color: isCurrent ? captionAccent : "#FFFFFF" }}
                      >
                        {wordObj.word}
                      </span>
                    );
                  }

                  if (clip.captionTemplate === "BOX") {
                    return (
                      <span
                        key={wordObj.id}
                        className={cn(
                          "text-sm sm:text-base font-extrabold px-1.5 py-0.5 rounded-md transition-all duration-100",
                          isCurrent ? "text-white scale-105 shadow-lg" : "text-white bg-black/50"
                        )}
                        style={{
                          backgroundColor: isCurrent ? primaryColor : undefined,
                        }}
                      >
                        {wordObj.word}
                      </span>
                    );
                  }

                  if (clip.captionTemplate === "NEON") {
                    return (
                      <span
                        key={wordObj.id}
                        className={cn(
                          "text-base sm:text-lg font-extrabold tracking-wide transition-all duration-100",
                          isCurrent
                            ? "text-cyan-300 scale-110 drop-shadow-[0_0_12px_rgba(34,211,238,0.95)]"
                            : "text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                        )}
                      >
                        {wordObj.word}
                      </span>
                    );
                  }

                  // CLEAN
                  return (
                    <span
                      key={wordObj.id}
                      className={cn(
                        "text-xs sm:text-sm font-semibold px-1.5 py-0.5 rounded transition-all",
                        isCurrent
                          ? "bg-white text-slate-950 font-bold"
                          : "bg-black/55 text-white backdrop-blur-sm"
                      )}
                    >
                      {wordObj.word}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* CTA Pill */}
          {clip.showHookBanner && clip.hookCta && (
            <div className="absolute bottom-3 inset-x-0 flex justify-center z-20 pointer-events-none">
              <span
                className="px-3 py-1 rounded-full text-[10px] font-bold text-white shadow-lg"
                style={{ backgroundColor: primaryColor }}
              >
                {clip.hookCta}
              </span>
            </div>
          )}

          {/* Center Tap Play Overlay when paused */}
          {!playing && (
            <button
              onClick={togglePlay}
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 hover:bg-black/10 transition-colors group"
              aria-label="Play preview"
            >
              <div className="w-14 h-14 rounded-full bg-violet-600/90 text-white flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Simple No-Timeline Playback & Trim Controls */}
      <div className="w-full max-w-lg mt-4 rounded-2xl border border-border bg-card/90 p-3.5 space-y-3">
        {/* Playhead Scrubber + Start/End Trim Handles */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span className="text-foreground font-semibold">{formatTimecode(currentTime)}</span>
            <span className="inline-flex items-center gap-1 text-violet-400 font-sans font-semibold">
              <Scissors className="w-3 h-3" />
              Trim: {formatTimecode(trimStartOffset)} – {formatTimecode(trimEndOffset)}
            </span>
            <span>{formatTimecode(clipDuration)}</span>
          </div>

          {/* Visual Trim Bar */}
          <div className="relative h-7 rounded-lg bg-secondary/80 overflow-hidden flex items-center px-1">
            {/* Selected Range Fill */}
            <div
              className="absolute top-0 bottom-0 bg-violet-500/20 border-x-2 border-violet-500 pointer-events-none"
              style={{
                left: `${(trimStartOffset / clipDuration) * 100}%`,
                right: `${100 - (trimEndOffset / clipDuration) * 100}%`,
              }}
            />
            {/* Playhead Indicator */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee] pointer-events-none z-10"
              style={{ left: `${Math.min(100, (currentTime / clipDuration) * 100)}%` }}
            />
            <input
              type="range"
              min={0}
              max={clipDuration}
              step={0.1}
              value={currentTime}
              onChange={(e) => seekTo(parseFloat(e.target.value))}
              className="w-full opacity-0 cursor-pointer h-full z-20"
              aria-label="Seek clip playhead"
            />
          </div>

          {/* Dedicated Simple Trim Sliders */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="shrink-0 font-semibold">In</span>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, trimEndOffset - 3)}
                step={0.5}
                value={trimStartOffset}
                onChange={(e) => {
                  const nextIn = parseFloat(e.target.value);
                  setTrimStartOffset(nextIn);
                  if (currentTime < nextIn) onTimeChange(nextIn);
                }}
                onMouseUp={() =>
                  onTrimChange(
                    Number((clip.startSeconds + trimStartOffset).toFixed(1)),
                    Number((clip.startSeconds + trimEndOffset).toFixed(1))
                  )
                }
                className="w-full accent-violet-500 h-1.5"
              />
            </label>
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="shrink-0 font-semibold">Out</span>
              <input
                type="range"
                min={Math.min(clipDuration, trimStartOffset + 3)}
                max={clipDuration}
                step={0.5}
                value={trimEndOffset}
                onChange={(e) => {
                  const nextOut = parseFloat(e.target.value);
                  setTrimEndOffset(nextOut);
                  if (currentTime > nextOut) onTimeChange(nextOut);
                }}
                onMouseUp={() =>
                  onTrimChange(
                    Number((clip.startSeconds + trimStartOffset).toFixed(1)),
                    Number((clip.startSeconds + trimEndOffset).toFixed(1))
                  )
                }
                className="w-full accent-violet-500 h-1.5"
              />
            </label>
          </div>
        </div>

        {/* Bottom Controls + Auto-Ducking Audio Meter */}
        <div className="flex items-center justify-between pt-1 border-t border-border/60">
          <div className="flex items-center gap-1.5">
            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-xl bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition-colors"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>
            <button
              onClick={() => seekTo(trimStartOffset)}
              className="w-8 h-8 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center"
              title="Restart clip"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setMuted((m) => !m)}
              className="w-8 h-8 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center"
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Live Music & Auto-Ducking Indicator */}
          <div className="flex items-center gap-2 text-[11px]">
            {selectedMusic.id !== "none" ? (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-secondary/70 border border-border">
                <Music2 className="w-3.5 h-3.5 text-violet-400" />
                <span className="font-medium text-foreground max-w-[110px] truncate">
                  {selectedMusic.name}
                </span>
                {clip.autoDucking && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase",
                      isSpeakingNow && playing
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-violet-500/20 text-violet-300"
                    )}
                  >
                    Ducking {effectiveMusicLevel}%
                  </span>
                )}
              </div>
            ) : (
              <span className="text-muted-foreground inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-violet-400" /> Speech Only
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
