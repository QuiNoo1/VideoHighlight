import { execSync } from "child_process";
import type { SystemCapabilities } from "@/types";

let cachedFfmpeg: boolean | null = null;

export function hasFfmpegBinary(): boolean {
  if (cachedFfmpeg !== null) return cachedFfmpeg;
  try {
    const bin = process.env.FFMPEG_PATH || "ffmpeg";
    execSync(`${bin} -version`, { stdio: "ignore", timeout: 2500 });
    cachedFfmpeg = true;
  } catch {
    cachedFfmpeg = false;
  }
  return cachedFfmpeg;
}

export const env = {
  databaseUrl: process.env.DATABASE_URL?.trim() || "",
  openAiApiKey: process.env.OPENAI_API_KEY?.trim() || "",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  redisUrl: process.env.REDIS_URL?.trim() || "",
  s3Bucket: process.env.S3_BUCKET?.trim() || "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY?.trim() || "",
  appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  ffmpegPath: process.env.FFMPEG_PATH?.trim() || "ffmpeg",
  ytdlpPath: process.env.YTDLP_PATH?.trim() || "yt-dlp",
};

export function getSystemCapabilities(): SystemCapabilities {
  return {
    database: env.databaseUrl ? "postgres" : "local-json",
    ai: env.openAiApiKey ? "openai" : env.geminiApiKey ? "gemini" : "demo",
    queue: env.redisUrl ? "redis-bullmq" : "in-memory-async",
    storage: env.s3Bucket ? "s3-r2" : "local-fs",
    stripe: env.stripeSecretKey ? "live" : "demo",
    ffmpeg: hasFfmpegBinary(),
  };
}
