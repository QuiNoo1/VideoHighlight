import fs from "fs";
import os from "os";
import path from "path";
import type {
  BrandKitRecord,
  ClipRecord,
  CreditTransactionRecord,
  ProjectRecord,
  ScheduledPostRecord,
  SocialAccountRecord,
  TranscriptWord,
  UserRecord,
} from "@/types";

export interface LocalDatabase {
  user: UserRecord;
  brandKit: BrandKitRecord;
  socialAccounts: SocialAccountRecord[];
  projects: ProjectRecord[];
  clips: ClipRecord[];
  scheduledPosts: ScheduledPostRecord[];
  creditTransactions: CreditTransactionRecord[];
}

export const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "ssemble-ai-data")
  : path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function makeSeedWords(sentence: string, duration: number): TranscriptWord[] {
  const tokens = sentence.split(/\s+/).filter(Boolean);
  const step = (duration - 0.5) / Math.max(1, tokens.length);
  return tokens.map((word, i) => ({
    id: `sw_${i}`,
    word,
    start: Number((0.2 + i * step).toFixed(2)),
    end: Number((0.2 + (i + 0.92) * step).toFixed(2)),
  }));
}

function createSeedDatabase(): LocalDatabase {
  const now = new Date();
  const isoAgo = (hours: number) => new Date(now.getTime() - hours * 3600_000).toISOString();
  const isoFuture = (days: number, hour: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };

  const userId = "usr_demo_alex";
  const brandKitId = "bk_default_studio";
  const proj1Id = "proj_ai_podcast_42";
  const proj2Id = "proj_solo_saas_50k";

  const clips: ClipRecord[] = [
    {
      id: "clip_viral_01",
      projectId: proj1Id,
      title: "Why Timeline Video Editors Are Becoming Obsolete",
      viralityScore: 96,
      viralityReason:
        "Bold industry prediction in the first 2 seconds triggers immediate debate in comments and 78% average watch-through.",
      startSeconds: 42,
      endSeconds: 66,
      durationSeconds: 24,
      videoUrl: "/media/demo-podcast.mp4",
      exportedUrl: null,
      thumbnailUrl: "/media/thumb-podcast.svg",
      transcriptWords: makeSeedWords(
        "Nobody wants to spend four hours scrubbing a timeline just to post a thirty second clip. Watch what happens when AI finds the exact viral peak, locks onto the speaker's face, and burns animated captions word by word. You go from one podcast to fifteen Shorts in two minutes flat.",
        24
      ),
      captionLanguage: "en",
      translatedWords: {},
      captionTemplate: "BOLD",
      wordByWordHighlight: true,
      hookTitle: "Stop Editing Shorts on Timelines in 2026",
      hookCta: "Save this workflow for later",
      showHookBanner: true,
      hookPosition: "top",
      aiFaceTracking: true,
      splitScreenEnabled: false,
      splitScreenGameplay: "subway-parkour",
      autoZoomTransitions: true,
      bRollOverlay: false,
      bgMusicTrack: "upbeat-tech",
      bgMusicVolume: 0.25,
      autoDucking: true,
      brandKitEnabled: true,
      brandKitId,
      createdAt: isoAgo(5),
      updatedAt: isoAgo(5),
    },
    {
      id: "clip_viral_02",
      projectId: proj1Id,
      title: "The 3-Second Hook Formula That Doubled Retention",
      viralityScore: 92,
      viralityReason:
        "Concrete retention benchmark + visual proof framing makes this clip highly saveable for creators and marketers.",
      startSeconds: 194,
      endSeconds: 216,
      durationSeconds: 22,
      videoUrl: "/media/demo-podcast.mp4",
      exportedUrl: null,
      thumbnailUrl: "/media/thumb-podcast.svg",
      transcriptWords: makeSeedWords(
        "Look at your analytics right now. Eighty percent of viewers swipe away before second three because the first frame looks slow. Put a curiosity hook banner at the top, cut every breath pause, and highlight power words in neon yellow. That alone took our average clip from four thousand to half a million views.",
        22
      ),
      captionLanguage: "en",
      translatedWords: {},
      captionTemplate: "BOX",
      wordByWordHighlight: true,
      hookTitle: "The 3-Second Hook That 10x'd Our Views",
      hookCta: "Follow for Part 2 tomorrow",
      showHookBanner: true,
      hookPosition: "top",
      aiFaceTracking: true,
      splitScreenEnabled: true,
      splitScreenGameplay: "subway-parkour",
      autoZoomTransitions: true,
      bRollOverlay: true,
      bgMusicTrack: "cinematic-tension",
      bgMusicVolume: 0.22,
      autoDucking: true,
      brandKitEnabled: true,
      brandKitId,
      createdAt: isoAgo(5),
      updatedAt: isoAgo(5),
    },
    {
      id: "clip_viral_03",
      projectId: proj1Id,
      title: "Translating Shorts Into Spanish & Japanese = Free Growth",
      viralityScore: 87,
      viralityReason:
        "Untapped international distribution hack with clear ROI that sparks shares among YouTube creators.",
      startSeconds: 418,
      endSeconds: 438,
      durationSeconds: 20,
      videoUrl: "/media/demo-podcast.mp4",
      exportedUrl: null,
      thumbnailUrl: "/media/thumb-podcast.svg",
      transcriptWords: makeSeedWords(
        "Most English creators fight over the exact same audience while Spanish, Portuguese, and Japanese feeds have half the competition. One click translates your captions with frame-accurate timing so your best ideas travel worldwide while you sleep.",
        20
      ),
      captionLanguage: "en",
      translatedWords: {},
      captionTemplate: "NEON",
      wordByWordHighlight: true,
      hookTitle: "1-Click Global Reach Nobody Uses Yet",
      hookCta: "Comment 'GLOBAL' for the setup",
      showHookBanner: true,
      hookPosition: "top",
      aiFaceTracking: true,
      splitScreenEnabled: false,
      splitScreenGameplay: "drift-racing",
      autoZoomTransitions: false,
      bRollOverlay: false,
      bgMusicTrack: "lofi-focus",
      bgMusicVolume: 0.2,
      autoDucking: true,
      brandKitEnabled: true,
      brandKitId,
      createdAt: isoAgo(5),
      updatedAt: isoAgo(5),
    },
    {
      id: "clip_viral_04",
      projectId: proj1Id,
      title: "Why Consistent Distribution Beats Viral Luck",
      viralityScore: 81,
      viralityReason:
        "Quotable punchline with clean emotional arc, ideal for X video posts and LinkedIn cross-posting.",
      startSeconds: 610,
      endSeconds: 630,
      durationSeconds: 20,
      videoUrl: "/media/demo-podcast.mp4",
      exportedUrl: null,
      thumbnailUrl: "/media/thumb-podcast.svg",
      transcriptWords: makeSeedWords(
        "Going viral once is luck. Showing up every single day across TikTok, Shorts, and Reels with zero editing friction is a system. Schedule your entire month on Sunday afternoon and spend the rest of the week actually creating.",
        20
      ),
      captionLanguage: "en",
      translatedWords: {},
      captionTemplate: "CLEAN",
      wordByWordHighlight: true,
      hookTitle: "Systems Beat Viral Luck Every Time",
      hookCta: "Share with a creator who needs this",
      showHookBanner: true,
      hookPosition: "top",
      aiFaceTracking: true,
      splitScreenEnabled: false,
      splitScreenGameplay: "satisfying-sand",
      autoZoomTransitions: true,
      bRollOverlay: false,
      bgMusicTrack: "acoustic-chill",
      bgMusicVolume: 0.18,
      autoDucking: true,
      brandKitEnabled: true,
      brandKitId,
      createdAt: isoAgo(5),
      updatedAt: isoAgo(5),
    },
    {
      id: "clip_saas_01",
      projectId: proj2Id,
      title: "How I Got My First 100 Paying SaaS Customers From Shorts",
      viralityScore: 94,
      viralityReason:
        "Specific revenue + customer milestone in opening second creates massive founder curiosity and saves.",
      startSeconds: 28,
      endSeconds: 50,
      durationSeconds: 22,
      videoUrl: "/media/demo-founder.mp4",
      exportedUrl: null,
      thumbnailUrl: "/media/thumb-founder.svg",
      transcriptWords: makeSeedWords(
        "We spent zero dollars on paid ads to reach fifty thousand in monthly recurring revenue. Every week I recorded one twenty minute Loom teardown of real customer problems, ran it through AI clipping, and posted two vertical videos a day with a simple call to action.",
        22
      ),
      captionLanguage: "en",
      translatedWords: {},
      captionTemplate: "BOLD",
      wordByWordHighlight: true,
      hookTitle: "$0 Ad Spend -> $50K MRR Using Short Clips",
      hookCta: "Follow for the full SaaS playbook",
      showHookBanner: true,
      hookPosition: "top",
      aiFaceTracking: true,
      splitScreenEnabled: false,
      splitScreenGameplay: "drift-racing",
      autoZoomTransitions: true,
      bRollOverlay: false,
      bgMusicTrack: "upbeat-tech",
      bgMusicVolume: 0.24,
      autoDucking: true,
      brandKitEnabled: true,
      brandKitId,
      createdAt: isoAgo(26),
      updatedAt: isoAgo(26),
    },
    {
      id: "clip_saas_02",
      projectId: proj2Id,
      title: "The Pricing Page Mistake Costing You 40% Conversions",
      viralityScore: 88,
      viralityReason:
        "Direct revenue-leak hook paired with an immediately actionable SaaS pricing fix.",
      startSeconds: 185,
      endSeconds: 205,
      durationSeconds: 20,
      videoUrl: "/media/demo-founder.mp4",
      exportedUrl: null,
      thumbnailUrl: "/media/thumb-founder.svg",
      transcriptWords: makeSeedWords(
        "If your annual billing toggle defaults to monthly, you are leaving forty percent of cash flow on the table. Anchor the yearly savings clearly, show credit value in plain English, and let users test the product before asking for a credit card.",
        20
      ),
      captionLanguage: "en",
      translatedWords: {},
      captionTemplate: "BOX",
      wordByWordHighlight: true,
      hookTitle: "Fix This 1 Pricing Page Leak Today",
      hookCta: "Bookmark this for your next launch",
      showHookBanner: true,
      hookPosition: "top",
      aiFaceTracking: true,
      splitScreenEnabled: false,
      splitScreenGameplay: "satisfying-sand",
      autoZoomTransitions: true,
      bRollOverlay: false,
      bgMusicTrack: "lofi-focus",
      bgMusicVolume: 0.2,
      autoDucking: true,
      brandKitEnabled: true,
      brandKitId,
      createdAt: isoAgo(26),
      updatedAt: isoAgo(26),
    },
  ];

  const projects: ProjectRecord[] = [
    {
      id: proj1Id,
      userId,
      title: "How AI Agents Are Replacing Manual Video Editing (Podcast Ep. 42)",
      sourceType: "YOUTUBE",
      sourceUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      videoUrl: "/media/demo-podcast.mp4",
      thumbnailUrl: "/media/thumb-podcast.svg",
      durationSeconds: 1140,
      aspectRatio: "9:16",
      sourceLanguage: "en",
      audioTrack: "original",
      captionLanguage: "en",
      presetStyle: "BOLD",
      status: "READY",
      progress: 100,
      statusMessage: "4 viral clips ready to edit & schedule",
      creditsUsed: 1,
      errorMessage: null,
      createdAt: isoAgo(5),
      updatedAt: isoAgo(5),
    },
    {
      id: proj2Id,
      userId,
      title: "Building a $50K/mo Solo SaaS in 30 Days — Full Breakdown",
      sourceType: "UPLOAD",
      sourceUrl: null,
      videoUrl: "/media/demo-founder.mp4",
      thumbnailUrl: "/media/thumb-founder.svg",
      durationSeconds: 890,
      aspectRatio: "9:16",
      sourceLanguage: "en",
      audioTrack: "original",
      captionLanguage: "en",
      presetStyle: "BOX",
      status: "READY",
      progress: 100,
      statusMessage: "2 viral clips ready to edit & schedule",
      creditsUsed: 1,
      errorMessage: null,
      createdAt: isoAgo(26),
      updatedAt: isoAgo(26),
    },
  ];

  const scheduledPosts: ScheduledPostRecord[] = [
    {
      id: "post_01",
      userId,
      clipId: "clip_viral_01",
      platform: "TIKTOK",
      scheduledFor: isoFuture(1, 18),
      caption:
        "Stop editing Shorts on timelines in 2026 👀 1 podcast -> 15 viral clips in 2 minutes flat.",
      hashtags: ["aitools", "videoediting", "contentcreator", "tiktokgrowth"],
      status: "SCHEDULED",
      publishedUrl: null,
      createdAt: isoAgo(3),
    },
    {
      id: "post_02",
      userId,
      clipId: "clip_viral_02",
      platform: "YOUTUBE_SHORTS",
      scheduledFor: isoFuture(2, 15),
      caption: "The 3-Second Hook That 10x'd Our Retention Curve 🚀",
      hashtags: ["shorts", "youtubegrowth", "creator"],
      status: "SCHEDULED",
      publishedUrl: null,
      createdAt: isoAgo(2),
    },
    {
      id: "post_03",
      userId,
      clipId: "clip_saas_01",
      platform: "X",
      scheduledFor: isoFuture(4, 11),
      caption: "$0 ad spend -> $50K MRR using daily AI-repurposed short videos. Full breakdown inside.",
      hashtags: ["buildinpublic", "SaaS", "AI"],
      status: "SCHEDULED",
      publishedUrl: null,
      createdAt: isoAgo(1),
    },
    {
      id: "post_04",
      userId,
      clipId: "clip_viral_03",
      platform: "INSTAGRAM_REELS",
      scheduledFor: isoFuture(0, 19),
      caption: "1-click caption translation unlocked 3 new countries for our channel 🌍",
      hashtags: ["reelsstrategy", "creatortips", "aivideo"],
      status: "SCHEDULED",
      publishedUrl: null,
      createdAt: isoAgo(4),
    },
  ];

  const creditTransactions: CreditTransactionRecord[] = [
    {
      id: "tx_03",
      userId,
      amount: -1,
      balanceAfter: 28,
      type: "PROJECT_INGEST",
      description: "Processed: How AI Agents Are Replacing Manual Video Editing",
      projectId: proj1Id,
      stripeRef: null,
      createdAt: isoAgo(5),
    },
    {
      id: "tx_02",
      userId,
      amount: -1,
      balanceAfter: 29,
      type: "PROJECT_INGEST",
      description: "Processed: Building a $50K/mo Solo SaaS in 30 Days",
      projectId: proj2Id,
      stripeRef: null,
      createdAt: isoAgo(26),
    },
    {
      id: "tx_01",
      userId,
      amount: 30,
      balanceAfter: 30,
      type: "SUBSCRIPTION_GRANT",
      description: "Pro Plan Monthly Credit Allowance",
      projectId: null,
      stripeRef: "in_demo_pro_001",
      createdAt: isoAgo(120),
    },
  ];

  return {
    user: {
      id: userId,
      email: "alex@ssemble.studio",
      name: "Alex Rivera",
      avatarUrl: null,
      planTier: "PRO",
      billingInterval: "YEARLY",
      credits: 28,
      monthlyCreditLimit: 30,
      stripeCustomerId: "cus_demo_ssemble",
      createdAt: isoAgo(240),
      updatedAt: isoAgo(5),
    },
    brandKit: {
      id: brandKitId,
      userId,
      name: "Ssemble Creator Kit",
      logoUrl: null,
      watermarkText: "@alexrivera.ai",
      watermarkPosition: "top-right",
      watermarkOpacity: 0.85,
      fontFamily: "Plus Jakarta Sans",
      primaryColor: "#7C3AED",
      secondaryColor: "#06B6D4",
      captionAccent: "#FACC15",
      isDefault: true,
      updatedAt: isoAgo(12),
    },
    socialAccounts: [
      {
        id: "sa_tiktok",
        userId,
        platform: "TIKTOK",
        handle: "@alexrivera.ai",
        displayName: "Alex Rivera AI",
        connected: true,
        followersLabel: "148.2K followers",
        connectedAt: isoAgo(96),
      },
      {
        id: "sa_youtube",
        userId,
        platform: "YOUTUBE_SHORTS",
        handle: "@AlexRiveraStudio",
        displayName: "Alex Rivera Studio",
        connected: true,
        followersLabel: "89.4K subscribers",
        connectedAt: isoAgo(96),
      },
      {
        id: "sa_instagram",
        userId,
        platform: "INSTAGRAM_REELS",
        handle: "@alexrivera.reels",
        displayName: "Alex Rivera",
        connected: false,
        followersLabel: "Not connected",
        connectedAt: null,
      },
      {
        id: "sa_x",
        userId,
        platform: "X",
        handle: "@alexrivera_ai",
        displayName: "Alex Rivera",
        connected: true,
        followersLabel: "42.1K followers",
        connectedAt: isoAgo(48),
      },
    ],
    projects,
    clips,
    scheduledPosts,
    creditTransactions,
  };
}

