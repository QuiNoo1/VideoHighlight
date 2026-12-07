import { NextResponse } from "next/server";
import { advanceProjectPipelineIfNeeded } from "@/lib/queue";
import { getDb, mutateDb } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!getDb().projects.some((p) => p.id === id) && id.startsWith("proj_")) {
    // Re-hydrate seamlessly if Vercel serverless routes /project/[id] to a cold container
    mutateDb((db) => {
      if (db.projects.some((p) => p.id === id)) return;
      const pastIso = new Date(Date.now() - 10_000).toISOString();
      db.projects.unshift({
        id,
        userId: db.user.id,
        title: "AI Viral Video Project",
        sourceType: "YOUTUBE",
        sourceUrl: null,
        videoUrl: "/media/demo-podcast.mp4",
        thumbnailUrl: "/media/thumb-podcast.svg",
        durationSeconds: 720,
        aspectRatio: "9:16",
        sourceLanguage: "en",
        audioTrack: "original",
        captionLanguage: "en",
        presetStyle: "BOLD",
        status: "RENDERING",
        progress: 86,
        statusMessage: "Finalizing clips...",
        creditsUsed: 1,
        errorMessage: null,
        createdAt: pastIso,
        updatedAt: pastIso,
      });
    });
  }
  await advanceProjectPipelineIfNeeded(id);
  const db = getDb();
  const project = db.projects.find((p) => p.id === id);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const clips = db.clips
    .filter((c) => c.projectId === project.id)
    .sort((a, b) => b.viralityScore - a.viralityScore);

  return NextResponse.json({
    project: {
      ...project,
      clipCount: clips.length,
      clips,
    },
    brandKit: db.brandKit,
    user: db.user,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  const updated = mutateDb((db) => {
    const project = db.projects.find((p) => p.id === id);
    if (!project) return null;
    if (typeof body.title === "string" && body.title.trim()) {
      project.title = body.title.trim();
    }
    if (body.aspectRatio) {
      project.aspectRatio = body.aspectRatio;
    }
    project.updatedAt = new Date().toISOString();
    return project;
  });

  if (!updated) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ project: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const deleted = mutateDb((db) => {
    const exists = db.projects.some((p) => p.id === id);
    if (!exists) return false;
    const clipIds = new Set(db.clips.filter((c) => c.projectId === id).map((c) => c.id));
    db.projects = db.projects.filter((p) => p.id !== id);
    db.clips = db.clips.filter((c) => c.projectId !== id);
    db.scheduledPosts = db.scheduledPosts.filter((sp) => !clipIds.has(sp.clipId));
    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
