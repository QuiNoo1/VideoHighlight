import type { CaptionTemplate, PlanTier, SocialPlatform } from "@/types";

export const CAPTION_TEMPLATES: {
  id: CaptionTemplate;
  name: string;
  description: string;
  previewClass: string;
}[] = [
  {
    id: "BOLD",
    name: "Bold Viral",
    description: "High-impact uppercase Hormozi pop with active word bounce",
    previewClass: "font-black uppercase tracking-tight text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.95)]",
  },
  {
    id: "BOX",
    name: "Highlighter Box",
    description: "Punchy pill background highlighting every spoken word",
    previewClass: "font-bold text-white bg-violet-600 px-2 py-0.5 rounded-md",
  },
  {
    id: "NEON",
    name: "Cyber Neon",
    description: "Electric glow captions ideal for tech, gaming & podcasts",
    previewClass: "font-extrabold text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.9)]",
  },
  {
    id: "CLEAN",
    name: "Minimal Clean",
    description: "Refined editorial typography with subtle frosted pill",
    previewClass: "font-semibold text-white bg-black/55 px-2.5 py-0.5 rounded-full backdrop-blur-sm",
  },
  {
    id: "OFF",
    name: "Captions Off",
    description: "Hide burned-in captions on the video canvas",
    previewClass: "text-slate-400 italic text-xs",
  },
];

export const LANGUAGES = [
  { code: "en", bcp47: "en-US", label: "English (US)", flag: "🇺🇸" },
  { code: "vi", bcp47: "vi-VN", label: "Tiếng Việt", flag: "🇻🇳" },
  { code: "es", bcp47: "es-ES", label: "Spanish", flag: "🇪🇸" },
  { code: "fr", bcp47: "fr-FR", label: "French", flag: "🇫🇷" },
  { code: "de", bcp47: "de-DE", label: "German", flag: "🇩🇪" },
  { code: "pt", bcp47: "pt-BR", label: "Portuguese", flag: "🇧🇷" },
  { code: "ja", bcp47: "ja-JP", label: "Japanese", flag: "🇯🇵" },
  { code: "ko", bcp47: "ko-KR", label: "Korean", flag: "🇰🇷" },
  { code: "zh", bcp47: "zh-CN", label: "Chinese (Mandarin)", flag: "🇨🇳" },
  { code: "hi", bcp47: "hi-IN", label: "Hindi", flag: "🇮🇳" },
  { code: "ar", bcp47: "ar-SA", label: "Arabic", flag: "🇸🇦" },
  { code: "it", bcp47: "it-IT", label: "Italian", flag: "🇮🇹" },
];

export const DUBBING_VOICE_PRESETS = [
  { id: "nova", name: "Nova (Female · Clear Studio)", pitch: 1.04, preferGender: "female" },
  { id: "onyx", name: "Onyx (Male · Deep Narrator)", pitch: 0.9, preferGender: "male" },
  { id: "alloy", name: "Alloy (Neutral · Balanced)", pitch: 1.0, preferGender: "neutral" },
  { id: "shimmer", name: "Shimmer (Female · Energetic)", pitch: 1.1, preferGender: "female" },
  { id: "echo", name: "Echo (Male · Podcast Host)", pitch: 0.95, preferGender: "male" },
];

export const GAMEPLAY_LIBRARY = [
  {
    id: "subway-parkour",
    name: "Neon Subway Parkour",
    category: "High Retention",
    videoUrl: "/media/gameplay-parkour.mp4",
    accent: "from-violet-600 via-fuchsia-500 to-cyan-400",
  },
  {
    id: "satisfying-sand",
    name: "Kinetic Sand ASMR",
    category: "Satisfying",
    videoUrl: "/media/gameplay-sand.mp4",
    accent: "from-amber-400 via-rose-500 to-purple-600",
  },
  {
    id: "drift-racing",
    name: "Cyber Drift Circuit",
    category: "Action",
    videoUrl: "/media/gameplay-racing.mp4",
    accent: "from-cyan-500 via-blue-600 to-indigo-700",
  },
  {
    id: "sky-dropper",
    name: "Voxel Sky Dropper",
    category: "Gaming",
    videoUrl: "/media/gameplay-parkour.mp4",
    accent: "from-emerald-400 via-teal-500 to-sky-600",
  },
];

