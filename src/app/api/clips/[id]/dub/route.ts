import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { groupWordsIntoSentences, translateCaptionsWithAI } from "@/lib/pipeline/ai";
import { getDb, mutateDb } from "@/lib/store";
import type { DubbingSegment, TranscriptWord } from "@/types";

async function synthesizeSegmentMp3(params: {
  text: string;
  language: string;
  voice: string;
  speed: number;
}): Promise<{ audioDataUrl: string | null; engine: "openai-tts" | "neural-mp3" | "browser" }> {
  const cleanText = params.text.replace(/\s+/g, " ").trim();
  if (!cleanText) return { audioDataUrl: null, engine: "browser" };

  // 1. OpenAI Studio TTS when OPENAI_API_KEY is configured
  if (env.openAiApiKey) {
    try {
      const openaiVoice = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"].includes(
        params.voice
      )
        ? params.voice
        : "nova";
      const ttsRes = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1",
          voice: openaiVoice,
          input: cleanText.slice(0, 600),
          speed: Math.min(2.0, Math.max(0.5, params.speed)),
          response_format: "mp3",
        }),
      });
      if (ttsRes.ok) {
        const buf = Buffer.from(await ttsRes.arrayBuffer());
        if (buf.length > 200) {
          return {
            audioDataUrl: `data:audio/mpeg;base64,${buf.toString("base64")}`,
            engine: "openai-tts",
          };
        }
      }
    } catch {
      // Fall through to free MP3 TTS
    }
  }

  // 2. Real MP3 TTS (audio/mpeg) for every language (Vietnamese, English, Japanese, Korean, etc.)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const tl = params.language === "zh" ? "zh-CN" : params.language || "vi";
    const chunk = cleanText.slice(0, 190);
    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
      tl
    )}&q=${encodeURIComponent(chunk)}`;
    const res = await fetch(ttsUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Referer: "https://translate.google.com/",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const ct = res.headers.get("content-type") || "";
    if (res.ok && ct.includes("audio")) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 200) {
        return {
          audioDataUrl: `data:audio/mpeg;base64,${buf.toString("base64")}`,
          engine: "neural-mp3",
        };
      }
    }
  } catch {
    // Fall back to browser speechSynthesis
  }

  return { audioDataUrl: null, engine: "browser" };
}

function buildWordsFromCustomScript(script: string, totalDuration: number, lang: string): TranscriptWord[] {
  const tokens = script.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const step = Math.max(0.18, (totalDuration - 0.4) / tokens.length);
  return tokens.map((word, idx) => {
    const start = Number((0.15 + idx * step).toFixed(2));
    const end = Number((start + step * 0.94).toFixed(2));
    return {
      id: `man_${lang}_${idx}`,
      word,
      start,
      end,
    };
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const {
      targetLanguage = "vi",
      voice = "nova",
      speed = 1.05,
      pitch = 1.0,
      originalVolume = 0.08,
      syncCaptions = true,
      forceRetranslate = false,
      customScript,
    } = body as {
      targetLanguage?: string;
      voice?: string;
      speed?: number;
      pitch?: number;
      originalVolume?: number;
      syncCaptions?: boolean;
      forceRetranslate?: boolean;
      customScript?: string;
    };

    const db = getDb();
    const clip = db.clips.find((c) => c.id === id);
    if (!clip) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }

    const totalDur = Math.max(5, clip.endSeconds - clip.startSeconds);

    // 1. Resolve accurate words for targetLanguage
    let dubbedWords: TranscriptWord[] = clip.transcriptWords;
    if (typeof customScript === "string" && customScript.trim().length > 0) {
      dubbedWords = buildWordsFromCustomScript(customScript, totalDur, targetLanguage);
    } else if (targetLanguage !== "en") {
      const cached = !forceRetranslate ? clip.translatedWords?.[targetLanguage] : undefined;
      if (cached && cached.length > 0) {
        dubbedWords = cached;
      } else {
        dubbedWords = await translateCaptionsWithAI({
          words: clip.transcriptWords,
          targetLanguage,
          sourceLanguage: "en",
        });
      }
    }

    // 2. Group into sentence segments and synthesize REAL MP3 audio per sentence in parallel
    const sentences = groupWordsIntoSentences(dubbedWords);
    let primaryEngine: "openai-tts" | "neural-mp3" | "browser" = "browser";

    const dubbingSegments: DubbingSegment[] = await Promise.all(
      sentences.map(async (seg) => {
        const tts = await synthesizeSegmentMp3({
          text: seg.text,
          language: targetLanguage,
          voice,
          speed,
        });
        if (tts.engine === "openai-tts") primaryEngine = "openai-tts";
        else if (tts.engine === "neural-mp3" && primaryEngine !== "openai-tts") {
          primaryEngine = "neural-mp3";
        }
        return {
          index: seg.index,
          start: seg.start,
          end: seg.end,
          text: seg.text,
          audioDataUrl: tts.audioDataUrl,
        };
      })
    );

    const mp3ReadyCount = dubbingSegments.filter((s) => Boolean(s.audioDataUrl)).length;

    const updatedClip = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      target.dubbingEnabled = true;
      target.dubbingLanguage = targetLanguage;
      target.dubbingVoice = voice;
      target.dubbingSpeed = speed;
      target.dubbingPitch = pitch;
      target.dubbingOriginalVolume = originalVolume;
      target.dubbingSegments = dubbingSegments;
      target.dubbingAudioUrl = dubbingSegments[0]?.audioDataUrl || null;
      if (targetLanguage !== "en") {
        target.translatedWords = {
          ...(target.translatedWords || {}),
          [targetLanguage]: dubbedWords,
        };
      } else if (typeof customScript === "string" && customScript.trim().length > 0) {
        target.transcriptWords = dubbedWords;
      }
      if (syncCaptions) {
        target.captionLanguage = targetLanguage;
      }
      target.updatedAt = new Date().toISOString();
      return target;
    });

    return NextResponse.json({
      clip: updatedClip,
      engine: primaryEngine,
      segmentCount: dubbingSegments.length,
      mp3ReadyCount,
      script: dubbedWords.map((w) => w.word).join(" "),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate dubbing" },
      { status: 500 }
    );
  }
}
