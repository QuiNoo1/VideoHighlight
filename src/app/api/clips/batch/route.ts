import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clipIds, patch } = body as {
      clipIds?: string[];
      patch?: Record<string, unknown>;
    };

    if (!Array.isArray(clipIds) || clipIds.length === 0 || !patch) {
      return NextResponse.json(
        { error: "Provide clipIds and style patch payload." },
        { status: 400 }
      );
    }

    const allowedBatchKeys = new Set([
      "captionTemplate",
      "wordByWordHighlight",
      "showHookBanner",
      "hookPosition",
      "aiFaceTracking",
      "splitScreenEnabled",
      "splitScreenGameplay",
      "autoZoomTransitions",
      "bRollOverlay",
      "bgMusicTrack",
      "bgMusicVolume",
      "autoDucking",
      "dubbingEnabled",
      "dubbingLanguage",
      "dubbingVoice",
      "dubbingSpeed",
      "dubbingOriginalVolume",
      "brandKitEnabled",
    ]);

    const updatedClips = mutateDb((db) => {
      const targetSet = new Set(clipIds);
      const now = new Date().toISOString();
      const affected = [];

      for (const clip of db.clips) {
        if (!targetSet.has(clip.id)) continue;
        for (const [k, v] of Object.entries(patch)) {
          if (allowedBatchKeys.has(k) && v !== undefined) {
            (clip as unknown as Record<string, unknown>)[k] = v;
          }
        }
        clip.updatedAt = now;
        affected.push(clip);
      }
      return affected;
    });

    return NextResponse.json({
      updatedCount: updatedClips.length,
      clips: updatedClips,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Batch edit failed" },
      { status: 500 }
    );
  }
}
