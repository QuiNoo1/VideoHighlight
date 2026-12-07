import { NextResponse } from "next/server";
import { getDb } from "@/lib/store";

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
