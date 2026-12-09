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
import type { ClipRecord, SocialPlatform } from "@/types";

export const maxDuration = 60;

function resolveOrHydrateClip(id: string, snapshot?: Partial<ClipRecord>): ClipRecord | null {
  const db = getDb();
  const existing = db.clips.find((c) => c.id === id);
  if (existing) {
    // If client sent fresher transcriptWords (e.g. from another Vercel container), honor them
    if (Array.isArray(snapshot?.transcriptWords) && snapshot.transcriptWords.length > 0) {
      mutateDb((state) => {
        const t = state.clips.find((c) => c.id === id);
        if (t) {
          t.transcriptWords = snapshot.transcriptWords!;
          if (snapshot.transcriptSource) t.transcriptSource = snapshot.transcriptSource;
          if (typeof snapshot.startSeconds === "number") t.startSeconds = snapshot.startSeconds;
          if (typeof snapshot.endSeconds === "number") t.endSeconds = snapshot.endSeconds;
        }
      });
      return getDb().clips.find((c) => c.id === id) || existing;
    }
    return existing;
  }

  if (!snapshot) return null;
  const nowIso = new Date().toISOString();
  const hydrated: ClipRecord = {
    id,
    projectId: snapshot.projectId || "proj_hydrated",
    title: snapshot.title || "Viral Clip",
    viralityScore: snapshot.viralityScore || 90,
    viralityReason: snapshot.viralityReason || "High-retention highlight",
    startSeconds: snapshot.startSeconds ?? 0,
    endSeconds: snapshot.endSeconds ?? 22,
    durationSeconds: snapshot.durationSeconds ?? 22,
    videoUrl: snapshot.videoUrl || "/media/demo-podcast.mp4",
    exportedUrl: null,
    thumbnailUrl: snapshot.thumbnailUrl || "/media/thumb-podcast.svg",
    transcriptWords: snapshot.transcriptWords || [],
    transcriptSource: snapshot.transcriptSource || "ai",
    captionLanguage: snapshot.captionLanguage || "en",
    translatedWords: snapshot.translatedWords || {},
    captionTemplate: snapshot.captionTemplate || "BOLD",
    wordByWordHighlight: snapshot.wordByWordHighlight ?? true,
    hookTitle: snapshot.hookTitle || "Watch This Moment",
    hookCta: snapshot.hookCta || "Follow for Part 2",
    showHookBanner: snapshot.showHookBanner ?? true,
    hookPosition: snapshot.hookPosition || "top",
    aiFaceTracking: snapshot.aiFaceTracking ?? true,
    splitScreenEnabled: snapshot.splitScreenEnabled ?? false,
    splitScreenGameplay: snapshot.splitScreenGameplay || "subway-parkour",
    autoZoomTransitions: snapshot.autoZoomTransitions ?? true,
    bRollOverlay: snapshot.bRollOverlay ?? false,
    bgMusicTrack: snapshot.bgMusicTrack || "lofi-focus",
    bgMusicVolume: snapshot.bgMusicVolume ?? 0.22,
    autoDucking: snapshot.autoDucking ?? true,
    dubbingEnabled: snapshot.dubbingEnabled ?? false,
    dubbingLanguage: snapshot.dubbingLanguage || "vi",
    dubbingVoice: snapshot.dubbingVoice || "nova",
    dubbingSpeed: snapshot.dubbingSpeed ?? 1.05,
    dubbingPitch: snapshot.dubbingPitch ?? 1.0,
    dubbingOriginalVolume: snapshot.dubbingOriginalVolume ?? 0.08,
    dubbingAudioUrl: snapshot.dubbingAudioUrl || null,
    dubbingSegments: snapshot.dubbingSegments || [],
    brandKitEnabled: snapshot.brandKitEnabled ?? true,
    brandKitId: db.brandKit.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  mutateDb((state) => {
    if (!state.clips.some((c) => c.id === id)) {
      state.clips.push(hydrated);
    }
  });
  return hydrated;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const keys = resolveRuntimeApiKeys(request);
  const body = await request.json();
  const action = body.action as string;
  const clipSnapshot = body.clipSnapshot as Partial<ClipRecord> | undefined;

  const clip = resolveOrHydrateClip(id, clipSnapshot);
  if (!clip) {
    return NextResponse.json({ error: "Clip not found" }, { status: 404 });
  }

  const db = getDb();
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
      clip: updated || { ...clip, hookTitle: result.hookTitle, hookCta: result.hookCta },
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
      clip: updated || {
        ...clip,
        captionLanguage: targetLanguage,
        translatedWords: { ...(clip.translatedWords || {}), [targetLanguage]: translated.words },
      },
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
    if (process.env.VERCEL && keys.geminiApiKey && !keys.supadataApiKey) {
      sourceEngine = "gemini-video";
      const gemRes = await extractViralClipsWithGeminiYouTube({
        videoId: ytId,
        geminiApiKey: keys.geminiApiKey,
        videoTitle: (body.projectTitle as string) || project?.title || "YouTube Video",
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
        videoTitle: (body.projectTitle as string) || project?.title || "YouTube Video",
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

    const clientClipIds = Array.isArray(body.allClipIds) ? (body.allClipIds as string[]) : [];

    const updated = mutateDb((state) => {
      let projectClips = state.clips
        .filter((c) => c.projectId === clip.projectId)
        .sort((a, b) => b.viralityScore - a.viralityScore);

      // If this container only had the single hydrated clip, build the full 4-clip list cleanly
      if (projectClips.length < freshClips.length) {
        const nowIso = new Date().toISOString();
        const rebuilt: ClipRecord[] = freshClips.map((fresh, idx) => {
          const existingId =
            idx === 0 ? clip.id : clientClipIds[idx] || projectClips[idx]?.id || `${clip.id}_${idx}`;
          const base = projectClips.find((c) => c.id === existingId) || clip;
          return {
            ...base,
            id: existingId,
            title: fresh.title,
            viralityScore: fresh.viralityScore,
            viralityReason: fresh.viralityReason,
            startSeconds: fresh.startSeconds,
            endSeconds: fresh.endSeconds,
            durationSeconds: Number((fresh.endSeconds - fresh.startSeconds).toFixed(1)),
            transcriptWords: fresh.transcriptWords,
            transcriptSource: "youtube",
            translatedWords: {},
            dubbingSegments: [],
            dubbingAudioUrl: null,
            captionLanguage: "en",
            hookTitle: fresh.hookTitle,
            hookCta: fresh.hookCta,
            updatedAt: nowIso,
          };
        });
        state.clips = state.clips.filter((c) => c.projectId !== clip.projectId);
        state.clips.push(...rebuilt);
        projectClips = rebuilt;
      } else {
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
        });
      }

      const activeUpdated = projectClips.find((c) => c.id === id) || projectClips[0];
      return { activeUpdated, allClips: projectClips };
    });

    return NextResponse.json({
      clip: updated.activeUpdated,
      clips: updated.allClips,
      engine: sourceEngine,
      wordCount: updated.activeUpdated?.transcriptWords.length || freshClips[0].transcriptWords.length,
    });
  }

  return NextResponse.json({ error: "Unsupported AI action" }, { status: 400 });
}
