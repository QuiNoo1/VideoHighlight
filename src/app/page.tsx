"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Film,
  Gamepad2,
  Globe,
  Link2,
  Loader2,
  Moon,
  Play,
  Rocket,
  ScanFace,
  Share2,
  Sliders,
  Sparkles,
  Star,
  Subtitles,
  Sun,
  Upload,
  Wand2,
  X,
  Youtube,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/app-shell";
import { useTheme, useToast } from "@/components/providers";
import { cn } from "@/lib/utils";

const ROTATING_SOURCES = [
  "podcasts",
  "GTA 6 streams",
  "interviews",
  "YouTube videos",
  "gaming streams",
];

const ROTATING_PLACEHOLDERS = [
  "Paste YouTube URL",
  "Paste Vimeo URL",
  "Paste Twitch URL",
  "Paste Kick URL",
];

const HERO_CAPTION_WORDS = [
  "AI",
  "FINDS",
  "EVERY",
  "VIRAL",
  "MOMENT",
  "AND",
  "ADDS",
  "CAPTIONS",
  "AUTOMATICALLY",
];

const TRUSTED_BRANDS = [
  "Google",
  "amazon",
  "SAMSUNG",
  "IBM",
  "salesforce",
  "ORACLE",
  "mastercard",
  "LinkedIn",
  "intel.",
  "B B C",
  "TikTok",
  "zoom",
];

const VIRAL_SHOWCASE_CLIPS = [
  {
    platform: "TikTok",
    handle: "@contactconfirmed",
    views: "9.3M views",
    title: "The 3-Second Hook Formula",
    date: "2 days ago",
    gradient: "from-slate-900 via-indigo-950 to-blue-900",
    score: 98,
  },
  {
    platform: "YT Shorts",
    handle: "@clipstorm",
    views: "7.7M views",
    title: "GTA 6 Stream Highlight",
    date: "4 days ago",
    gradient: "from-zinc-900 via-purple-950 to-fuchsia-900",
    score: 96,
  },
  {
    platform: "IG Reels",
    handle: "@founderclips",
    views: "4.1M views",
    title: "$0 Ads to $50K MRR",
    date: "5 days ago",
    gradient: "from-slate-950 via-emerald-950 to-teal-900",
    score: 94,
  },
  {
    platform: "TikTok",
    handle: "@trendingvidzmx",
    views: "2.5M views",
    title: "Spanish Dubbed Podcast",
    date: "1 week ago",
    gradient: "from-neutral-900 via-rose-950 to-orange-900",
    score: 92,
  },
  {
    platform: "X",
    handle: "@aibuilders",
    views: "1.9M views",
    title: "No Timeline Editing Era",
    date: "1 week ago",
    gradient: "from-slate-900 via-sky-950 to-cyan-900",
    score: 91,
  },
];

const VIDEO_SOURCES = [
  {
    name: "YouTube",
    desc: "Any public YouTube video — podcasts, interviews, gaming streams, or long-form content.",
    sample: "youtube.com/watch?...",
    sampleUrl: "https://www.youtube.com/watch?v=ssembleAiCreatorDemo",
    iconBg: "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400",
    badge: "YT",
  },
  {
    name: "Vimeo",
    desc: "Public and unlisted Vimeo videos work straight from the link.",
    sample: "vimeo.com/1234567",
    sampleUrl: "https://vimeo.com/123456789",
    iconBg: "bg-sky-50 dark:bg-sky-500/15 text-sky-500",
    badge: "v",
  },
  {
    name: "Kick",
    desc: "Turn your Kick stream VODs into viral clips for your channel.",
    sample: "kick.com/video/...",
    sampleUrl: "https://kick.com/video/ssemble-stream-vod",
    iconBg: "bg-neutral-950 text-[#53FC18]",
    badge: "K",
  },
  {
    name: "Twitch",
    desc: "Turn your Twitch stream VODs into viral clips for your channel.",
    sample: "twitch.tv/videos/...",
    sampleUrl: "https://www.twitch.tv/videos/224488991",
    iconBg: "bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400",
    badge: "Tw",
  },
  {
    name: "File Upload",
    desc: "Drag & drop your own footage and let the AI find the best moments.",
    sample: "MP4 · MOV · WEBM",
    sampleUrl: "",
    iconBg: "bg-blue-50 dark:bg-blue-500/15 text-[#3782F7]",
    badge: "UP",
  },
];

const SSEMBLE_PRICING = [
  {
    tier: "BUSINESS" as const,
    name: "BUSINESS",
    badge: "Best Value",
    badgeColor: "bg-emerald-600 text-white",
    icon: Building2,
    monthlyPrice: 60,
    yearlyPrice: 24,
    yearlyTotal: 288,
    yearlySavings: 432,
    creditsLabel: "1,440 + 360 Bonus Video Credits / year",
    highlight: false,
    features: [
      "Everything in Pro Plan",
      "1,440 + 360 Bonus Video Credits / year",
      "YouTube Channel Automation",
      "Auto-Post to TikTok, Shorts, Reels & X",
      "Game Mode & Sports Mode",
      "Priority GPU Rendering & API Access",
    ],
  },
  {
    tier: "EXPERT" as const,
    name: "EXPERT",
    badge: "Most Chosen Plan",
    badgeColor: "bg-[#3782F7] text-white",
    icon: Crown,
    monthlyPrice: 30,
    yearlyPrice: 12,
    yearlyTotal: 144,
    yearlySavings: 216,
    creditsLabel: "720 + 120 Bonus Video Credits / year",
    highlight: true,
    features: [
      "Everything in Pro Plan",
      "720 + 120 Bonus Video Credits / year",
      "Multi-Language Audio Dubbing & Translation",
      "Split-Screen Game Mode & Face Tracking",
      "Custom Brand Kits & Batch Style Edit",
      "Scheduled Auto-Posting (4 platforms)",
    ],
  },
  {
    tier: "PRO" as const,
    name: "PRO",
    badge: null,
    badgeColor: "",
    icon: Rocket,
    monthlyPrice: 15,
    yearlyPrice: 6,
    yearlyTotal: 72,
    yearlySavings: 108,
    creditsLabel: "360 Video Credits / year",
    highlight: false,
    features: [
      "AI Clipping & Virality Score",
      "Access to APIs & MCP",
      "Word-by-word Auto Captions (50+ languages)",
      "AI Hook Title & CTA Generator",
      "1080p HD MP4 Exports without Watermark",
      "Royalty-Free Music with Auto-Ducking",
    ],
  },
  {
    tier: "BUSINESS" as const,
    name: "CUSTOM",
    badge: "Best for Scale",
    badgeColor: "bg-purple-600 text-white",
    icon: Sliders,
    monthlyPrice: 100,
    yearlyPrice: 40,
    yearlyTotal: 480,
    yearlySavings: 720,
    creditsLabel: "2,000 + 600 Bonus Video Credits / year",
    highlight: false,
    features: [
      "Everything in Business Plan",
      "2,000 + 600 Bonus Video Credits / year",
      "Dedicated Cloudflare R2 Storage & Webhooks",
      "Unlimited Team Seats & Brand Kits",
      "4K 60fps Master Exports",
      "Dedicated Account Manager & SLA",
    ],
  },
];

