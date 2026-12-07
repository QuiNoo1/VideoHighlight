import { NextResponse } from "next/server";
import {
  generateSocialCopyWithAI,
  regenerateHookWithAI,
  translateCaptionsWithAI,
} from "@/lib/pipeline/ai";
import { getDb, mutateDb } from "@/lib/store";
import type { SocialPlatform } from "@/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const action = body.action as string;

  const db = getDb();
  const clip = db.clips.find((c) => c.id === id);
  if (!clip) {
    return NextResponse.json({ error: "Clip not found" }, { status: 404 });
  }

  const transcriptText = clip.transcriptWords.map((w) => w.word).join(" ");

  if (action === "regenerate_hook") {
    const result = await regenerateHookWithAI({
      clipTitle: clip.title,
      transcriptText,
      currentHook: clip.hookTitle,
    });

    const updated = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      target.hookTitle = result.hookTitle;
      target.hookCta = result.hookCta;
      target.showHookBanner = true;
      target.updatedAt = new Date().toISOString();
      return target;
    });

    return NextResponse.json({
      clip: updated,
      viralityTip: result.viralityTip,
    });
  }

  if (action === "translate_captions") {
    const targetLanguage = (body.targetLanguage as string) || "es";
    const translatedWords = await translateCaptionsWithAI({
      words: clip.transcriptWords,
      targetLanguage,
    });

    const updated = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      target.captionLanguage = targetLanguage;
      if (targetLanguage !== "en") {
        target.translatedWords = {
          ...(target.translatedWords || {}),
          [targetLanguage]: translatedWords,
        };
      }
      target.updatedAt = new Date().toISOString();
      return target;
    });

    return NextResponse.json({
      clip: updated,
      language: targetLanguage,
      words: translatedWords,
    });
  }

  if (action === "generate_social_copy") {
    const platform = (body.platform as SocialPlatform) || "TIKTOK";
    const copy = await generateSocialCopyWithAI({
      clipTitle: clip.title,
      hookTitle: clip.hookTitle,
      transcriptText,
      platform,
    });
    return NextResponse.json(copy);
  }

  return NextResponse.json({ error: "Unsupported AI action" }, { status: 400 });
}