export const MUSIC_LIBRARY = [
  {
    id: "none",
    name: "No Background Music",
    mood: "Original speech only",
    bpm: 0,
    freq: 0,
  },
  {
    id: "lofi-focus",
    name: "Midnight Lo-Fi Pulse",
    mood: "Chill • Podcast",
    bpm: 84,
    freq: 220,
  },
  {
    id: "upbeat-tech",
    name: "Silicon Momentum",
    mood: "Tech • Startup",
    bpm: 118,
    freq: 293.66,
  },
  {
    id: "cinematic-tension",
    name: "Viral Hook Tension",
    mood: "Storytelling • Drama",
    bpm: 96,
    freq: 196,
  },
  {
    id: "phonk-energy",
    name: "Hyperdrive Phonk",
    mood: "Gaming • High Energy",
    bpm: 132,
    freq: 164.81,
  },
  {
    id: "acoustic-chill",
    name: "Creator Acoustic Flow",
    mood: "Lifestyle • Vlog",
    bpm: 102,
    freq: 261.63,
  },
];

export const BRAND_FONTS = [
  "Plus Jakarta Sans",
  "Inter",
  "Montserrat",
  "Space Grotesk",
  "Bebas Neue",
  "Poppins",
];

export const SOCIAL_PLATFORMS: {
  id: SocialPlatform;
  name: string;
  shortName: string;
  color: string;
  bgClass: string;
  maxChars: number;
}[] = [
  {
    id: "TIKTOK",
    name: "TikTok",
    shortName: "TikTok",
    color: "#fe2c55",
    bgClass: "bg-pink-500/15 text-pink-400 border-pink-500/30",
    maxChars: 2200,
  },
  {
    id: "YOUTUBE_SHORTS",
    name: "YouTube Shorts",
    shortName: "YT Shorts",
    color: "#ff0000",
    bgClass: "bg-red-500/15 text-red-400 border-red-500/30",
    maxChars: 100,
  },
  {
    id: "INSTAGRAM_REELS",
    name: "Instagram Reels",
    shortName: "IG Reels",
    color: "#e1306c",
    bgClass: "bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30",
    maxChars: 2200,
  },
  {
    id: "X",
    name: "X (Twitter)",
    shortName: "X",
    color: "#38bdf8",
    bgClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    maxChars: 280,
  },
];

export interface PricingPlan {
  tier: PlanTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number; // per month billed yearly (60% off)
  credits: number;
  popular?: boolean;
  features: string[];
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    tier: "PRO",
    name: "Pro",
    tagline: "For solo creators turning podcasts & videos into daily Shorts",
    monthlyPrice: 29,
    yearlyPrice: 12,
    credits: 30,
    features: [
      "30 video credits / month (up to 20 mins each)",
      "AI Viral Moment Detection & Virality Score",
      "AI Face Tracking & 9:16 Active Speaker Crop",
      "Word-by-word Auto Captions in 50+ languages",
      "1080p HD MP4 exports without watermark",
      "Social Calendar scheduling (4 platforms)",
    ],
  },
  {
    tier: "EXPERT",
    name: "Expert",
    tagline: "For growing channels, coaches & high-output creators",
    monthlyPrice: 79,
    yearlyPrice: 32,
    credits: 100,
    popular: true,
    features: [
      "100 video credits / month (up to 60 mins each)",
      "Everything in Pro + Batch Style Editing",
      "AI Caption Translation (50+ languages)",
      "Split-Screen Gameplay & B-Roll Auto Zoom",
      "Custom Brand Kits (Logo, Fonts & Colors)",
      "Auto-Ducking Royalty-Free Music Library",
      "Priority GPU rendering queue",
    ],
  },
  {
    tier: "BUSINESS",
    name: "Business",
    tagline: "For agencies, media teams & multi-channel networks",
    monthlyPrice: 199,
    yearlyPrice: 79,
    credits: 350,
    features: [
      "350 video credits / month (up to 3 hrs each)",
      "Everything in Expert + Unlimited Brand Kits",
      "Multi-seat team workspace & shared calendar",
      "4K 60fps Master MP4 exports & API webhooks",
      "Dedicated Cloudflare R2 storage retention",
      "Dedicated onboarding & SLA priority support",
    ],
  },
];