const DUB_LANGUAGES = [
  {
    code: "HI",
    name: "Hindi",
    flag: "🇮🇳",
    sampleLine: "AI सिर्फ 2 मिनट में आपके लंबे वीडियो को वायरल शॉर्ट्स में बदल देता है।",
  },
  {
    code: "ES",
    name: "Español",
    flag: "🇪🇸",
    sampleLine: "La IA convierte tu video largo en Shorts virales en solo 2 minutos.",
  },
  {
    code: "FR",
    name: "Français",
    flag: "🇫🇷",
    sampleLine: "L'IA transforme votre longue vidéo en Shorts viraux en 2 minutes.",
  },
  {
    code: "PT",
    name: "Português",
    flag: "🇧🇷",
    sampleLine: "A IA transforma seu vídeo longo em Shorts virais em apenas 2 minutos.",
  },
];

const GOOGLE_REVIEWS = [
  {
    author: "Daniel Kowalski",
    role: "Podcast Host · 420K Subs",
    text: "Ssemble cut our weekly editing time from 12 hours down to 15 minutes. The Virality Score and Game Mode literally 4x'd our TikTok retention.",
  },
  {
    author: "Sofia Martinez",
    role: "Short-Form Agency Founder",
    text: "We manage 14 creator channels on Ssemble. Batch editing captions + translating into Spanish and auto-scheduling to Reels and Shorts is unbeatable.",
  },
  {
    author: "Marcus Chen",
    role: "Twitch Streamer & YouTuber",
    text: "Game Mode automatically stacks my facecam on top and gameplay below with crisp animated subtitles. Best $12/mo in my entire creator stack.",
  },
  {
    author: "Amina Patel",
    role: "SaaS Marketing Lead",
    text: "No timeline learning curve at all. Paste a webinar link, fix two words in the transcript, apply our Brand Kit, and schedule the whole week.",
  },
];

const FAQS = [
  {
    q: "What is Ssemble?",
    a: "Ssemble is an AI-powered video clipping, animated captioning, and social auto-posting platform that turns long-form YouTube, Twitch, Kick, Vimeo, or uploaded videos into viral vertical Shorts, Reels, and TikToks without manual timeline editing.",
  },
  {
    q: "How does the Autopost & Social Calendar feature work?",
    a: "Connect your TikTok, YouTube Shorts, Instagram Reels, and X accounts once. Ssemble generates platform-tailored titles, descriptions, and hashtags with AI and publishes your clips automatically on your calendar schedule.",
  },
  {
    q: "How much does 1 video cost in credits?",
    a: "1 credit processes 1 video up to 20 minutes (~$0.60 per hour of video on yearly plans) and generates multiple AI-scored viral clips with unlimited caption edits, hook regenerations, and layout tweaks.",
  },
  {
    q: "What is Game Video Mode?",
    a: "Game Video Mode automatically detects the streamer's facecam and places it cleanly on the top half while filling the bottom half with full-frame gameplay — keeping both reactions and action visible in 9:16 vertical Shorts.",
  },
  {
    q: "Can I edit captions, translate languages, and add my Brand Kit?",
    a: "Yes! Click any word in the transcript to fix typos, choose from Bold, Box, Neon, or Clean word-by-word caption templates, translate into 50+ languages, and apply your saved logo, fonts, and colors in one click.",
  },
];

const COMPARISON_ROWS = [
  {
    task: "Finding viral hooks in a 60-min podcast",
    manual: "90+ mins manual timeline scrubbing",
    ai: "12 seconds with AI Virality Score (0–100)",
  },
  {
    task: "9:16 active speaker crop & Game Mode",
    manual: "Manual keyframes on every camera switch",
    ai: "Automatic AI Face Tracking + Game Mode split",
  },
  {
    task: "Word-by-word animated captions",
    manual: "45 mins syncing & styling subtitles",
    ai: "Instant Whisper sync + 50+ languages",
  },
  {
    task: "Cross-posting to TikTok, Shorts, Reels & X",
    manual: "Manual exports, uploads & caption writing",
    ai: "Built-in Social Calendar with AI hashtags",
  },
];

