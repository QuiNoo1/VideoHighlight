"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Gamepad2,
  Mic,
  Music2,
  Pause,
  Play,
  RotateCcw,
  ScanFace,
  Scissors,
  Sparkles,
  Volume2,
  VolumeX,
  Youtube,
} from "lucide-react";
import { DUBBING_VOICE_PRESETS, GAMEPLAY_LIBRARY, LANGUAGES, MUSIC_LIBRARY } from "@/lib/constants";
import { cn, extractYouTubeVideoId, formatTimecode } from "@/lib/utils";
import type { AspectRatio, BrandKitRecord, ClipRecord, TranscriptWord } from "@/types";

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (opts: { videoId: string; startSeconds?: number; endSeconds?: number }) => void;
  cueVideoById: (opts: { videoId: string; startSeconds?: number; endSeconds?: number }) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          videoId: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

export function ClipPreviewPlayer({
  clip,
  aspectRatio,
  sourceUrl,
  brandKit,
  currentTime,
  onTimeChange,
  onTrimChange,
}: {
  clip: ClipRecord;
  aspectRatio: AspectRatio;
  sourceUrl?: string | null;
  brandKit?: BrandKitRecord | null;
  currentTime: number;
  onTimeChange: (t: number) => void;
  onTrimChange: (startSeconds: number, endSeconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const gameplayRef = useRef<HTMLVideoElement>(null);
  const dubAudioRef = useRef<HTMLAudioElement>(null);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const lastSpokenSegRef = useRef<number>(-1);
  const dubPlayingRef = useRef<boolean>(false);
  const pendingDubIdxRef = useRef<number | null>(null);
  const baseStartRef = useRef<number>(clip.startSeconds);

  const youtubeId = useMemo(() => extractYouTubeVideoId(sourceUrl), [sourceUrl]);
  const [ytReady, setYtReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fitMode, setFitMode] = useState<"fill" | "fit">("fill");
  const [frameZoom, setFrameZoom] = useState(1);
  const [framePanX, setFramePanX] = useState(0); // -30..30%

  const clipDuration = Math.max(5, Number((clip.endSeconds - clip.startSeconds).toFixed(1)));
  const [trimStartOffset, setTrimStartOffset] = useState(0);
  const [trimEndOffset, setTrimEndOffset] = useState(clipDuration);

  // Initialize YouTube IFrame Player whenever youtubeId is present
  useEffect(() => {
    if (!youtubeId || !ytContainerRef.current) return;
    let cancelled = false;

    setYtReady(false);
    loadYouTubeIframeApi().then(() => {
      if (cancelled || !ytContainerRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }

      ytContainerRef.current.innerHTML = "";
      const mountEl = document.createElement("div");
      mountEl.className = "w-full h-full";
      ytContainerRef.current.appendChild(mountEl);

      ytPlayerRef.current = new window.YT.Player(mountEl, {
        videoId: youtubeId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          start: Math.max(0, Math.floor(clip.startSeconds)),
          origin: typeof window !== "undefined" ? window.location.origin : "",
        },
        events: {
          onReady: (event) => {
            if (cancelled) return;
            setYtReady(true);
            event.target.setVolume(100);
            event.target.seekTo(Math.max(0, clip.startSeconds), true);
            event.target.pauseVideo();
          },
          onStateChange: (event) => {
            if (cancelled) return;
            if (event.data === 0) {
              // Ended -> loop to clip start
              event.target.seekTo(clip.startSeconds + trimStartOffset, true);
              event.target.playVideo();
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  // Reset trim & seek when switching clips
  useEffect(() => {
    setTrimStartOffset(0);
    setTrimEndOffset(clipDuration);
    setPlaying(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    if (ytPlayerRef.current && ytReady) {
      try {
        ytPlayerRef.current.pauseVideo();
        const safeStart = clip.startSeconds;
        const dur = ytPlayerRef.current.getDuration?.() || 0;
        const targetSec = dur > 10 ? safeStart % Math.max(10, dur - 10) : safeStart;
        ytPlayerRef.current.seekTo(targetSec, true);
      } catch {
        // ignore
      }
    }
  }, [clip.id, clip.startSeconds, clipDuration, ytReady]);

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

  // Active dubbing words (translated to dubbingLanguage if selected)
  const dubbingWords: TranscriptWord[] = useMemo(() => {
    const lang = clip.dubbingLanguage || clip.captionLanguage || "vi";
    if (lang !== "en" && clip.translatedWords && clip.translatedWords[lang]?.length) {
      return clip.translatedWords[lang];
    }
    return activeWords;
  }, [clip.dubbingLanguage, clip.captionLanguage, clip.translatedWords, activeWords]);

  // Prefer server-synthesized MP3 dubbing segments (real audio/mpeg per sentence!)
  const dubbingSegments = useMemo(() => {
    if (clip.dubbingSegments && clip.dubbingSegments.length > 0) {
      return clip.dubbingSegments;
    }
    const segs: Array<{
      index: number;
      start: number;
      end: number;
      text: string;
      audioDataUrl: string | null;
    }> = [];
    let buf: TranscriptWord[] = [];
    for (let i = 0; i < dubbingWords.length; i++) {
      const w = dubbingWords[i];
      buf.push(w);
      const next = dubbingWords[i + 1];
      const hasPause = next && next.start - w.end > 0.38;
      const endsPunct = /[.!?。！？]$/.test(w.word);
      if (buf.length >= 12 || endsPunct || hasPause || !next) {
        segs.push({
          index: segs.length,
          start: buf[0].start,
          end: buf[buf.length - 1].end,
          text: buf.map((x) => x.word).join(" "),
          audioDataUrl: null,
        });
        buf = [];
      }
    }
    return segs;
  }, [clip.dubbingSegments, dubbingWords]);

  // Helper to resolve actual YouTube start timestamp safely
  const getSafeYtBaseStart = () => {
    if (ytPlayerRef.current && ytReady) {
      try {
        const dur = ytPlayerRef.current.getDuration?.() || 0;
        if (dur > 10 && clip.startSeconds >= dur - 6) {
          return clip.startSeconds % Math.max(10, dur - 10);
        }
      } catch {
        // ignore
      }
    }
    return Math.max(0, clip.startSeconds);
  };

  // Playback timer tightly synced to REAL YouTube Player currentTime (exact caption sync!)
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const delta = (now - lastTs) / 1000;
      lastTs = now;

      // Read exact clock directly from YouTube player when actively playing
      if (youtubeId && ytPlayerRef.current && ytReady) {
        try {
          const state = ytPlayerRef.current.getPlayerState?.();
          if (state === 1) {
            const baseStart = getSafeYtBaseStart();
            baseStartRef.current = baseStart;
            const ytRel = ytPlayerRef.current.getCurrentTime() - baseStart;
            if (ytRel >= trimEndOffset) {
              lastSpokenSegRef.current = -1;
              if (typeof window !== "undefined" && window.speechSynthesis) {
                window.speechSynthesis.cancel();
              }
              ytPlayerRef.current.seekTo(baseStart + trimStartOffset, true);
              onTimeChange(trimStartOffset);
            } else if (ytRel >= -0.3) {
              onTimeChange(Math.max(0, Number(ytRel.toFixed(2))));
            }
          }
        } catch {
          // ignore
        }
      } else {
        const next = currentTime + delta;
        if (next >= trimEndOffset) {
          lastSpokenSegRef.current = -1;
          if (typeof window !== "undefined" && window.speechSynthesis) {
            window.speechSynthesis.cancel();
          }
          onTimeChange(trimStartOffset);
        } else {
          onTimeChange(next);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, currentTime, trimStartOffset, trimEndOffset, onTimeChange, youtubeId, ytReady, clip.startSeconds]);

  // Sync mute & original voice ducking volume when AI Dubbing is active
  useEffect(() => {
    const origVol = clip.dubbingEnabled
      ? Math.max(0, Math.min(1, clip.dubbingOriginalVolume ?? 0.12))
      : 1;

    if (ytPlayerRef.current && ytReady) {
      try {
        if (muted || (clip.dubbingEnabled && origVol === 0)) {
          ytPlayerRef.current.mute();
        } else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(Math.round(origVol * 100));
        }
      } catch {
        // ignore
      }
    }
    if (videoRef.current) {
      videoRef.current.muted = muted || (Boolean(clip.dubbingEnabled) && origVol === 0);
      videoRef.current.volume = origVol;
    }
  }, [muted, ytReady, clip.dubbingEnabled, clip.dubbingOriginalVolume]);

  const stopAllDubbing = () => {
    lastSpokenSegRef.current = -1;
    dubPlayingRef.current = false;
    pendingDubIdxRef.current = null;
    if (dubAudioRef.current) {
      dubAudioRef.current.pause();
      dubAudioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  // Stop dubbing cleanly on pause / disable / clip change / mute / unmount
  useEffect(() => {
    if (!playing || !clip.dubbingEnabled || muted) {
      stopAllDubbing();
    }
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [playing, clip.dubbingEnabled, clip.id, muted]);

  const playDubbingSegment = (segIndex: number) => {
    const seg = dubbingSegments[segIndex];
    if (!seg || !playing || !clip.dubbingEnabled || muted) return;

    lastSpokenSegRef.current = seg.index;

    // Mode A: Real HTML5 MP3 audio playback (crystal clear, works on every OS/browser!)
    if (seg.audioDataUrl && dubAudioRef.current) {
      const audio = dubAudioRef.current;
      dubPlayingRef.current = true;
      audio.src = seg.audioDataUrl;
      audio.playbackRate = Math.min(1.5, Math.max(0.75, clip.dubbingSpeed ?? 1.05));
      audio.volume = 1.0;
      audio.onended = () => {
        dubPlayingRef.current = false;
        const queued = pendingDubIdxRef.current;
        pendingDubIdxRef.current = null;
        if (queued !== null && queued > seg.index) {
          playDubbingSegment(queued);
        }
      };
      audio.onerror = () => {
        dubPlayingRef.current = false;
      };
      audio.play().catch(() => {
        dubPlayingRef.current = false;
      });
      return;
    }

    // Mode B: Fallback browser SpeechSynthesis (never interrupts an active utterance abruptly)
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const utter = new SpeechSynthesisUtterance(seg.text);
    const langMeta =
      LANGUAGES.find((l) => l.code === (clip.dubbingLanguage || "vi")) || LANGUAGES[0];
    utter.lang = langMeta.bcp47;
    const preset = DUBBING_VOICE_PRESETS.find((v) => v.id === clip.dubbingVoice);
    utter.rate = clip.dubbingSpeed ?? 1.05;
    utter.pitch = clip.dubbingPitch ?? preset?.pitch ?? 1.0;

    const voices = synth.getVoices();
    const matchedVoice =
      voices.find((v) => v.name === clip.dubbingVoice) ||
      voices.find(
        (v) =>
          v.lang.toLowerCase().startsWith(langMeta.code.toLowerCase()) &&
          /natural|neural|google|online/i.test(v.name)
      ) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langMeta.code.toLowerCase()));
    if (matchedVoice) utter.voice = matchedVoice;

    dubPlayingRef.current = true;
    utter.onend = () => {
      dubPlayingRef.current = false;
      const queued = pendingDubIdxRef.current;
      pendingDubIdxRef.current = null;
      if (queued !== null && queued > seg.index) {
        playDubbingSegment(queued);
      }
    };
    utter.onerror = () => {
      dubPlayingRef.current = false;
    };
    synth.speak(utter);
  };

  // Real-time sentence-synced AI Dubbing trigger (smooth queuing, never cuts off mid-word)
  useEffect(() => {
    if (!playing || !clip.dubbingEnabled || muted || dubbingSegments.length === 0) return;

    const seg = dubbingSegments.find(
      (s) => currentTime >= s.start - 0.1 && currentTime <= s.end + 0.4
    );
    if (!seg || seg.index === lastSpokenSegRef.current) return;

    if (dubPlayingRef.current) {
      // Queue next sentence seamlessly so current sentence finishes cleanly
      pendingDubIdxRef.current = seg.index;
      return;
    }

    playDubbingSegment(seg.index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    playing,
    muted,
    currentTime,
    clip.dubbingEnabled,
    clip.dubbingLanguage,
    clip.dubbingVoice,
    clip.dubbingSpeed,
    clip.dubbingPitch,
    dubbingSegments,
  ]);

  // Sync play/pause to HTML5 videos (local uploads + gameplay split-screen)
  useEffect(() => {
    const v = videoRef.current;
    const g = gameplayRef.current;
    if (playing) {
      if (!youtubeId && v) {
        v.muted = muted;
        v.play().catch(() => {});
      }
      g?.play().catch(() => {});
    } else {
      v?.pause();
      g?.pause();
    }
  }, [playing, muted, youtubeId, clip.splitScreenEnabled, clip.splitScreenGameplay]);

  // Subtle Web Audio background music synth (only for non-YouTube fallback clips when music is selected & unmuted)
  const selectedMusic =
    MUSIC_LIBRARY.find((m) => m.id === clip.bgMusicTrack) || MUSIC_LIBRARY[0];
  const isSpeakingNow = activeWords.some(
    (w) => currentTime >= w.start && currentTime <= w.end + 0.08
  );

  useEffect(() => {
    const shouldPlaySynth =
      !youtubeId && playing && !muted && selectedMusic.id !== "none" && selectedMusic.freq > 0;

    if (!shouldPlaySynth) {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
          oscRef.current.disconnect();
        } catch {
          // ignore
        }
        oscRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(selectedMusic.freq / 2, ctx.currentTime);
      gain.gain.setValueAtTime(Math.max(0.01, clip.bgMusicVolume * 0.06), ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      gainNodeRef.current = gain;
    } catch {
      // AudioContext not permitted yet
    }

    return () => {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
          oscRef.current.disconnect();
        } catch {
          // ignore
        }
        oscRef.current = null;
      }
    };
  }, [youtubeId, playing, muted, selectedMusic.id, selectedMusic.freq, clip.bgMusicVolume]);

  // Live Auto-Ducking volume modulation on background synth
  useEffect(() => {
    if (!gainNodeRef.current || !audioCtxRef.current) return;
    const base = Math.max(0.005, clip.bgMusicVolume * 0.07);
    const target = clip.autoDucking && isSpeakingNow ? base * 0.35 : base;
    gainNodeRef.current.gain.setTargetAtTime(target, audioCtxRef.current.currentTime, 0.08);
  }, [isSpeakingNow, clip.autoDucking, clip.bgMusicVolume]);

  const togglePlay = () => {
    const willPlay = !playing;
    if (willPlay && currentTime >= trimEndOffset - 0.1) {
      onTimeChange(trimStartOffset);
    }

    if (youtubeId && ytPlayerRef.current && ytReady) {
      try {
        if (willPlay) {
          const baseStart = getSafeYtBaseStart();
          const origVol = clip.dubbingEnabled
            ? Math.max(0, Math.min(1, clip.dubbingOriginalVolume ?? 0.12))
            : 1;
          if (muted || (clip.dubbingEnabled && origVol === 0)) {
            ytPlayerRef.current.mute();
          } else {
            ytPlayerRef.current.unMute();
            ytPlayerRef.current.setVolume(Math.round(origVol * 100));
          }
          lastSpokenSegRef.current = -1;
          ytPlayerRef.current.seekTo(baseStart + currentTime, true);
          ytPlayerRef.current.playVideo();
        } else {
          ytPlayerRef.current.pauseVideo();
        }
      } catch {
        // ignore
      }
    }

    setPlaying(willPlay);
  };

  const seekTo = (sec: number) => {
    const clamped = Math.max(trimStartOffset, Math.min(trimEndOffset, sec));
    lastSpokenSegRef.current = -1;
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    onTimeChange(clamped);
    if (youtubeId && ytPlayerRef.current && ytReady) {
      try {
        const baseStart = getSafeYtBaseStart();
        ytPlayerRef.current.seekTo(baseStart + clamped, true);
      } catch {
        // ignore
      }
    } else if (videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = clamped % Math.max(1, videoRef.current.duration);
    }
  };

  // Active caption chunk (4 words at a time)
  const activeWordIndex = useMemo(() => {
    const idx = activeWords.findIndex((w) => currentTime >= w.start && currentTime <= w.end + 0.15);
    if (idx !== -1) return idx;
    for (let i = activeWords.length - 1; i >= 0; i--) {
      if (currentTime >= activeWords[i].start) return i;
    }
    return 0;
  }, [activeWords, currentTime]);

  const chunkStart = Math.floor(activeWordIndex / 4) * 4;
  const visibleChunk = activeWords.slice(chunkStart, chunkStart + 4);

  const selectedGameplay =
    GAMEPLAY_LIBRARY.find((g) => g.id === clip.splitScreenGameplay) || GAMEPLAY_LIBRARY[0];

  const aspectClass =
    aspectRatio === "9:16"
      ? "aspect-[9/16] h-full max-h-[540px] w-auto"
      : aspectRatio === "1:1"
        ? "aspect-square h-full max-h-[420px] w-auto"
        : "aspect-video w-full max-w-[560px]";

  const watermarkPosClass = {
    "top-left": "top-3 left-3",
    "top-right": "top-3 right-3",
    "bottom-left": "bottom-12 left-3",
    "bottom-right": "bottom-12 right-3",
  }[brandKit?.watermarkPosition || "top-right"];

  const captionAccent =
    clip.brandKitEnabled && brandKit?.captionAccent ? brandKit.captionAccent : "#FACC15";
  const primaryColor =
    clip.brandKitEnabled && brandKit?.primaryColor ? brandKit.primaryColor : "#3782F7";
  const effectiveMusicLevel =
    selectedMusic.id === "none"
      ? 0
      : clip.autoDucking && isSpeakingNow
        ? Math.round(clip.bgMusicVolume * 35)
        : Math.round(clip.bgMusicVolume * 100);

  const autoZoomBoost =
    clip.autoZoomTransitions && playing && Math.floor(currentTime / 4) % 2 === 1 ? 1.05 : 1;
  const computedScale = Number((frameZoom * autoZoomBoost).toFixed(3));

  return (
    <div className="flex flex-col items-center justify-between h-full w-full py-2.5 px-4 select-none overflow-hidden">
      {/* Live Canvas Container */}
      <div className="flex-1 flex items-center justify-center w-full min-h-0">
        <div
          className={cn(
            "relative rounded-[1.75rem] border-[4px] border-slate-800/90 bg-slate-950 overflow-hidden shadow-2xl shadow-blue-950/20 flex flex-col transition-all duration-300",
            aspectClass
          )}
          style={{
            fontFamily:
              clip.brandKitEnabled && brandKit?.fontFamily ? brandKit.fontFamily : undefined,
          }}
        >
          {/* Main Speaker Video Pane */}
          <div
            className={cn(
              "relative w-full overflow-hidden isolate [clip-path:inset(0)] transition-all duration-300 bg-black flex items-center justify-center",
              clip.splitScreenEnabled && aspectRatio === "9:16" ? "h-1/2" : "h-full"
            )}
          >
            {/* Soft blurred ambient backdrop when in Fit (full-frame) mode */}
            {fitMode === "fit" && youtubeId && (
              <img
                src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-45 pointer-events-none"
              />
            )}

            {youtubeId ? (
              <div className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center">
                {/* Exact mathematical 16:9 wrapper so YouTube never leaves top/bottom letterbox bars in Fill mode */}
                <div
                  className={cn(
                    "relative shrink-0 transition-transform duration-500 ease-out",
                    fitMode === "fill"
                      ? aspectRatio === "16:9"
                        ? "w-full h-full"
                        : "h-full aspect-video min-w-full"
                      : "w-full aspect-video max-h-full"
                  )}
                  style={{
                    transform: `translateX(${framePanX}%) scale(${computedScale})`,
                  }}
                >
                  <div ref={ytContainerRef} className="w-full h-full" />
                </div>
                {!ytReady && (
                  <img
                    src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                    alt="YouTube video preview"
                    className={cn(
                      "absolute inset-0 w-full h-full",
                      fitMode === "fill" ? "object-cover" : "object-contain"
                    )}
                  />
                )}
              </div>
            ) : (
              <video
                ref={videoRef}
                src={clip.videoUrl || "/media/demo-podcast.mp4"}
                loop
                muted={muted}
                playsInline
                className={cn(
                  "w-full h-full transition-transform duration-500",
                  fitMode === "fill" ? "object-cover" : "object-contain"
                )}
                style={{
                  transform: `translateX(${framePanX}%) scale(${computedScale})`,
                }}
              />
            )}

            {/* Optional B-Roll Overlay Badge */}
            {clip.bRollOverlay && Math.floor(currentTime / 5) % 2 === 1 && (
              <div className="absolute inset-0 bg-gradient-to-tr from-blue-900/40 via-transparent to-cyan-500/30 pointer-events-none transition-opacity duration-500">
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
            <div className="h-1/2 w-full relative border-t-2 border-[#2e90fa]/80 overflow-hidden bg-slate-900">
              <video
                ref={gameplayRef}
                src={selectedGameplay.videoUrl}
                loop
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/70 text-[9px] font-bold text-blue-300">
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
                          isCurrent ? "text-white scale-105 shadow-lg" : "text-white bg-black/55"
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

          {/* Click Anywhere to Play/Pause */}
          <button
            onClick={togglePlay}
            className={cn(
              "absolute inset-0 z-10 flex items-center justify-center transition-colors group",
              playing ? "bg-transparent hover:bg-black/15" : "bg-black/25 hover:bg-black/15"
            )}
            aria-label={playing ? "Pause preview" : "Play preview with sound"}
          >
            {!playing && (
              <div className="w-14 h-14 rounded-full bg-[#3782F7] text-white flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </div>
            )}
          </button>
        </div>
      </div>

      {/* Quick Framing Controls (Fill / Fit / Zoom / Pan) */}
      <div className="w-full max-w-lg mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
        <div className="inline-flex items-center p-0.5 rounded-lg border border-border bg-card">
          <button
            type="button"
            onClick={() => {
              setFitMode("fill");
              setFrameZoom(1);
              setFramePanX(0);
            }}
            className={cn(
              "px-2.5 py-1 rounded-md font-semibold transition-colors",
              fitMode === "fill"
                ? "bg-[#3782F7] text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Fill 9:16
          </button>
          <button
            type="button"
            onClick={() => {
              setFitMode("fit");
              setFrameZoom(1);
              setFramePanX(0);
            }}
            className={cn(
              "px-2.5 py-1 rounded-md font-semibold transition-colors",
              fitMode === "fit"
                ? "bg-[#3782F7] text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Fit Full Frame
          </button>
        </div>

        <div className="flex items-center gap-3 text-muted-foreground">
          <label className="flex items-center gap-1.5">
            <span className="font-semibold">Zoom</span>
            <input
              type="range"
              min={0.85}
              max={1.6}
              step={0.05}
              value={frameZoom}
              onChange={(e) => setFrameZoom(parseFloat(e.target.value))}
              className="w-16 accent-[#3782F7] h-1.5"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="font-semibold">Pan</span>
            <input
              type="range"
              min={-25}
              max={25}
              step={1}
              value={framePanX}
              onChange={(e) => setFramePanX(parseInt(e.target.value, 10))}
              className="w-16 accent-[#3782F7] h-1.5"
            />
          </label>
        </div>
      </div>

      {/* Simple No-Timeline Playback & Trim Controls */}
      <div className="w-full max-w-lg mt-2 rounded-2xl border border-border bg-card p-3 space-y-2.5 shadow-sm">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span className="text-foreground font-semibold">{formatTimecode(currentTime)}</span>
            <span className="inline-flex items-center gap-1 text-[#3782F7] font-sans font-semibold">
              <Scissors className="w-3 h-3" />
              Trim: {formatTimecode(trimStartOffset)} – {formatTimecode(trimEndOffset)}
            </span>
            <span>{formatTimecode(clipDuration)}</span>
          </div>

          {/* Visual Trim Bar */}
          <div className="relative h-7 rounded-lg bg-muted overflow-hidden flex items-center px-1">
            <div
              className="absolute top-0 bottom-0 bg-[#3782F7]/20 border-x-2 border-[#3782F7] pointer-events-none"
              style={{
                left: `${(trimStartOffset / clipDuration) * 100}%`,
                right: `${100 - (trimEndOffset / clipDuration) * 100}%`,
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#2e90fa] shadow-[0_0_8px_#2e90fa] pointer-events-none z-10"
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
                className="w-full accent-[#3782F7] h-1.5"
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
                className="w-full accent-[#3782F7] h-1.5"
              />
            </label>
          </div>
        </div>

        {/* Bottom Controls + Source & Auto-Ducking Indicator */}
        <div className="flex items-center justify-between pt-1 border-t border-border/60 gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-xl bg-[#3782F7] hover:bg-[#256ef0] text-white flex items-center justify-center transition-colors"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              onClick={() => seekTo(trimStartOffset)}
              className="w-8 h-8 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center"
              title="Restart clip"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setMuted((m) => !m)}
              className={cn(
                "w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center",
                muted ? "text-rose-500" : "text-[#3782F7]"
              )}
              title={muted ? "Unmute audio" : "Mute audio"}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            {youtubeId && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/10 text-red-600 dark:text-red-400 text-[10px] font-bold">
                <Youtube className="w-3 h-3" />
                Live YT
              </span>
            )}
            {clip.dubbingEnabled && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#3782F7]/15 text-[#3782F7] text-[10px] font-bold uppercase">
                <Mic className="w-3 h-3" />
                Dub {(clip.dubbingLanguage || "vi").toUpperCase()}
              </span>
            )}
          </div>
          <audio ref={dubAudioRef} preload="auto" className="hidden" />

          <div className="flex items-center gap-2 text-[11px]">
            {selectedMusic.id !== "none" ? (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-muted border border-border">
                <Music2 className="w-3.5 h-3.5 text-[#3782F7]" />
                <span className="font-medium text-foreground max-w-[105px] truncate">
                  {selectedMusic.name}
                </span>
                {clip.autoDucking && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase",
                      isSpeakingNow && playing
                        ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                        : "bg-blue-500/15 text-[#3782F7]"
                    )}
                  >
                    Duck {effectiveMusicLevel}%
                  </span>
                )}
              </div>
            ) : (
              <span className="text-muted-foreground inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#3782F7]" /> Original Audio
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
