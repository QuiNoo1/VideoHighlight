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

    // Re-sync ALL clips of this project from the real YouTube transcript so every clip matches 100%
    const freshClips = extractViralClipsFromRealTranscript({
      words: real.words,
      durationSeconds: real.durationSeconds,
      videoTitle: real.title || project?.title || "YouTube Video",
    });
    if (freshClips.length === 0) {
      return NextResponse.json({ error: "No speech segment found." }, { status: 404 });
    }

    const updated = mutateDb((state) => {
      const projectClips = state.clips
        .filter((c) => c.projectId === clip.projectId)
        .sort((a, b) => b.viralityScore - a.viralityScore);

      let activeUpdated = null;
      projectClips.forEach((existingClip, idx) => {
        const fresh = freshClips[idx % freshClips.length];
        if (!fresh) return;
        existingClip.startSeconds = fresh.startSeconds;
        existingClip.endSeconds = fresh.endSeconds;
        existingClip.durationSeconds = Number((fresh.endSeconds - fresh.startSeconds).toFixed(1));
        existingClip.transcriptWords = fresh.transcriptWords;
        existingClip.transcriptSource = "youtube";
        existingClip.translatedWords = {};
        existingClip.dubbingSegments = [];
        existingClip.dubbingAudioUrl = null;
        existingClip.captionLanguage = "en";
        existingClip.title = fresh.title;
        existingClip.hookTitle = fresh.hookTitle;
        existingClip.viralityScore = fresh.viralityScore;
        existingClip.viralityReason = fresh.viralityReason;
        existingClip.updatedAt = new Date().toISOString();
        if (existingClip.id === id) activeUpdated = existingClip;
      });
      return { activeUpdated, allClips: projectClips };
    });

    return NextResponse.json({
      clip: updated.activeUpdated,
      clips: updated.allClips,
      wordCount: freshClips[0].transcriptWords.length,
    });
  }

  return NextResponse.json({ error: "Unsupported AI action" }, { status: 400 });
}
