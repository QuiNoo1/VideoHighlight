import { NextResponse } from "next/server";
import { advanceProjectPipelineIfNeeded } from "@/lib/queue";
import { resolveRuntimeApiKeys } from "@/lib/server-keys";
import { getDb, mutateDb } from "@/lib/store";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { AspectRatio, CaptionTemplate, ProjectSourceType } from "@/types";

export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);

  // Serverless cold-start resilience: if Vercel routed this poll to a fresh Lambda
  // container whose /tmp does not yet hold this in-flight project, re-hydrate it.
  if (!getDb().projects.some((p) => p.id === id)) {
    const title = searchParams.get("title");
    const createdAt = searchParams.get("createdAt");
    if (title && createdAt) {
      mutateDb((db) => {
        if (db.projects.some((p) => p.id === id)) return;
        const srcUrl = searchParams.get("sourceUrl") || null;
        const ytId = extractYouTubeVideoId(srcUrl);
        db.projects.unshift({
          id,
          userId: db.user.id,
          title,
          sourceType: (searchParams.get("sourceType") as ProjectSourceType) || "YOUTUBE",
          sourceUrl: srcUrl,
          videoUrl: "/media/demo-podcast.mp4",
          thumbnailUrl: ytId
            ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
            : "/media/thumb-podcast.svg",
          durationSeconds: 720,
          aspectRatio: (searchParams.get("aspectRatio") as AspectRatio) || "9:16",
          sourceLanguage: "en",
          audioTrack: "original",
          captionLanguage: "en",
          presetStyle: (searchParams.get("presetStyle") as CaptionTemplate) || "BOLD",
          status: "QUEUED",
          progress: 12,
          statusMessage: "Resuming AI pipeline...",
          creditsUsed: 1,
          errorMessage: null,
          createdAt,
          updatedAt: new Date().toISOString(),
        });
      });
    }
  }

  await advanceProjectPipelineIfNeeded(id, resolveRuntimeApiKeys(request));
  const db = getDb();
  const project = db.projects.find((p) => p.id === id);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const clipCount = db.clips.filter((c) => c.projectId === project.id).length;

  return NextResponse.json({
    id: project.id,
    status: project.status,
    progress: project.progress,
    statusMessage: project.statusMessage,
    errorMessage: project.errorMessage,
    clipCount,
    updatedAt: project.updatedAt,
  });
}
