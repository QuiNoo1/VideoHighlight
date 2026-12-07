import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";
import type { ClipRecord } from "@/types";

const EDITABLE_KEYS: (keyof ClipRecord)[] = [
  "title",
  "startSeconds",
  "endSeconds",
  "durationSeconds",
  "transcriptWords",
  "captionLanguage",
  "translatedWords",
  "captionTemplate",
  "wordByWordHighlight",
  "hookTitle",
  "hookCta",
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
  "dubbingPitch",
  "dubbingOriginalVolume",
  "dubbingAudioUrl",
  "brandKitEnabled",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  const updated = mutateDb((db) => {
    const clip = db.clips.find((c) => c.id === id);
    if (!clip) return null;

    for (const key of EDITABLE_KEYS) {
      if (body[key] !== undefined) {
        (clip as unknown as Record<string, unknown>)[key] = body[key];
      }
    }

    if (typeof body.startSeconds === "number" || typeof body.endSeconds === "number") {
      clip.durationSeconds = Math.max(
        3,
        Number((clip.endSeconds - clip.startSeconds).toFixed(1))
      );
    }

    clip.updatedAt = new Date().toISOString();
    return clip;
  });

  if (!updated) {
    return NextResponse.json({ error: "Clip not found" }, { status: 404 });
  }

  return NextResponse.json({ clip: updated });
}