const globalForStore = globalThis as unknown as {
  __ssembleDb?: LocalDatabase;
  __ssembleDbMtime?: number;
};

function ensureLoaded(): LocalDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const mtime = fs.statSync(DB_FILE).mtimeMs;
      if (globalForStore.__ssembleDb && globalForStore.__ssembleDbMtime === mtime) {
        return globalForStore.__ssembleDb;
      }
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (parsed && parsed.user && Array.isArray(parsed.projects)) {
        globalForStore.__ssembleDb = parsed;
        globalForStore.__ssembleDbMtime = mtime;
        return parsed;
      }
    }
  } catch {
    // Fall back to in-memory or seed below
  }

  if (globalForStore.__ssembleDb) {
    return globalForStore.__ssembleDb;
  }

  const seeded = createSeedDatabase();
  saveDb(seeded);
  return seeded;
}

export function saveDb(db: LocalDatabase): void {
  globalForStore.__ssembleDb = db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
    globalForStore.__ssembleDbMtime = fs.statSync(DB_FILE).mtimeMs;
  } catch {
    // Keep in memory if filesystem is read-only
  }
}

export function getDb(): LocalDatabase {
  return ensureLoaded();
}

export function mutateDb<T>(updater: (db: LocalDatabase) => T): T {
  const db = ensureLoaded();
  const result = updater(db);
  saveDb(db);
  return result;
}