export default function SsembleLandingPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [heroUrl, setHeroUrl] = useState("");
  const [bottomUrl, setBottomUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [sourceWordIdx, setSourceWordIdx] = useState(0);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [captionWordIdx, setCaptionWordIdx] = useState(0);

  const [yearly, setYearly] = useState(true);
  const [selectedDub, setSelectedDub] = useState(DUB_LANGUAGES[0]);
  const [reviewOffset, setReviewOffset] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const t1 = setInterval(
      () => setSourceWordIdx((i) => (i + 1) % ROTATING_SOURCES.length),
      2600
    );
    const t2 = setInterval(
      () => setPlaceholderIdx((i) => (i + 1) % ROTATING_PLACEHOLDERS.length),
      2800
    );
    const t3 = setInterval(
      () => setCaptionWordIdx((i) => (i + 1) % HERO_CAPTION_WORDS.length),
      460
    );
    return () => {
      clearInterval(t1);
      clearInterval(t2);
      clearInterval(t3);
    };
  }, []);

  const submitVideoUrl = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      router.push("/dashboard");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: trimmed,
          aspectRatio: "9:16",
          presetStyle: "BOLD",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start clipping");
      toast({
        title: "Video queued for AI clipping!",
        description: "Redirecting to your dashboard to track live progress...",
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

  const handleFileUpload = async (file: File | null) => {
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
        description: "AI is generating viral clips now.",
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
      {/* Hidden Global File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mp4,.mov,.mkv,.webm"
        className="hidden"
        onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
      />

      {/* 1. NAVBAR (Exact Ssemble.com structure) */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-border/50">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <BrandLogo />
            <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-foreground/85">
              <a
                href="#pricing"
                className="px-3.5 py-2 rounded-md hover:bg-muted transition-colors"
              >
                Pricing
              </a>
              <a
                href="#features"
                className="px-3.5 py-2 rounded-md hover:bg-muted transition-colors"
              >
                Features
              </a>
              <Link
                href="/dashboard"
                className="px-3.5 py-2 rounded-md hover:bg-muted transition-colors"
              >
                Dashboard
              </Link>
              <Link
                href="/calendar"
                className="px-3.5 py-2 rounded-md hover:bg-muted transition-colors"
              >
                Scheduler
              </Link>
              <Link
                href="/project/proj_ai_podcast_42"
                className="px-3.5 py-2 rounded-md hover:bg-muted transition-colors"
              >
                Live Editor
              </Link>
              <Link
                href="/settings"
                className="px-3.5 py-2 rounded-md hover:bg-muted transition-colors"
              >
                Brand Kit
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-muted-foreground hover:bg-muted cursor-pointer">
              <Globe className="w-3.5 h-3.5" />
              <span>🇺🇸 English</span>
              <ChevronDown className="w-3 h-3" />
            </div>

            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-md hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Toggle light/dark theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/dashboard"
              className="hidden sm:inline-flex px-3 py-2 text-sm font-medium text-[#3782F7] hover:bg-muted rounded-md transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center bg-[#3782F7] hover:bg-[#256ef0] text-white text-sm font-medium rounded-md px-4 py-2 shadow-[0px_-1px_0px_0px_#FFFFFF60_inset,0px_1px_0px_0px_#FFFFFF60_inset] transition-all"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION (Centered Single-Column Ssemble.com Design) */}
      <section className="relative bg-background pt-12 sm:pt-16 pb-16 sm:pb-24 px-4 sm:px-6 overflow-hidden">
        {/* Subtle Diagonal Spotlight Beams like ssemble.com */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-[680px] h-[420px] -rotate-45 bg-gradient-to-b from-[#2e90fa]/[0.07] via-[#c7bbfd]/[0.05] to-transparent blur-3xl" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-[68px] font-bold tracking-tight text-foreground leading-[1.08]">
            <span>Reassemble </span>
            <span className="relative inline-block">
              <AnimatePresence mode="wait">
                <motion.span
                  key={ROTATING_SOURCES[sourceWordIdx]}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                  className="inline-block"
                >
                  {ROTATING_SOURCES[sourceWordIdx]}
                </motion.span>
              </AnimatePresence>
              {/* Signature Ssemble Wavy SVG Gradient Underline */}
              <svg
                viewBox="0 0 260 16"
                fill="none"
                preserveAspectRatio="none"
                className="w-full h-3 sm:h-3.5 -mt-1 block"
              >
                <defs>
                  <linearGradient id="ssemble-wave" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#2e90fa" />
                    <stop offset="100%" stopColor="#c7bbfd" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 9C16 2 30 14 44 9C58 2 72 14 86 9C100 2 114 14 128 9C142 2 156 14 170 9C184 2 198 14 212 9C226 2 240 14 258 8"
                  stroke="url(#ssemble-wave)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span> into</span>
            <br />
            <span className="ssemble-gradient-text">Viral Shorts</span>
          </h1>

          {/* Subheadline */}
          <p className="mt-5 text-base sm:text-lg md:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed">
            AI auto-clips, captions, and posts your videos to TikTok, YouTube, Instagram &amp; X.
          </p>

          {/* Creator Avatars + 5 Gold Stars Social Proof */}
          <div className="mt-6 flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2.5">
                {[
                  { initials: "JT", bg: "from-sky-500 to-blue-600" },
                  { initials: "CE", bg: "from-amber-400 to-orange-500" },
                  { initials: "HG", bg: "from-emerald-400 to-teal-600" },
                  { initials: "CS", bg: "from-fuchsia-500 to-purple-600" },
                ].map((av) => (
                  <div
                    key={av.initials}
                    className={cn(
                      "w-9 h-9 rounded-full border-2 border-background bg-gradient-to-br flex items-center justify-center text-[11px] font-bold text-white shadow-sm",
                      av.bg
                    )}
                  >
                    {av.initials}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="w-4 h-4 fill-current" />
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Trusted by <strong className="text-foreground">3.4M+</strong> shorts clippers |{" "}
              <strong className="text-foreground">4.6</strong> out of 5 on Google
            </p>
          </div>

          {/* Signature Ssemble Pill URL Input + Gradient CTA */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitVideoUrl(heroUrl);
            }}
            className="mt-7 max-w-2xl mx-auto rounded-3xl border-2 border-border focus-within:border-[#2e90fa] shadow-lg bg-background p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 transition-colors"
          >
            <div className="flex-1 flex items-center gap-2 pl-3">
              <input
                type="url"
                value={heroUrl}
                onChange={(e) => setHeroUrl(e.target.value)}
                placeholder={ROTATING_PLACEHOLDERS[placeholderIdx]}
                className="w-full h-11 bg-transparent text-sm sm:text-base text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Or upload MP4 / MOV / MKV"
                className="shrink-0 p-2 rounded-xl text-muted-foreground hover:text-[#3782F7] hover:bg-muted transition-colors"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="ssemble-gradient-btn rounded-2xl px-7 py-3.5 text-sm sm:text-base shadow-md hover:scale-[1.02] active:scale-[0.99] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Clipping...
                </>
              ) : (
                "Get Clips Now"
              )}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Plans from $6/mo · Cancel anytime</span>
            <span>·</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[#3782F7] hover:underline font-medium"
            >
              Upload local MP4 / MOV
            </button>
            <span>·</span>
            <Link
              href="/project/proj_ai_podcast_42"
              className="text-[#3782F7] hover:underline font-medium inline-flex items-center gap-1"
            >
              Open Live Demo Editor <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* Hero 16:9 Interactive Before -> After Auto Curation Video Container */}
          <div className="mt-10 max-w-4xl mx-auto rounded-2xl bg-[#0F172A] border border-border/80 shadow-2xl overflow-hidden aspect-video relative text-left">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(46,144,250,0.22),transparent_48%),radial-gradient(circle_at_80%_80%,rgba(199,187,253,0.18),transparent_48%)]" />

            {/* Top Mock Browser Bar */}
            <div className="relative z-10 h-10 px-4 border-b border-white/10 bg-black/30 flex items-center justify-between text-xs text-white/70">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 font-mono text-[11px] text-white/50">
                  ssemble.com/project/auto-curation
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                <Sparkles className="w-3 h-3" /> Auto Curation • 96/100 Viral Score
              </span>
            </div>

            {/* Split Visual: Left 16:9 Long Video -> Right 9:16 Vertical Viral Short */}
            <div className="relative z-10 h-[calc(100%-2.5rem)] p-4 sm:p-8 grid grid-cols-12 gap-4 sm:gap-6 items-center">
              {/* Left: Horizontal Source Video */}
              <div className="col-span-7 space-y-3">
                <div className="rounded-xl overflow-hidden border border-white/15 bg-black/60 aspect-video relative">
                  <video
                    src="/media/demo-podcast.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover opacity-75"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
                    <Youtube className="w-3 h-3" /> 16:9 Long Video (42:18)
                  </span>
                  {/* Highlighted face tracking box */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border-2 border-[#2e90fa] shadow-[0_0_24px_rgba(46,144,250,0.45)]" />
                  </div>
                </div>

                {/* AI Highlighted Timeline Peaks */}
                <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-white/60">
                    <span>AI Detecting Peak Hooks...</span>
                    <span className="text-[#2e90fa] font-bold">4 Viral Clips Found</span>
                  </div>
                  <div className="h-3 rounded-full bg-white/10 relative overflow-hidden">
                    <div className="absolute left-[14%] w-[16%] inset-y-0 bg-gradient-to-r from-[#2e90fa] to-[#c7bbfd] rounded-full" />
                    <div className="absolute left-[42%] w-[14%] inset-y-0 bg-emerald-400/90 rounded-full" />
                    <div className="absolute left-[71%] w-[15%] inset-y-0 bg-amber-400/90 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Right: Vertical 9:16 Output Short */}
              <div className="col-span-5 flex justify-center h-full items-center">
                <div className="h-full max-h-[340px] aspect-[9/16] rounded-2xl border-2 border-[#2e90fa] bg-black overflow-hidden relative shadow-[0_0_40px_rgba(46,144,250,0.35)]">
                  <video
                    src="/media/demo-podcast.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2.5 inset-x-2 rounded-lg bg-black/75 px-2 py-1 text-center border border-white/15">
                    <p className="text-[9px] font-extrabold text-white leading-tight">
                      NO TIMELINE NEEDED IN 2026
                    </p>
                  </div>
                  <div className="absolute bottom-7 inset-x-2 text-center">
                    <div className="inline-flex flex-wrap justify-center gap-1">
                      {HERO_CAPTION_WORDS.slice(
                        Math.floor(captionWordIdx / 3) * 3,
                        Math.floor(captionWordIdx / 3) * 3 + 3
                      ).map((w, i) => {
                        const isNow = Math.floor(captionWordIdx / 3) * 3 + i === captionWordIdx;
                        return (
                          <span
                            key={`${w}-${i}`}
                            className={cn(
                              "text-xs sm:text-sm font-black uppercase drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]",
                              isNow ? "text-amber-300 scale-110" : "text-white"
                            )}
                          >
                            {w}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <Link
                    href="/project/proj_ai_podcast_42"
                    className="absolute bottom-1.5 inset-x-2 py-0.5 rounded-full bg-[#3782F7] text-[9px] font-bold text-white text-center hover:bg-[#256ef0]"
                  >
                    Try in Editor →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. TRUSTED BY LOGO MARQUEE (bg-muted #F3F4F6) */}
      <section className="bg-muted py-12 border-t border-border/50 overflow-hidden">
        <p className="text-center text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-7 px-4">
          TRUSTED BY TEAMS AT LEADING COMPANIES AND INSTITUTIONS
        </p>
        <div className="relative max-w-7xl mx-auto overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="animate-marquee items-center gap-14 pr-14">
            {[...TRUSTED_BRANDS, ...TRUSTED_BRANDS].map((brand, idx) => (
              <span
                key={`${brand}-${idx}`}
                className="text-xl sm:text-2xl font-extrabold tracking-tight text-muted-foreground/55 select-none whitespace-nowrap"
              >
                {brand}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 4. GAME VIDEO MODE (bg-muted #F3F4F6) */}
      <section className="bg-muted py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Game Video Mode
            </h2>
            <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed">
              Clipping gaming streams? Game Mode puts the streamer&apos;s face cam on top and the
              gameplay below, so every reaction and every play fills the screen in your Shorts.
            </p>
          </div>

          <div className="rounded-3xl bg-background border border-border shadow-xl p-6 sm:p-10">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-8 items-center">
              {/* Without Game Mode */}
              <div className="flex flex-col items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  WITHOUT GAME MODE
                </span>
                <div className="w-[210px] aspect-[9/16] rounded-2xl bg-slate-950 border border-border overflow-hidden relative flex items-center justify-center">
                  <video
                    src="/media/demo-founder.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-1/3 object-cover opacity-80"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-white/75 text-[10px] font-semibold">
                    Normal Crop
                  </span>
                  <span className="absolute bottom-3 inset-x-3 text-center text-[10px] text-white/50">
                    Black bars &amp; tiny cropped HUD
                  </span>
                </div>
              </div>

              {/* Center Badge */}
              <div className="flex flex-col items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#2e90fa] to-[#c7bbfd] text-white text-xs font-bold shadow-md">
                  <Gamepad2 className="w-4 h-4" />
                  Game Mode ON
                </span>
                <ArrowRight className="w-5 h-5 text-[#3782F7] hidden md:block" />
              </div>

              {/* With Game Mode */}
              <div className="flex flex-col items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3782F7] mb-3">
                  WITH GAME MODE
                </span>
                <div className="w-[210px] aspect-[9/16] rounded-2xl bg-slate-950 border-2 border-[#2e90fa] shadow-[0_0_32px_rgba(46,144,250,0.3)] overflow-hidden flex flex-col relative">
                  <div className="h-[44%] relative overflow-hidden border-b border-[#2e90fa]/60">
                    <video
                      src="/media/demo-podcast.mp4"
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#3782F7] text-white text-[9px] font-bold">
                      Face Cam Top
                    </span>
                  </div>
                  <div className="h-[56%] relative overflow-hidden">
                    <video
                      src="/media/gameplay-parkour.mp4"
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-bold">
                      Gameplay Bottom
                    </span>
                  </div>
                  <div className="absolute top-[41%] inset-x-2 text-center">
                    <span className="px-2 py-0.5 rounded bg-black/80 text-amber-300 text-[11px] font-black uppercase">
                      INSANE CLUTCH!
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-center text-xs sm:text-sm text-muted-foreground mt-8 max-w-xl mx-auto">
              Works automatically on Twitch, Kick, and YouTube gaming VODs — toggle Game Mode on
              any clip inside the{" "}
              <Link href="/project/proj_ai_podcast_42" className="text-[#3782F7] font-semibold hover:underline">
                Clip Editor
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* 5. DOES IT REALLY MAKE VIEWS? (bg-background) */}
      <section className="bg-background py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Does it really make views?
            </h2>
            <p className="mt-4 text-base sm:text-xl text-muted-foreground">
              Creators clipping with Ssemble have generated over{" "}
              <span className="text-[#3782F7] font-bold">462 million views</span> across TikTok,
              YouTube Shorts, and Reels.
            </p>
          </div>

          {/* 4-Column Bordered KPI Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 rounded-3xl border border-border bg-background divide-y lg:divide-y-0 lg:divide-x divide-border overflow-hidden shadow-sm">
            {[
              { value: "462M", label: "Total Verified Views" },
              { value: "486,086", label: "Viral Clips Posted" },
              { value: "29", label: "Clips Over 1M Views" },
              { value: "608", label: "Clips Over 100K Views" },
            ].map((stat) => (
              <div key={stat.label} className="p-6 text-center">
                <p className="text-3xl sm:text-4xl font-extrabold text-[#252b37] dark:text-white tracking-tight">
                  {stat.value}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Vertical Clip Cards Showcase */}
          <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {VIRAL_SHOWCASE_CLIPS.map((clip) => (
              <Link
                key={clip.handle}
                href="/project/proj_ai_podcast_42"
                className={cn(
                  "group relative aspect-[9/16] rounded-2xl overflow-hidden border border-border bg-gradient-to-b p-3.5 flex flex-col justify-between text-white shadow-md hover:-translate-y-1 transition-all",
                  clip.gradient
                )}
              >
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-sm">
                    {clip.platform}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300">
                    {clip.score}/100
                  </span>
                </div>

                <div className="mx-auto w-11 h-11 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                </div>

                <div>
                  <p className="text-xs font-bold leading-snug line-clamp-2">{clip.title}</p>
                  <p className="text-[11px] text-white/75 mt-1">{clip.handle}</p>
                  <div className="flex items-center justify-between text-[10px] text-white/60 mt-1.5 pt-1.5 border-t border-white/15">
                    <span className="font-bold text-white">{clip.views}</span>
                    <span>{clip.date}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. HOW IT WORKS (3-Step Connected Flow) */}
      <section id="workflow" className="bg-background py-16 sm:py-24 px-4 sm:px-6 border-t border-border/50">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
            How It Works
          </h2>
          <p className="mt-3 text-base sm:text-lg text-muted-foreground">
            Go from long-form video to viral shorts in three effortless steps.
          </p>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-8 left-[18%] right-[18%] h-[1px] bg-border" />
            {[
              {
                icon: Link2,
                title: "Paste a YouTube URL",
                desc: "Drop any YouTube video link. Long-form, podcast, gaming stream — anything works.",
              },
              {
                icon: Sparkles,
                title: "AI Creates Clips",
                desc: "Our AI finds the most viral moments, adds captions, face tracking, and hooks — automatically.",
              },
              {
                icon: Share2,
                title: "Post Everywhere",
                desc: "Schedule and auto-post to TikTok, YouTube Shorts, Instagram Reels, and X in one click.",
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="relative flex flex-col items-center">
                  <div className="w-16 h-16 rounded-full bg-muted border border-border flex items-center justify-center text-[#3782F7] mb-5 relative z-10 shadow-sm">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                  <p className="text-sm text-muted-foreground mt-2 max-w-[250px] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-col items-center gap-2">
            <Link
              href="/dashboard"
              className="ssemble-gradient-btn rounded-2xl px-8 py-3.5 text-base shadow-lg hover:scale-105"
            >
              Get Started
            </Link>
            <span className="text-xs text-muted-foreground">
              Plans from $6/mo · Cancel anytime
            </span>
          </div>
        </div>
      </section>

      {/* 7. ONE AI CLIPPER, EVERY VIDEO SOURCE (Exact 5-Column Ssemble Cards) */}
      <section id="supported-sources" className="bg-background py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              One AI Clipper, Every Video Source
            </h2>
            <p className="mt-4 text-base sm:text-lg text-muted-foreground">
              Paste a link from YouTube, Vimeo, Kick or Twitch — or upload your own file. Ssemble
              turns any of them into viral shorts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {VIDEO_SOURCES.map((src) => (
              <div
                key={src.name}
                onClick={() => {
                  if (src.sampleUrl) {
                    setHeroUrl(src.sampleUrl);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                    toast({
                      title: `${src.name} link loaded`,
                      description: 'Click "Get Clips Now" at the top to run AI clipping.',
                      variant: "info",
                    });
                  } else {
                    fileInputRef.current?.click();
                  }
                }}
                className="rounded-3xl bg-background border border-border shadow-xl p-6 flex flex-col justify-between cursor-pointer hover:border-[#2e90fa] hover:-translate-y-1 transition-all"
              >
                <div>
                  <div
                    className={cn(
                      "w-11 h-11 rounded-2xl flex items-center justify-center font-black text-base mb-5",
                      src.iconBg
                    )}
                  >
                    {src.name === "YouTube" ? (
                      <Youtube className="w-5 h-5" />
                    ) : src.name === "File Upload" ? (
                      <Upload className="w-5 h-5" />
                    ) : (
                      src.badge
                    )}
                  </div>
                  <h3 className="text-base font-bold text-foreground">{src.name}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-2 leading-relaxed">
                    {src.desc}
                  </p>
                </div>

                <div className="mt-6 px-3 py-1.5 rounded-lg bg-muted text-[11px] font-mono text-muted-foreground truncate">
                  {src.sample}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. PRICING SECTION (Exact Ssemble.com 4-Tier Layout + Cost Table) */}
      <section id="pricing" className="bg-muted py-16 sm:py-24 px-4 sm:px-6 border-t border-border/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Pricing
            </h2>
            <p className="mt-3 text-base sm:text-lg font-medium text-[#3782F7]">
              Save up to 60% with yearly billing.
            </p>

            {/* Monthly / Yearly Toggle Switch matching ssemble.com */}
            <div className="mt-5 inline-flex items-center gap-3 text-sm">
              <span
                className={cn(
                  "cursor-pointer",
                  !yearly ? "font-bold text-foreground" : "text-muted-foreground"
                )}
                onClick={() => setYearly(false)}
              >
                monthly
              </span>
              <button
                type="button"
                onClick={() => setYearly((v) => !v)}
                aria-label="Toggle billing interval"
                className="relative inline-flex h-6 w-12 items-center rounded-full bg-[#3782F7] transition-colors cursor-pointer"
              >
                <span
                  className={cn(
                    "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform",
                    yearly ? "translate-x-7" : "translate-x-1"
                  )}
                />
              </button>
              <span
                className={cn(
                  "cursor-pointer",
                  yearly ? "font-bold text-foreground" : "text-muted-foreground"
                )}
                onClick={() => setYearly(true)}
              >
                yearly
              </span>
            </div>
          </div>

          {/* 4-Column Pricing Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {SSEMBLE_PRICING.map((plan) => {
              const Icon = plan.icon;
              const activePrice = yearly ? plan.yearlyPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.name}
                  className={cn(
                    "relative rounded-3xl border p-6 flex flex-col justify-between shadow-lg transition-all",
                    plan.highlight
                      ? "bg-[#eff6ff] dark:bg-blue-950/30 border-[#3782F7]/40 ring-1 ring-[#3782F7]/25"
                      : "bg-background border-border"
                  )}
                >
                  {plan.badge && (
                    <span
                      className={cn(
                        "absolute -top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full text-[11px] font-bold shadow-sm whitespace-nowrap",
                        plan.badgeColor
                      )}
                    >
                      {plan.badge}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#3782F7] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-lg font-extrabold tracking-wide text-foreground">
                        {plan.name}
                      </h3>
                    </div>

                    <div className="mt-4 text-center">
                      {yearly && (
                        <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          SAVE 60%
                        </p>
                      )}
                      <div className="mt-1 flex items-baseline justify-center gap-2">
                        {yearly && (
                          <span className="text-lg font-bold line-through text-muted-foreground">
                            ${plan.monthlyPrice}
                          </span>
                        )}
                        <span className="text-3xl font-extrabold text-orange-600 dark:text-orange-400">
                          ${activePrice}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        per month {yearly ? `($${plan.yearlyTotal}/year)` : "(billed monthly)"}
                      </p>
                      {yearly && (
                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                          You save ${plan.yearlySavings}/year
                        </p>
                      )}
                    </div>

                    <ul className="mt-6 space-y-3 text-xs sm:text-sm text-foreground/90">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#3782F7] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/settings?tab=billing&plan=${plan.tier}&interval=${yearly ? "YEARLY" : "MONTHLY"}`}
                    className="mt-7 ssemble-gradient-btn rounded-2xl py-3 text-center text-sm shadow hover:scale-[1.02] block"
                  >
                    Upgrade to {plan.name}
                  </Link>
                </div>
              );
            })}
          </div>

          {/* How Much Does a Video Cost? Table */}
          <div className="mt-12 max-w-3xl mx-auto">
            <h3 className="text-center text-lg font-bold text-[#252b37] dark:text-neutral-100 mb-4">
              How Much Does a Video Cost?
            </h3>
            <div className="rounded-2xl border border-border bg-background overflow-hidden shadow-sm">
              <div className="grid grid-cols-2 px-5 py-3 bg-muted/70 border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <span>AI Tool</span>
                <span className="text-right">Credit Cost</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 px-5 py-4 items-center text-sm">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                  <span>AI Clipping</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                    ~$0.60 per hour of video →
                  </span>
                </div>
                <div className="sm:text-right font-medium text-muted-foreground">
                  1 Credit per video (up to 20 minutes)
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FEATURES (2-Column Large Ssemble Cards) */}
      <section id="features" className="bg-background py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Features
            </h2>
            <p className="mt-3 text-base sm:text-lg text-muted-foreground">
              Everything you need to create viral clips
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              {
                title: "Auto Curation",
                desc: "AI automatically detects viral-worthy moments in your video and ranks them with a 0–100 Virality Score.",
                icon: Sparkles,
                badge: "Virality Score 96/100",
                visualBg: "from-slate-950 via-blue-950 to-indigo-900",
                highlightText: "AI Peak Moment Extracted",
              },
              {
                title: "Face Tracking",
                desc: "AI detects active speakers in your video and keeps faces smoothly centered in 9:16 vertical formats.",
                icon: ScanFace,
                badge: "Active Speaker Lock",
                visualBg: "from-zinc-900 via-slate-900 to-cyan-950",
                highlightText: "9:16 Smart Framing",
              },
              {
                title: "Auto Captioning",
                desc: "Word-by-word animated captions (Bold, Box, Neon, Clean) synced to every spoken millisecond.",
                icon: Subtitles,
                badge: "Word-by-Word Sync",
                visualBg: "from-neutral-950 via-violet-950 to-blue-950",
                highlightText: "ANIMATED SUBTITLES",
              },
              {
                title: "Caption Translation",
                desc: "Translate captions into 50+ languages in one click while preserving exact frame timing.",
                icon: Globe,
                badge: "50+ Languages",
                visualBg: "from-slate-950 via-emerald-950 to-sky-950",
                highlightText: "EN → ES · JA · FR · VI",
              },
              {
                title: "Hook Title & CTA",
                desc: "Stop the scroll in the first 2 seconds with AI-generated hook banners and call-to-action pills.",
                icon: Wand2,
                badge: "GPT-4o Viral Hooks",
                visualBg: "from-slate-900 via-fuchsia-950 to-indigo-950",
                highlightText: "STOP SCROLLING — WATCH THIS",
              },
              {
                title: "Game Video & Split-Screen",
                desc: "Pair commentary or podcasts with built-in gameplay loops and royalty-free music with Auto-Ducking.",
                icon: Gamepad2,
                badge: "Split-Screen + Ducking",
                visualBg: "from-zinc-950 via-purple-950 to-blue-950",
                highlightText: "2x Viewer Retention Mode",
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-3xl bg-background border border-border shadow-xl p-6 sm:p-8 flex flex-col justify-between gap-6 hover:border-[#2e90fa]/60 transition-colors"
                >
                  <div>
                    <h3 className="text-xl font-bold text-foreground">{feat.title}</h3>
                    <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "rounded-2xl aspect-video bg-gradient-to-br p-5 flex flex-col justify-between text-white relative overflow-hidden border border-white/10",
                      feat.visualBg
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-sm text-[11px] font-bold">
                        <Icon className="w-3.5 h-3.5 text-[#2e90fa]" />
                        {feat.badge}
                      </span>
                      <span className="text-[10px] font-mono text-white/50">1080×1920 HD</span>
                    </div>

                    <div className="my-auto text-center">
                      <div className="inline-block px-4 py-2 rounded-xl bg-black/55 border border-[#2e90fa]/50 shadow-lg">
                        <span className="text-sm sm:text-base font-black tracking-tight text-amber-300">
                          {feat.highlightText}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-white/70">
                      <span>Zero timeline keyframes</span>
                      <Link
                        href="/project/proj_ai_podcast_42"
                        className="text-[#7bb5ff] font-semibold hover:underline"
                      >
                        Try Live →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. SCHEDULE AND POST + YOUTUBE CHANNEL AUTOMATION */}
      <section className="bg-background py-16 sm:py-24 px-4 sm:px-6 border-t border-border/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Schedule and Post
            </h2>
            <p className="mt-3 text-base sm:text-lg text-muted-foreground">
              Auto-publish your clips with AI-written titles, descriptions, and hashtags.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
                POST TO
              </span>
              {["YouTube Shorts", "TikTok", "Instagram Reels", "X"].map((plat) => (
                <span
                  key={plat}
                  className="px-3 py-1 rounded-full border border-border bg-muted text-xs font-semibold text-foreground"
                >
                  {plat}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-10 grid md:grid-cols-2 gap-8">
            <div className="rounded-3xl bg-background border border-border shadow-xl p-7 space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#3782F7] flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-foreground">
                Schedule and Post to multiple platforms at once
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Plan your entire month on the built-in Social Calendar. Pick optimal drop times
                for TikTok, YouTube Shorts, Instagram Reels, and X from one workspace.
              </p>
              <Link
                href="/calendar"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3782F7] hover:underline pt-1"
              >
                Open Social Calendar <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-3xl bg-background border border-border shadow-xl p-7 space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-foreground">
                Automated Titles, Descriptions &amp; Hashtags
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                GPT-4o &amp; Gemini analyze each clip&apos;s transcript to write platform-native hooks,
                descriptions, and trending hashtags tailored for maximum reach.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="px-2.5 py-1 rounded-lg bg-muted text-xs font-semibold">GPT-4o</span>
                <span className="px-2.5 py-1 rounded-lg bg-muted text-xs font-semibold">Gemini</span>
                <span className="px-2.5 py-1 rounded-lg bg-muted text-xs font-semibold">Whisper</span>
              </div>
            </div>
          </div>

          {/* 5-Step YouTube Channel Automation Stepper */}
          <div className="mt-16 rounded-3xl border border-border bg-muted/60 p-8 sm:p-10 text-center">
            <h3 className="text-2xl sm:text-3xl font-bold text-[#252b37] dark:text-neutral-100">
              YouTube Channel Automation
            </h3>
            <p className="text-sm text-muted-foreground mt-2">
              Every time you upload a new long video, Ssemble clips and posts Shorts on autopilot.
            </p>
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-5 gap-4">
              {["Connect Channel", "Detect", "AI Clip", "Auto-Post", "Earn"].map((label, i) => (
                <div
                  key={label}
                  className="rounded-2xl bg-background border border-border p-4 flex flex-col items-center gap-2 shadow-sm"
                >
                  <span className="w-7 h-7 rounded-full bg-[#3782F7]/12 text-[#3782F7] text-xs font-extrabold flex items-center justify-center">
                    0{i + 1}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-foreground">{label}</span>
                </div>
              ))}
            </div>
            <Link
              href="/dashboard"
              className="mt-7 inline-block ssemble-gradient-btn rounded-2xl px-7 py-3 text-sm shadow-md hover:scale-105"
            >
              Start Automating
            </Link>
          </div>
        </div>
      </section>

      {/* 11. MULTI LANGUAGE AUDIO (Interactive Language Switcher) */}
      <section className="bg-muted py-16 sm:py-24 px-4 sm:px-6 border-t border-border/50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Multi Language Audio &amp; Captions
            </h2>
            <p className="mt-3 text-base sm:text-lg text-muted-foreground">
              Reach global audiences effortlessly. Translate captions and audio tracks into 50+
              languages in one click.
            </p>

            {/* Interactive Flag Language Pills */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              {DUB_LANGUAGES.map((lang) => {
                const active = selectedDub.code === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setSelectedDub(lang)}
                    className={cn(
                      "px-4 py-2 rounded-full text-sm font-semibold border transition-all cursor-pointer",
                      active
                        ? "bg-[#3782F7] text-white border-[#3782F7] shadow"
                        : "bg-background text-foreground border-border hover:border-[#3782F7]/60"
                    )}
                  >
                    {lang.flag} {lang.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-10 rounded-3xl bg-background border border-border shadow-xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-6 items-center">
            <div className="space-y-2 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                ORIGINAL VIDEO (EN)
              </span>
              <div className="rounded-2xl bg-slate-950 aspect-video p-4 flex flex-col justify-between text-white border border-border relative overflow-hidden">
                <span className="self-start px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold">
                  🇺🇸 EN Original
                </span>
                <p className="text-xs sm:text-sm font-semibold text-white/90">
                  &ldquo;AI turns your long video into viral Shorts in just 2 minutes.&rdquo;
                </p>
                <span className="text-[10px] text-white/50">16:9 Source</span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2e90fa] to-[#c7bbfd] text-white text-xs font-bold shadow">
                Translated
              </span>
              <ArrowRight className="w-5 h-5 text-[#3782F7] hidden md:block" />
            </div>

            <div className="space-y-2 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#3782F7]">
                YOUR SHORT ({selectedDub.code})
              </span>
              <div className="rounded-2xl bg-gradient-to-b from-slate-900 to-blue-950 aspect-video p-4 flex flex-col justify-between text-white border-2 border-[#2e90fa] shadow-lg">
                <span className="self-start px-2 py-0.5 rounded bg-[#3782F7] text-[10px] font-bold">
                  {selectedDub.flag} {selectedDub.name}
                </span>
                <p className="text-sm font-extrabold text-amber-300 leading-snug">
                  &ldquo;{selectedDub.sampleLine}&rdquo;
                </p>
                <span className="text-[10px] text-white/60">9:16 Synced Captions</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 12. AI VS TRADITIONAL COMPARISON + GOOGLE REVIEWS */}
      <section className="bg-background py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-20">
          {/* AI vs Manual Table */}
          <div>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
                No Timeline. AI Does It For You.
              </h2>
              <p className="mt-2 text-base text-muted-foreground">
                See why 3.4M+ clippers replaced hours of manual editing with Ssemble.
              </p>
            </div>

            <div className="rounded-3xl border border-border bg-background shadow-xl overflow-hidden">
              <div className="grid grid-cols-12 bg-muted px-6 py-3.5 text-xs font-bold uppercase tracking-wider">
                <div className="col-span-12 md:col-span-4 text-muted-foreground">Task</div>
                <div className="hidden md:block md:col-span-4 text-rose-500">
                  Traditional Timeline Editor
                </div>
                <div className="hidden md:block md:col-span-4 text-[#3782F7]">
                  Ssemble AI Automation
                </div>
              </div>
              {COMPARISON_ROWS.map((row, idx) => (
                <div
                  key={row.task}
                  className={cn(
                    "grid grid-cols-12 gap-3 px-6 py-4 text-sm items-center",
                    idx !== COMPARISON_ROWS.length - 1 && "border-b border-border"
                  )}
                >
                  <div className="col-span-12 md:col-span-4 font-semibold text-foreground">
                    {row.task}
                  </div>
                  <div className="col-span-12 md:col-span-4 flex items-center gap-2 text-muted-foreground">
                    <X className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{row.manual}</span>
                  </div>
                  <div className="col-span-12 md:col-span-4 flex items-center gap-2 font-medium text-foreground">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{row.ai}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Google Reviews Carousel */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
                  Reviews on Google
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Rated <strong className="text-foreground">4.6 out of 5</strong> on Google by
                  creators worldwide
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setReviewOffset((o) => (o - 1 + GOOGLE_REVIEWS.length) % GOOGLE_REVIEWS.length)
                  }
                  className="w-10 h-10 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center"
                  aria-label="Previous review"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setReviewOffset((o) => (o + 1) % GOOGLE_REVIEWS.length)}
                  className="w-10 h-10 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center"
                  aria-label="Next review"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[0, 1, 2].map((step) => {
                const review = GOOGLE_REVIEWS[(reviewOffset + step) % GOOGLE_REVIEWS.length];
                return (
                  <div
                    key={review.author}
                    className="rounded-2xl border border-border bg-background p-6 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-0.5 text-amber-400 mb-3">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className="w-4 h-4 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm text-foreground/90 leading-relaxed">
                        &ldquo;{review.text}&rdquo;
                      </p>
                    </div>
                    <div className="pt-3 border-t border-border flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-foreground">{review.author}</p>
                        <p className="text-[11px] text-muted-foreground">{review.role}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Google review
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 13. FAQ ACCORDION (bg-muted #F3F4F6) */}
      <section id="faq" className="bg-muted py-16 sm:py-24 px-4 sm:px-6 border-t border-border/50">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-border bg-background shadow-sm overflow-hidden"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
                  >
                    <span className="font-semibold text-sm sm:text-base text-foreground">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={cn(
                        "w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200",
                        isOpen && "rotate-180 text-[#3782F7]"
                      )}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-2 text-sm text-muted-foreground leading-relaxed border-t border-border/60">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 14. BOTTOM GRADIENT CTA (Exact Ssemble.com Tint) */}
      <section className="bg-gradient-to-r from-[#2e90fa]/10 to-[#c7bbfd]/10 py-20 px-4 sm:px-6 border-t border-border/50">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#252b37] dark:text-neutral-100 leading-tight">
            Ready to create
            <br />
            <span className="ssemble-gradient-text">Engaging Shorts today?</span>
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitVideoUrl(bottomUrl);
            }}
            className="mt-8 max-w-2xl mx-auto rounded-3xl border-2 border-border focus-within:border-[#2e90fa] shadow-lg bg-background p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="url"
              value={bottomUrl}
              onChange={(e) => setBottomUrl(e.target.value)}
              placeholder="Paste YouTube URL"
              className="flex-1 h-11 pl-4 pr-3 bg-transparent text-sm sm:text-base text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="ssemble-gradient-btn rounded-2xl px-7 py-3.5 text-sm sm:text-base shadow-md hover:scale-[1.02] cursor-pointer"
            >
              Get Clips Now
            </button>
          </form>

          <p className="mt-3 text-xs text-muted-foreground">Plans from $6/mo · Cancel anytime</p>
        </div>
      </section>

      {/* 15. FOOTER (Multi-column Ssemble Layout) */}
      <footer className="bg-background border-t border-border py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-3">
            <BrandLogo />
            <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
              AI auto-clips, captions, reframes, and schedules your long-form videos into viral
              TikToks, YouTube Shorts, Reels, and X clips.
            </p>
            <p className="text-xs text-muted-foreground pt-2">
              Copyright © 2026 Ssemble Studio. All rights reserved.
            </p>
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs">
            <div className="space-y-2.5">
              <p className="font-bold text-foreground">Product</p>
              <Link href="/dashboard" className="block text-muted-foreground hover:text-foreground">
                Dashboard
              </Link>
              <Link
                href="/project/proj_ai_podcast_42"
                className="block text-muted-foreground hover:text-foreground"
              >
                AI Clip Editor
              </Link>
              <Link href="/calendar" className="block text-muted-foreground hover:text-foreground">
                Social Calendar
              </Link>
              <a href="#pricing" className="block text-muted-foreground hover:text-foreground">
                Pricing
              </a>
            </div>
            <div className="space-y-2.5">
              <p className="font-bold text-foreground">Features</p>
              <a href="#features" className="block text-muted-foreground hover:text-foreground">
                Auto Curation
              </a>
              <a href="#features" className="block text-muted-foreground hover:text-foreground">
                AI Face Tracking
              </a>
              <a href="#features" className="block text-muted-foreground hover:text-foreground">
                Game Video Mode
              </a>
              <a
                href="#supported-sources"
                className="block text-muted-foreground hover:text-foreground"
              >
                Caption Translation
              </a>
            </div>
            <div className="space-y-2.5">
              <p className="font-bold text-foreground">Workspace</p>
              <Link
                href="/settings?tab=brand"
                className="block text-muted-foreground hover:text-foreground"
              >
                Brand Kit
              </Link>
              <Link
                href="/settings?tab=accounts"
                className="block text-muted-foreground hover:text-foreground"
              >
                Social Accounts
              </Link>
              <Link
                href="/settings?tab=billing"
                className="block text-muted-foreground hover:text-foreground"
              >
                Billing &amp; Credits
              </Link>
            </div>
            <div className="space-y-2.5">
              <p className="font-bold text-foreground">Sources</p>
              <span className="block text-muted-foreground">YouTube to Shorts</span>
              <span className="block text-muted-foreground">Twitch VOD Clipper</span>
              <span className="block text-muted-foreground">Kick Stream Clipper</span>
              <span className="block text-muted-foreground">Podcast to Reels</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
