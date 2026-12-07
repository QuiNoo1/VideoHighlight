import { NextResponse } from "next/server";
import {
  generateSocialCopyWithAI,
  regenerateHookWithAI,
  translateCaptionsWithAI,
} from "@/lib/pipeline/ai";
import {
  extractViralClipsFromRealTranscript,
  fetchRealYouTubeTranscript,
} from "@/lib/pipeline/youtube-transcript";
import { getDb, mutateDb } from "@/lib/store";
import { extractYouTubeVideoId } from "@/lib/utils";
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

  if (action === "sync_youtube_transcript") {
    const project = db.projects.find((p) => p.id === clip.projectId);
    const sourceUrl = (body.sourceUrl as string | undefined) || project?.sourceUrl;
    const ytId = extractYouTubeVideoId(sourceUrl);
    if (!ytId) {
      return NextResponse.json(
        { error: "This project does not have a YouTube URL to sync." },
        { status: 400 }
      );
    }

    const real = await fetchRealYouTubeTranscript(ytId, project?.sourceLanguage || "en");
    if (!real || real.words.length < 10) {
      return NextResponse.json(
        { error: "Could not extract captions from this YouTube video (captions may be disabled)." },
        { status: 404 }
      );
    }

    // Slice exact words matching this clip's [startSeconds, endSeconds], or regenerate all project clips if requested
    const inRange = real.words.filter(
      (w) => w.start >= clip.startSeconds - 0.5 && w.end <= clip.endSeconds + 1.0
    );

    if (inRange.length >= 8) {
      const base = inRange[0].start;
      const syncedWords = inRange.map((w, idx) => ({
        id: `sync_${idx}`,
        word: w.word,
        start: Number(Math.max(0, w.start - base).toFixed(2)),
        end: Number(Math.max(0.08, w.end - base).toFixed(2)),
      }));
      const updated = mutateDb((state) => {
        const target = state.clips.find((c) => c.id === id);
        if (!target) return null;
        target.startSeconds = Number(base.toFixed(2));
        target.endSeconds = Number(inRange[inRange.length - 1].end.toFixed(2));
        target.durationSeconds = Number((target.endSeconds - target.startSeconds).toFixed(1));
        target.transcriptWords = syncedWords;
        target.translatedWords = {};
        target.captionLanguage = "en";
        target.updatedAt = new Date().toISOString();
        return target;
      });
      return NextResponse.json({ clip: updated, wordCount: syncedWords.length });
    }

    // Otherwise extract fresh viral clips aligned to exact real timestamps
    const freshClips = extractViralClipsFromRealTranscript({
      words: real.words,
      durationSeconds: real.durationSeconds,
      videoTitle: real.title || project?.title || "YouTube Video",
    });
    const best = freshClips[0];
    if (!best) {
      return NextResponse.json({ error: "No speech segment found." }, { status: 404 });
    }
    const updated = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      target.startSeconds = best.startSeconds;
      target.endSeconds = best.endSeconds;
      target.durationSeconds = Number((best.endSeconds - best.startSeconds).toFixed(1));
      target.transcriptWords = best.transcriptWords;
      target.translatedWords = {};
      target.captionLanguage = "en";
      target.title = best.title;
      target.hookTitle = best.hookTitle;
      target.updatedAt = new Date().toISOString();
      return target;
    });
    return NextResponse.json({ clip: updated, wordCount: best.transcriptWords.length });
  }

  return NextResponse.json({ error: "Unsupported AI action" }, { status: 400 });
}
