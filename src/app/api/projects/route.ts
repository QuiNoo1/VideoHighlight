import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSystemCapabilities } from "@/lib/env";
import { advanceAllActiveProjects, enqueueProjectProcessing } from "@/lib/queue";
import { resolveRuntimeApiKeys } from "@/lib/server-keys";
import { getDb, mutateDb, DATA_DIR } from "@/lib/store";
import { extractVideoTitleFromUrl, extractYouTubeVideoId, uid } from "@/lib/utils";
import type { AspectRatio, CaptionTemplate, ProjectRecord, ProjectSourceType } from "@/types";

async function fetchYouTubeMetadata(url: string): Promise<{ title?: string; thumbnailUrl?: string }> {
  const ytId = extractYouTubeVideoId(url);
  if (!ytId) return {};
  const fallbackThumb = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      return {
        title: typeof data.title === "string" ? data.title : undefined,
        thumbnailUrl: typeof data.thumbnail_url === "string" ? data.thumbnail_url : fallbackThumb,
      };
    }
  } catch {
    // Fallback to direct YouTube thumbnail URL
  }
  return { thumbnailUrl: fallbackThumb };
}

export async function GET(request: Request) {
  await advanceAllActiveProjects(resolveRuntimeApiKeys(request));
  const db = getDb();
  const projects = db.projects
    .map((p) => ({
      ...p,
      clipCount: db.clips.filter((c) => c.projectId === p.id).length,
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return NextResponse.json({
    projects,
    user: db.user,
    capabilities: getSystemCapabilities(),
  });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let title = "";
    let sourceType: ProjectSourceType = "YOUTUBE";
    let sourceUrl: string | null = null;
    let videoUrl = "/media/demo-podcast.mp4";
    let thumbnailUrl = "/media/thumb-upload.svg";
    let aspectRatio: AspectRatio = "9:16";
    let sourceLanguage = "en";
    let audioTrack = "original";
    let captionLanguage = "en";
    let presetStyle: CaptionTemplate = "BOLD";
    let durationSeconds = 720;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      const urlField = (formData.get("sourceUrl") as string | null)?.trim() || "";
      const titleField = (formData.get("title") as string | null)?.trim() || "";
      aspectRatio = ((formData.get("aspectRatio") as AspectRatio) || "9:16");
      sourceLanguage = (formData.get("sourceLanguage") as string) || "en";
      audioTrack = (formData.get("audioTrack") as string) || "original";
      captionLanguage = (formData.get("captionLanguage") as string) || "en";
      presetStyle = ((formData.get("presetStyle") as CaptionTemplate) || "BOLD");

      if (file && file.size > 0) {
        sourceType = "UPLOAD";
        const ext = path.extname(file.name) || ".mp4";
        const safeName = `${uid("vid")}${ext.replace(/[^a-zA-Z0-9.]/g, "")}`;
        const uploadsDir = path.join(DATA_DIR, "uploads");
        fs.mkdirSync(uploadsDir, { recursive: true });
        const buffer = Buffer.from(await file.arrayBuffer());
        fs.writeFileSync(path.join(uploadsDir, safeName), buffer);

        videoUrl = `/api/uploads/${safeName}`;
        title = titleField || file.name.replace(/\.[^/.]+$/, "");
        durationSeconds = Math.max(60, Math.min(1800, Math.round(file.size / 180_000) * 15 || 420));
      } else if (urlField) {
        sourceUrl = urlField;
        sourceType = urlField.toLowerCase().includes("twitch") ? "TWITCH" : "YOUTUBE";
        title = titleField || extractVideoTitleFromUrl(urlField);
        thumbnailUrl = "/media/thumb-podcast.svg";
      } else {
        return NextResponse.json(
          { error: "Please upload a video file or provide a valid YouTube/Twitch URL." },
          { status: 400 }
        );
      }
    } else {
      const body = await request.json();
      sourceUrl = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : null;
      if (!sourceUrl && !body.title) {
        return NextResponse.json(
          { error: "Please provide a video URL or file upload." },
          { status: 400 }
        );
      }
      sourceType =
        body.sourceType ||
        (sourceUrl?.toLowerCase().includes("twitch")
          ? "TWITCH"
          : sourceUrl
            ? "YOUTUBE"
            : "UPLOAD");
      title =
        (typeof body.title === "string" && body.title.trim()) ||
        (sourceUrl ? extractVideoTitleFromUrl(sourceUrl) : "Untitled Video Project");
      aspectRatio = (body.aspectRatio as AspectRatio) || "9:16";
      sourceLanguage = body.sourceLanguage || "en";
      audioTrack = body.audioTrack || "original";
      captionLanguage = body.captionLanguage || "en";
      presetStyle = (body.presetStyle as CaptionTemplate) || "BOLD";
      thumbnailUrl = sourceType === "UPLOAD" ? "/media/thumb-upload.svg" : "/media/thumb-podcast.svg";
    }

    // Fetch real YouTube title & thumbnail when a YouTube URL is provided
    if (sourceUrl && extractYouTubeVideoId(sourceUrl)) {
      const ytMeta = await fetchYouTubeMetadata(sourceUrl);
      if (ytMeta.thumbnailUrl) thumbnailUrl = ytMeta.thumbnailUrl;
      if (ytMeta.title && title.startsWith("YouTube Video (")) {
        title = ytMeta.title;
      }
    }

    const db = getDb();
    if (db.user.credits < 1) {
      return NextResponse.json(
        { error: "Insufficient credits. Upgrade your plan or top up credits in Settings." },
        { status: 402 }
      );
    }

    const nowIso = new Date().toISOString();
    const projectId = uid("proj");

    const project: ProjectRecord = {
      id: projectId,
      userId: db.user.id,
      title,
      sourceType,
      sourceUrl,
      videoUrl,
      thumbnailUrl,
      durationSeconds,
      aspectRatio,
      sourceLanguage,
      audioTrack,
      captionLanguage,
      presetStyle,
      status: "QUEUED",
      progress: 5,
      statusMessage: "Queued for AI transcription & viral clipping...",
      creditsUsed: 1,
      errorMessage: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const updatedUser = mutateDb((state) => {
      state.projects.unshift(project);
      state.user.credits = Math.max(0, state.user.credits - 1);
      state.user.updatedAt = nowIso;
      state.creditTransactions.unshift({
        id: uid("tx"),
        userId: state.user.id,
        amount: -1,
        balanceAfter: state.user.credits,
        type: "PROJECT_INGEST",
        description: `Processed: ${title.slice(0, 60)}`,
        projectId,
        stripeRef: null,
        createdAt: nowIso,
      });
      return state.user;
    });

    // Trigger non-blocking async processing job
    enqueueProjectProcessing(projectId);

    return NextResponse.json(
      {
        project: { ...project, clipCount: 0 },
        user: updatedUser,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create project" },
      { status: 500 }
    );
  }
}
