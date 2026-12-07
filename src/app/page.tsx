"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Gamepad2,
  Globe,
  Languages,
  Link2,
  Loader2,
  Moon,
  Music2,
  Play,
  ScanFace,
  Sparkles,
  Subtitles,
  Sun,
  UploadCloud,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/app-shell";
import { useTheme, useToast } from "@/components/providers";
import { Badge, Button } from "@/components/ui/primitives";
import { PRICING_PLANS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const HERO_DEMO_WORDS = [
  "NO",
  "TIMELINE.",
  "AI",
  "CLIPS,",
  "CAPTIONS",
  "&",
  "REFRAMES",
  "IN",
  "SECONDS.",
];

const COMPARISON_ROWS = [
  {
    task: "Finding viral moments in 60-min video",
    traditional: "90+ mins manual timeline scrubbing",
    ai: "12 seconds with AI Virality Score (0–100)",
  },
  {
    task: "9:16 vertical crop & speaker centering",
    traditional: "Manual keyframes on every camera cut",
    ai: "Automatic MediaPipe AI Face Tracking",
  },
  {
    task: "Word-by-word animated subtitles",
    traditional: "45 mins syncing & styling typography",
    ai: "Instant Whisper sync + 50+ languages",
  },
  {
    task: "Scroll-stopping hook title & CTA",
    traditional: "Blank-page writer's block & manual overlays",
    ai: "GPT-4o viral hook + CTA banner generator",
  },
  {
    task: "Background music & voice leveling",
    traditional: "Manual audio keyframes & ducking curves",
    ai: "1-click royalty-free music + Auto-Ducking",
  },
  {
    task: "Posting to TikTok, Shorts, Reels & X",
    traditional: "Re-uploading & writing captions 4 times",
    ai: "Built-in Social Calendar with AI hashtags",
  },
];

const FEATURES = [
  {
    icon: Flame,
    title: "Auto Curation & Viral Score",
    desc: "AI ranks every highlight from 0–100 with a clear retention rationale so you publish winners first.",
    accent: "text-orange-400 bg-orange-500/15 border-orange-500/25",
  },
  {
    icon: ScanFace,
    title: "AI Face Tracking (9:16)",
    desc: "Active speaker detection keeps every presenter smoothly framed in vertical, square, or wide formats.",
    accent: "text-cyan-400 bg-cyan-500/15 border-cyan-500/25",
  },
  {
    icon: Subtitles,
    title: "Word-by-Word Auto Captions",
    desc: "Frame-accurate animated templates (Bold, Box, Neon, Clean) across 50+ languages with inline typo fix.",
    accent: "text-violet-400 bg-violet-500/15 border-violet-500/25",
  },
  {
    icon: Languages,
    title: "1-Click Caption Translation",
    desc: "Expand your reach globally by translating synced captions into Spanish, Japanese, French, Korean & more.",
    accent: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25",
  },
  {
    icon: Wand2,
    title: "Hook Title & CTA Generator",
    desc: "Stop the scroll in the first 2 seconds with AI-crafted top hook banners and conversion-ready CTAs.",
    accent: "text-fuchsia-400 bg-fuchsia-500/15 border-fuchsia-500/25",
  },
  {
    icon: Gamepad2,
    title: "Split-Screen Gameplay Mode",
    desc: "Pair podcasts or commentary with high-retention satisfying & parkour visuals in a single toggle.",
    accent: "text-amber-400 bg-amber-500/15 border-amber-500/25",
  },
  {
    icon: Music2,
    title: "Royalty-Free Music + Auto-Ducking",
    desc: "Curated creator soundtracks that automatically duck beneath speech so voices stay crystal clear.",
    accent: "text-pink-400 bg-pink-500/15 border-pink-500/25",
  },
  {
    icon: Calendar,
    title: "Multi-Platform Social Calendar",
    desc: "Auto-generate tailored copy & hashtags and schedule directly to TikTok, YouTube Shorts, Reels & X.",
    accent: "text-sky-400 bg-sky-500/15 border-sky-500/25",
  },
];

const FAQS = [
  {
    q: "How do video credits work?",
    a: "1 credit equals 1 long-form video ingestion up to 20 minutes on Pro (up to 60 mins on Expert and 3 hours on Business). Each video automatically produces 4–15 short viral clips with unlimited re-edits and caption styling.",
  },
  {
    q: "Do I need any timeline video editing experience?",
    a: "Zero. Ssemble AI is built around a no-timeline workflow: click any word in the transcript to fix typos, toggle face tracking or split-screen gameplay, pick a caption preset, and export HD MP4 in seconds.",
  },
  {
    q: "Which video links and file formats are supported?",
    a: "Paste YouTube URLs, Twitch VOD links, or drag-and-drop MP4, MOV, and MKV files directly from your computer. We support 9:16 vertical, 1:1 square, and 16:9 widescreen outputs.",
  },
  {
    q: "Can I apply my Brand Kit across all clips at once?",
    a: "Yes! Save your watermark logo, brand fonts, and accent colors in Settings, then use Batch Edit mode in the Clip Editor to apply one cohesive look across every generated clip in a single click.",
  },
  {
    q: "Can I test the full platform before configuring API keys?",
    a: "Yes. Every workflow—upload, async processing queue, clip editor, AI hook regeneration, translation, export, and social calendar—runs end-to-end immediately, and seamlessly upgrades to live OpenAI, FFmpeg, PostgreSQL, and Stripe when environment keys are added.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [heroUrl, setHeroUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [yearly, setYearly] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [previewSplit, setPreviewSplit] = useState(false);
  const [previewFaceLock, setPreviewFaceLock] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveWordIdx((i) => (i + 1) % HERO_DEMO_WORDS.length);
    }, 520);
    return () => clearInterval(timer);
  }, []);

  const handleHeroUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heroUrl.trim()) {
      router.push("/dashboard");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: heroUrl.trim(),
          aspectRatio: "9:16",
          presetStyle: "BOLD",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start clipping");
      toast({
        title: "Video queued for AI clipping!",
        description: "Redirecting to your dashboard for live progress...",
        variant: "success",
      });
      router.push("/dashboard");
    } catch (err) {
      toast({
        title: "Submission error",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHeroFileDrop = async (file: File | null) => {
    if (!file) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("aspectRatio", "9:16");
      fd.append("presetStyle", "BOLD");
      const res = await fetch("/api/projects", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      toast({
        title: `Uploaded "${file.name}"`,
        description: "AI is extracting viral moments now.",
        variant: "success",
      });
      router.push("/dashboard");
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-clip">
      {/* Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-violet-600/15 blur-[130px]" />
        <div className="absolute top-[30%] -right-40 w-[500px] h-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between">
          <BrandLogo />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#workflow" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#compare" className="hover:text-foreground transition-colors">
              AI vs Manual
            </a>
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-foreground transition-colors">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Toggle dark/light mode"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link href="/dashboard">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex">
                Dashboard
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm">
                Start Clipping Free
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-20 lg:pt-20 lg:pb-28">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <Badge className="bg-violet-500/12 border-violet-500/30 text-violet-400 px-3 py-1">
              <Sparkles className="w-3.5 h-3.5" />
              AI Short-Form Studio • TikTok, Shorts, Reels & X
            </Badge>

            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-[58px] leading-[1.06] tracking-tight">
              No Timeline. AI Does It For You —{" "}
              <span className="gradient-text">Long Video In, Viral Clips Out.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
              Drop a podcast, interview, or YouTube link. Ssemble AI detects the highest-retention
              moments, tracks the active speaker in 9:16, burns word-by-word animated captions in
              50+ languages, and schedules your entire week automatically.
            </p>

            {/* Interactive Ingest Box */}
            <div className="rounded-2xl border border-border bg-card/90 backdrop-blur-xl p-3 shadow-2xl shadow-violet-950/20 space-y-3">
              <form onSubmit={handleHeroUrlSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={heroUrl}
                    onChange={(e) => setHeroUrl(e.target.value)}
                    placeholder="Paste a YouTube or Twitch URL to generate viral clips..."
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-background border border-input text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
                <Button type="submit" size="lg" disabled={submitting} className="shrink-0">
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      Get Viral Clips
                    </>
                  )}
                </Button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*,.mp4,.mov,.mkv"
                    className="hidden"
                    onChange={(e) => handleHeroFileDrop(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-violet-400 hover:text-violet-300 font-semibold transition-colors"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Or upload MP4 / MOV / MKV
                  </button>
                  <span className="hidden sm:inline text-border">•</span>
                  <button
                    type="button"
                    onClick={() =>
                      setHeroUrl("https://www.youtube.com/watch?v=ssembleAiCreatorDemo")
                    }
                    className="hover:text-foreground transition-colors"
                  >
                    Try sample link
                  </button>
                </div>
                <Link
                  href="/project/proj_ai_podcast_42"
                  className="inline-flex items-center gap-1 font-semibold text-cyan-400 hover:text-cyan-300"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Open Live Demo Editor
                </Link>
              </div>
            </div>

            {/* Social Proof Strip */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>No credit card required</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>1080p HD exports in seconds</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>50+ caption languages</span>
              </div>
            </div>
          </motion.div>

          {/* Interactive 9:16 Live Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5 flex flex-col items-center"
          >
            <div className="relative w-full max-w-[330px]">
              {/* Floating Virality Score Pill */}
              <div className="absolute -left-6 top-10 z-20 rounded-2xl border border-emerald-500/35 bg-card/95 backdrop-blur-xl px-3.5 py-2.5 shadow-xl hidden sm:flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center font-display font-black text-sm">
                  96
                </div>
                <div>
                  <p className="text-[11px] font-bold text-foreground">Virality Score</p>
                  <p className="text-[10px] text-emerald-400">Top 1% Hook Retention</p>
                </div>
              </div>

              {/* Floating Auto-Schedule Pill */}
              <div className="absolute -right-6 bottom-24 z-20 rounded-2xl border border-violet-500/35 bg-card/95 backdrop-blur-xl px-3.5 py-2.5 shadow-xl hidden sm:block">
                <p className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-violet-400" /> Auto-Scheduled
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  TikTok • Shorts • Reels • X
                </p>
              </div>

              {/* 9:16 Phone Canvas */}
              <div className="rounded-[2rem] border-[5px] border-slate-800 bg-slate-950 aspect-[9/16] overflow-hidden shadow-2xl shadow-violet-600/20 relative flex flex-col">
                {/* Top Video Area */}
                <div
                  className={cn(
                    "relative w-full overflow-hidden transition-all duration-300",
                    previewSplit ? "h-1/2" : "h-full"
                  )}
                >
                  <video
                    src="/media/demo-podcast.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover opacity-85"
                  />
                  {/* Hook Title Banner */}
                  <div className="absolute top-5 inset-x-4 z-10">
                    <div className="rounded-xl bg-black/75 backdrop-blur-md border border-white/15 px-3 py-2 text-center shadow-lg">
                      <p className="text-[11px] font-extrabold tracking-tight text-white leading-snug">
                        STOP Editing Shorts on Timelines in 2026
                      </p>
                    </div>
                  </div>

                  {/* AI Face Tracking Box */}
                  {previewFaceLock && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-36 h-36 rounded-2xl border-2 border-dashed border-cyan-400/80 relative">
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-400 text-slate-950">
                          AI Face Lock 99%
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Optional Split-Screen Gameplay Bottom Half */}
                {previewSplit && (
                  <div className="h-1/2 w-full relative border-t-2 border-violet-500/60 overflow-hidden">
                    <video
                      src="/media/gameplay-parkour.mp4"
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-black/70 text-violet-300">
                      Split-Screen Gameplay
                    </span>
                  </div>
                )}

                {/* Live Animated Word-by-Word Caption Overlay */}
                <div className="absolute bottom-14 inset-x-4 z-20 text-center pointer-events-none">
                  <div className="inline-flex flex-wrap justify-center gap-1.5 px-2">
                    {HERO_DEMO_WORDS.slice(
                      Math.floor(activeWordIdx / 3) * 3,
                      Math.floor(activeWordIdx / 3) * 3 + 3
                    ).map((w, idx) => {
                      const absoluteIdx = Math.floor(activeWordIdx / 3) * 3 + idx;
                      const isActive = absoluteIdx === activeWordIdx;
                      return (
                        <span
                          key={`${w}-${absoluteIdx}`}
                          className={cn(
                            "text-xl font-black uppercase tracking-tight transition-all duration-150 drop-shadow-[0_3px_0_rgba(0,0,0,0.95)]",
                            isActive
                              ? "text-amber-300 scale-110"
                              : "text-white"
                          )}
                        >
                          {w}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* CTA Footer Pill */}
                <div className="absolute bottom-3 inset-x-0 flex justify-center z-20">
                  <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-violet-600/90 text-white shadow">
                    Follow for Part 2 →
                  </span>
                </div>
              </div>

              {/* Interactive Toggles under phone */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  onClick={() => setPreviewFaceLock((v) => !v)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5",
                    previewFaceLock
                      ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-400"
                      : "bg-card border-border text-muted-foreground"
                  )}
                >
                  <ScanFace className="w-3.5 h-3.5" />
                  Face Tracking
                </button>
                <button
                  onClick={() => setPreviewSplit((v) => !v)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5",
                    previewSplit
                      ? "bg-violet-500/15 border-violet-500/40 text-violet-400"
                      : "bg-card border-border text-muted-foreground"
                  )}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  Split-Screen
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-border/60">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Badge className="mb-3">3-Step Workflow</Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
            From 1-Hour Recording to a Full Week of Viral Shorts
          </h2>
          <p className="text-muted-foreground mt-3">
            Zero keyframes, zero timeline headaches. Just paste, polish in seconds, and publish everywhere.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              title: "Upload Video or Paste Link",
              desc: "Drop MP4, MOV, or MKV files or paste any YouTube or Twitch URL. Choose 9:16, 1:1, or 16:9 and pick a preset caption style.",
              icon: UploadCloud,
            },
            {
              step: "02",
              title: "AI Clips, Captions & Reframes",
              desc: "Whisper transcribes word-by-word, GPT-4o scores viral hooks (0–100), and AI Face Tracking frames every active speaker automatically.",
              icon: Sparkles,
            },
            {
              step: "03",
              title: "Export HD or Auto-Schedule",
              desc: "Batch-apply your Brand Kit, export crisp 1080p HD MP4s, or schedule across TikTok, YouTube Shorts, Reels & X with AI hashtags.",
              icon: Calendar,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-2xl border border-border bg-card p-7 hover:border-violet-500/40 transition-all group"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-2xl bg-violet-500/15 text-violet-400 border border-violet-500/25 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="font-display font-black text-3xl text-muted-foreground/25">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-foreground">{item.title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI vs. Traditional Editor Comparison Table */}
      <section id="compare" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-border/60">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge className="mb-3 bg-cyan-500/10 text-cyan-400 border-cyan-500/30">
            <Clock className="w-3.5 h-3.5" /> Save 10+ Hours Every Week
          </Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
            Ssemble AI vs. Traditional Timeline Editors
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xl">
          <div className="grid grid-cols-12 border-b border-border bg-secondary/50 px-5 py-4 text-xs font-bold uppercase tracking-wider">
            <div className="col-span-12 md:col-span-4 text-muted-foreground">Workflow Task</div>
            <div className="hidden md:block md:col-span-4 text-rose-400">
              Traditional Timeline Editor
            </div>
            <div className="hidden md:block md:col-span-4 text-emerald-400">
              Ssemble AI Automation
            </div>
          </div>
          {COMPARISON_ROWS.map((row, idx) => (
            <div
              key={row.task}
              className={cn(
                "grid grid-cols-12 gap-3 px-5 py-4 items-center text-sm",
                idx !== COMPARISON_ROWS.length - 1 && "border-b border-border/70"
              )}
            >
              <div className="col-span-12 md:col-span-4 font-semibold text-foreground">
                {row.task}
              </div>
              <div className="col-span-12 md:col-span-4 flex items-center gap-2 text-muted-foreground">
                <X className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{row.traditional}</span>
              </div>
              <div className="col-span-12 md:col-span-4 flex items-center gap-2 text-foreground font-medium">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{row.ai}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-border/60">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Badge className="mb-3">Built for Viral Speed</Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
            Everything You Need to Dominate Short-Form Feeds
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-border bg-card p-6 hover:border-violet-500/40 transition-all hover:-translate-y-0.5"
              >
                <div
                  className={cn(
                    "w-11 h-11 rounded-xl border flex items-center justify-center mb-4",
                    f.accent
                  )}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base text-foreground">{f.title}</h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-2 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-border/60">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <Badge className="mb-3">Transparent Credit Pricing</Badge>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
            Scale Your Clips Without Hiring an Agency
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            1 credit = 1 long-form video turned into 4–15 ready-to-post viral vertical clips.
          </p>

          {/* Monthly / Yearly Toggle */}
          <div className="mt-6 inline-flex items-center gap-3 p-1.5 rounded-2xl border border-border bg-card">
            <button
              onClick={() => setYearly(false)}
              className={cn(
                "px-4 py-2 rounded-xl text-sm font-semibold transition-all",
                !yearly ? "bg-violet-600 text-white shadow" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly
            </button>
            <button
              onClick={() => setYearly(true)}
              className={cn(
                "px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2",
                yearly ? "bg-violet-600 text-white shadow" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Yearly
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950">
                Save 60%
              </span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 items-stretch">
          {PRICING_PLANS.map((plan) => {
            const price = yearly ? plan.yearlyPrice : plan.monthlyPrice;
            return (
              <div
                key={plan.tier}
                className={cn(
                  "rounded-2xl border p-7 flex flex-col justify-between relative transition-all",
                  plan.popular
                    ? "border-violet-500 bg-gradient-to-b from-violet-500/12 via-card to-card shadow-2xl shadow-violet-600/15 scale-[1.01]"
                    : "border-border bg-card"
                )}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-xs font-bold shadow">
                    Most Popular
                  </span>
                )}
                <div>
                  <h3 className="font-display font-bold text-xl text-foreground">{plan.name}</h3>
                  <p className="text-xs text-muted-foreground mt-1.5 min-h-[32px]">
                    {plan.tagline}
                  </p>
                  <div className="mt-5 flex items-baseline gap-1.5">
                    <span className="font-display font-extrabold text-4xl text-foreground">
                      ${price}
                    </span>
                    <span className="text-sm text-muted-foreground">/month</span>
                    {yearly && (
                      <span className="ml-2 text-xs line-through text-muted-foreground">
                        ${plan.monthlyPrice}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-violet-400 mt-2">
                    {plan.credits} video credits / month
                  </p>

                  <ul className="mt-6 space-y-3">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/settings?tab=billing&plan=${plan.tier}&interval=${yearly ? "YEARLY" : "MONTHLY"}`}
                  className="mt-8 block"
                >
                  <Button
                    variant={plan.popular ? "primary" : "outline"}
                    size="lg"
                    className="w-full"
                  >
                    Choose {plan.name}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-20 border-t border-border/60">
        <div className="text-center mb-10">
          <Badge className="mb-3">FAQ</Badge>
          <h2 className="font-display font-extrabold text-3xl tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-border bg-card overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left gap-4"
                >
                  <span className="font-semibold text-sm sm:text-base text-foreground">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200",
                      isOpen && "rotate-180 text-violet-400"
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border/50 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col items-center md:items-start gap-2">
            <BrandLogo />
            <p className="text-xs text-muted-foreground">
              AI-powered video clipping, animated captioning & social scheduling studio.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/project/proj_ai_podcast_42" className="hover:text-foreground">
              Live Clip Editor
            </Link>
            <Link href="/calendar" className="hover:text-foreground">
              Social Calendar
            </Link>
            <Link href="/settings" className="hover:text-foreground">
              Brand Kit & Billing
            </Link>
            <span className="inline-flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" /> 50+ Languages
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
