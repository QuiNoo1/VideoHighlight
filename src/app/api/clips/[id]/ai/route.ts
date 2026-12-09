import { NextResponse } from "next/server";
import {
  generateSocialCopyWithAI,
  regenerateHookWithAI,
  translateCaptionsWithAI,
} from "@/lib/pipeline/ai";
import {
  extractViralClipsFromRealTranscript,
  extractViralClipsWithGeminiYouTube,
  fetchRealYouTubeTranscript,
} from "@/lib/pipeline/youtube-transcript";
import { resolveRuntimeApiKeys } from "@/lib/server-keys";
import { getDb, mutateDb } from "@/lib/store";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { SocialPlatform } from "@/types";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const keys = resolveRuntimeApiKeys(request);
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
    const targetLanguage = (body.targetLanguage as string) || "vi";
    const translated = await translateCaptionsWithAI({
      words: clip.transcriptWords,
      targetLanguage,
      sourceLanguage: "en",
      keys,
    });

    const updated = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      target.captionLanguage = targetLanguage;
      if (targetLanguage !== "en") {
        target.translatedWords = {
          ...(target.translatedWords || {}),
          [targetLanguage]: translated.words,
        };
      }
      target.updatedAt = new Date().toISOString();
      return target;
    });

    return NextResponse.json({
      clip: updated,
      language: targetLanguage,
      engine: translated.engine,
      words: translated.words,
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
        { error: "Project này chưa có link YouTube để đồng bộ transcript." },
        { status: 400 }
      );
    }

    let freshClips: Array<{
      title: string;
      viralityScore: number;
      viralityReason: string;
      startSeconds: number;
      endSeconds: number;
      hookTitle: string;
      hookCta: string;
      transcriptWords: typeof clip.transcriptWords;
    }> = [];
    let sourceEngine: "supadata" | "youtube-xml" | "gemini-video" = "youtube-xml";
    let geminiErrorDetail = "";

    // On Vercel with Gemini key (and no Supadata key), call Gemini Video-Native FIRST
    // so we don't waste seconds on YouTube endpoints blocked on datacenter IPs.
    if (process.env.VERCEL && keys.geminiApiKey && !keys.supadataApiKey) {
      sourceEngine = "gemini-video";
      const gemRes = await extractViralClipsWithGeminiYouTube({
        videoId: ytId,
        geminiApiKey: keys.geminiApiKey,
        videoTitle: project?.title || "YouTube Video",
        sourceLanguage: project?.sourceLanguage,
      });
      freshClips = gemRes.clips;
      if (gemRes.error) geminiErrorDetail = gemRes.error;
    }

    // 1. Try Supadata / Direct YouTube XML
    if (freshClips.length === 0) {
      const real = await fetchRealYouTubeTranscript(ytId, project?.sourceLanguage || "en", keys);
      if (real && real.words.length >= 10) {
        sourceEngine = keys.supadataApiKey ? "supadata" : "youtube-xml";
        freshClips = extractViralClipsFromRealTranscript({
          words: real.words,
          durationSeconds: real.durationSeconds,
          videoTitle: real.title || project?.title || "YouTube Video",
        });
      }
    }

    // 2. Fallback to Gemini Video-Native YouTube Understanding
    if (freshClips.length === 0 && keys.geminiApiKey && !geminiErrorDetail) {
      sourceEngine = "gemini-video";
      const gemRes = await extractViralClipsWithGeminiYouTube({
        videoId: ytId,
        geminiApiKey: keys.geminiApiKey,
        videoTitle: project?.title || "YouTube Video",
        sourceLanguage: project?.sourceLanguage,
      });
      freshClips = gemRes.clips;
      if (gemRes.error) geminiErrorDetail = gemRes.error;
    }

    if (freshClips.length === 0) {
      return NextResponse.json(
        {
          error: geminiErrorDetail
            ? `Không lấy được transcript từ Gemini: ${geminiErrorDetail}`
            : "YouTube đang chặn lấy phụ đề từ IP máy chủ Vercel. Hãy dán Gemini API Key (miễn phí tại aistudio.google.com) hoặc Supadata API Key trong nút 'API Keys'!",
          needsApiKey: !keys.geminiApiKey && !keys.supadataApiKey,
        },
        { status: 422 }
      );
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
      engine: sourceEngine,
      wordCount: freshClips[0].transcriptWords.length,
    });
  }

  return NextResponse.json({ error: "Unsupported AI action" }, { status: 400 });
}
