import { NextResponse } from "next/server";
import { exportClipToMp4 } from "@/lib/pipeline/media";
import { getDb, mutateDb } from "@/lib/store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const clip = db.clips.find((c) => c.id === id);
  if (!clip) {
    return NextResponse.json({ error: "Clip not found" }, { status: 404 });
  }
  const project = db.projects.find((p) => p.id === clip.projectId);

  const exportResult = await exportClipToMp4({
    clip,
    aspectRatio: project?.aspectRatio || "9:16",
    brandKit: clip.brandKitEnabled ? db.brandKit : null,
  });

  mutateDb((state) => {
    const target = state.clips.find((c) => c.id === id);
    if (target) {
      target.exportedUrl = exportResult.exportedUrl;
      target.updatedAt = new Date().toISOString();
    }
  });

  return NextResponse.json({
    ...exportResult,
    clipId: clip.id,
    resolution:
      project?.aspectRatio === "1:1"
        ? "1080×1080 (1:1 HD)"
        : project?.aspectRatio === "16:9"
          ? "1920×1080 (16:9 HD)"
          : "1080×1920 (9:16 Vertical HD)",
  });
}
