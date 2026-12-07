export type PlanTier = "FREE" | "PRO" | "EXPERT" | "BUSINESS";
export type BillingInterval = "MONTHLY" | "YEARLY";
export type ProjectSourceType = "UPLOAD" | "YOUTUBE" | "TWITCH";
export type ProjectStatus =
  | "QUEUED"
  | "TRANSCRIBING"
  | "FINDING_VIRAL_MOMENTS"
  | "RENDERING"
  | "READY"
  | "FAILED";

export type AspectRatio = "9:16" | "1:1" | "16:9";
export type CaptionTemplate = "BOLD" | "BOX" | "NEON" | "CLEAN" | "OFF";
export type SocialPlatform = "TIKTOK" | "YOUTUBE_SHORTS" | "INSTAGRAM_REELS" | "X";
export type ScheduledPostStatus = "SCHEDULED" | "PUBLISHING" | "PUBLISHED" | "FAILED";
export type CreditTransactionType =
  | "SUBSCRIPTION_GRANT"
  | "PROJECT_INGEST"
  | "HD_EXPORT"
  | "TOP_UP"
  | "REFUND";

export interface TranscriptWord {
  id: string;
  word: string;
  start: number; // seconds relative to clip start (0..duration)
  end: number;
}

export interface DubbingSegment {
  index: number;
  start: number;
  end: number;
  text: string;
  audioDataUrl: string | null;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  planTier: PlanTier;
  billingInterval: BillingInterval;
  credits: number;
  monthlyCreditLimit: number;
  stripeCustomerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BrandKitRecord {
  id: string;
  userId: string;
  name: string;
  logoUrl: string | null;
  watermarkText: string;
  watermarkPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  watermarkOpacity: number;
  fontFamily: string;
  primaryColor: string;
  secondaryColor: string;
  captionAccent: string;
  isDefault: boolean;
  updatedAt: string;
}

export interface SocialAccountRecord {
  id: string;
  userId: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  connected: boolean;
  followersLabel?: string;
  connectedAt: string | null;
}

export interface ClipRecord {
  id: string;
  projectId: string;
  title: string;
  viralityScore: number;
  viralityReason: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  videoUrl: string;
  exportedUrl: string | null;
  thumbnailUrl: string;
  transcriptWords: TranscriptWord[];
  transcriptSource?: "youtube" | "ai" | "manual";
  captionLanguage: string;
  translatedWords: Record<string, TranscriptWord[]>;
  captionTemplate: CaptionTemplate;
  wordByWordHighlight: boolean;
  hookTitle: string;
  hookCta: string;
  showHookBanner: boolean;
  hookPosition: "top" | "center";
  aiFaceTracking: boolean;
  splitScreenEnabled: boolean;
  splitScreenGameplay: string;
  autoZoomTransitions: boolean;
  bRollOverlay: boolean;
  bgMusicTrack: string;
  bgMusicVolume: number;
  autoDucking: boolean;
  dubbingEnabled?: boolean;
  dubbingLanguage?: string;
  dubbingVoice?: string;
  dubbingSpeed?: number;
  dubbingPitch?: number;
  dubbingOriginalVolume?: number;
  dubbingAudioUrl?: string | null;
  dubbingSegments?: DubbingSegment[];
  brandKitEnabled: boolean;
  brandKitId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  title: string;
  sourceType: ProjectSourceType;
  sourceUrl: string | null;
  videoUrl: string;
  thumbnailUrl: string;
  durationSeconds: number;
  aspectRatio: AspectRatio;
  sourceLanguage: string;
  audioTrack: string;
  captionLanguage: string;
  presetStyle: CaptionTemplate;
  status: ProjectStatus;
  progress: number;
  statusMessage: string;
  creditsUsed: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  clipCount?: number;
  clips?: ClipRecord[];
}

export interface ScheduledPostRecord {
  id: string;
  userId: string;
  clipId: string;
  clipTitle?: string;
  projectTitle?: string;
  clipThumbnail?: string;
  platform: SocialPlatform;
  scheduledFor: string; // ISO string
  caption: string;
  hashtags: string[];
  status: ScheduledPostStatus;
  publishedUrl: string | null;
  createdAt: string;
}

export interface CreditTransactionRecord {
  id: string;
  userId: string;
  amount: number;
  balanceAfter: number;
  type: CreditTransactionType;
  description: string;
  projectId: string | null;
  stripeRef: string | null;
  createdAt: string;
}

export interface SystemCapabilities {
  database: "postgres" | "local-json";
  ai: "openai" | "gemini" | "demo";
  queue: "redis-bullmq" | "in-memory-async";
  storage: "s3-r2" | "local-fs";
  stripe: "live" | "demo";
  ffmpeg: boolean;
}
