import { NextResponse } from "next/server";
import { getDb, mutateDb } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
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
