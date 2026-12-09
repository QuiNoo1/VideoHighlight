import { NextResponse } from "next/server";
import { groupWordsIntoSentences, translateCaptionsWithAI } from "@/lib/pipeline/ai";
import {
  callGeminiGenerateContent,
  pcm16ToWavDataUrl,
  resolveRuntimeApiKeys,
  type RuntimeApiKeys,
} from "@/lib/server-keys";
import { getDb, mutateDb } from "@/lib/store";
import type { DubbingSegment, TranscriptWord } from "@/types";

export const maxDuration = 60;

const ELEVENLABS_VOICE_MAP: Record<string, string> = {
  nova: "EXAVITQu4vr4xnSDxMaL", // Sarah (warm clear female)
  shimmer: "21m00Tcm4TlvDq8ikWAM", // Rachel (expressive female)
  onyx: "pNInz6obpgDQGcFmaJgB", // Adam (deep narrator male)
  echo: "ErXwobaYiN019PkySvjV", // Antoni (podcast male)
  alloy: "TxGEqnHWrfWFTfGW9XjX", // Josh (balanced)
};

const GEMINI_VOICE_MAP: Record<string, string> = {
  nova: "Kore",
  shimmer: "Aoede",
  onyx: "Charon",
  echo: "Puck",
  alloy: "Zephyr",
};

async function synthesizeSegmentAudio(params: {
  text: string;
  language: string;
  voice: string;
  speed: number;
  keys: RuntimeApiKeys;
  allowGeminiTts: boolean;
}): Promise<{
  audioDataUrl: string | null;
  engine: "elevenlabs" | "openai-tts" | "gemini-tts" | "neural-mp3" | "browser";
  geminiTtsFailed?: boolean;
}> {
  const cleanText = params.text.replace(/\s+/g, " ").trim();
  if (!cleanText) return { audioDataUrl: null, engine: "browser" };

  // 1. ElevenLabs Multilingual v2 (studio-grade voiceover)
  if (params.keys.elevenLabsApiKey) {
    try {
      const voiceId = ELEVENLABS_VOICE_MAP[params.voice] || ELEVENLABS_VOICE_MAP.nova;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": params.keys.elevenLabsApiKey,
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: cleanText.slice(0, 600),
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
            style: 0.25,
            use_speaker_boost: true,
          },
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 250) {
          return {
            audioDataUrl: `data:audio/mpeg;base64,${buf.toString("base64")}`,
            engine: "elevenlabs",
          };
        }
      }
    } catch {
      // Fall through to OpenAI / Gemini
    }
  }

  // 2. OpenAI TTS-1-HD (natural studio voice)
  if (params.keys.openAiApiKey) {
    try {
      const openaiVoice = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"].includes(
        params.voice
      )
        ? params.voice
        : "nova";
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const ttsRes = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.keys.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1-hd",
          voice: openaiVoice,
          input: cleanText.slice(0, 600),
          speed: Math.min(2.0, Math.max(0.5, params.speed)),
          response_format: "mp3",
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (ttsRes.ok) {
        const buf = Buffer.from(await ttsRes.arrayBuffer());
        if (buf.length > 250) {
          return {
            audioDataUrl: `data:audio/mpeg;base64,${buf.toString("base64")}`,
            engine: "openai-tts",
          };
        }
      }
    } catch {
      // Fall through to Gemini TTS
    }
  }

  // 3. Gemini 2.5 Flash Preview TTS (only on classic AIza developer keys; AQ.* Vertex Express skips directly to fast Neural MP3 to prevent 60s timeouts!)
  let geminiTtsFailed = false;
  if (
    params.allowGeminiTts &&
    params.keys.geminiApiKey &&
    !params.keys.geminiApiKey.startsWith("AQ.")
  ) {
    const geminiVoice = GEMINI_VOICE_MAP[params.voice] || "Kore";
    const ttsRes = await callGeminiGenerateContent({
      apiKey: params.keys.geminiApiKey,
      model: "gemini-2.5-flash-preview-tts",
      timeoutMs: 8000,
      body: {
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Read the following short-form video narration naturally, clearly, and expressively:\n${cleanText.slice(0, 450)}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: geminiVoice },
            },
          },
        },
      },
    });
    if (ttsRes.ok && ttsRes.data) {
      const candidates = ttsRes.data.candidates as
        | Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>
        | undefined;
      const inline = candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inline?.data) {
        const mime = String(inline.mimeType || "");
        const dataUrl =
          mime.includes("L16") || mime.includes("pcm")
            ? pcm16ToWavDataUrl(inline.data, 24000, 1)
            : `data:${mime || "audio/wav"};base64,${inline.data}`;
        return { audioDataUrl: dataUrl, engine: "gemini-tts" };
      }
    }
    geminiTtsFailed = true;
  }

  // 4. Free Neural MP3 fallback (fast ~0.3s, works for Vietnamese/English/Japanese/Korean on every server)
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
          geminiTtsFailed,
        };
      }
    }
  } catch {
    // Fall back to browser speechSynthesis
  }

  return { audioDataUrl: null, engine: "browser", geminiTtsFailed };
}

function buildWordsFromCustomScript(
  script: string,
  totalDuration: number,
  lang: string
): TranscriptWord[] {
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
    const keys = resolveRuntimeApiKeys(request);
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
      clipSnapshot,
    } = body as {
      targetLanguage?: string;
      voice?: string;
      speed?: number;
      pitch?: number;
      originalVolume?: number;
      syncCaptions?: boolean;
      forceRetranslate?: boolean;
      customScript?: string;
      clipSnapshot?: {
        projectId?: string;
        title?: string;
        startSeconds?: number;
        endSeconds?: number;
        transcriptWords?: TranscriptWord[];
        transcriptSource?: "youtube" | "ai" | "manual";
        translatedWords?: Record<string, TranscriptWord[]>;
      };
    };

    const db = getDb();
    let clip = db.clips.find((c) => c.id === id);

    // Stateless Vercel resilience: always honor client's latest transcriptWords if container changed
    const effectiveTranscriptWords =
      Array.isArray(clipSnapshot?.transcriptWords) && clipSnapshot.transcriptWords.length > 0
        ? clipSnapshot.transcriptWords
        : clip?.transcriptWords || [];

    if (!clip && effectiveTranscriptWords.length === 0 && !customScript) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }

    const startSec = clipSnapshot?.startSeconds ?? clip?.startSeconds ?? 0;
    const endSec = clipSnapshot?.endSeconds ?? clip?.endSeconds ?? 22;
    const totalDur = Math.max(5, endSec - startSec);

    // 1. Resolve accurate words for targetLanguage using context-aware AI translation
    let dubbedWords: TranscriptWord[] = effectiveTranscriptWords;
    let translationEngine = "original";

    if (typeof customScript === "string" && customScript.trim().length > 0) {
      dubbedWords = buildWordsFromCustomScript(customScript, totalDur, targetLanguage);
      translationEngine = "custom";
    } else if (targetLanguage !== "en") {
      const existingTranslated = clipSnapshot?.translatedWords || clip?.translatedWords;
      const cached = !forceRetranslate ? existingTranslated?.[targetLanguage] : undefined;
      if (cached && cached.length > 0) {
        dubbedWords = cached;
        translationEngine = "cached";
      } else {
        const translated = await translateCaptionsWithAI({
          words: effectiveTranscriptWords,
          targetLanguage,
          sourceLanguage: "en",
          keys,
        });
        dubbedWords = translated.words;
        translationEngine = translated.engine;
      }
    }

    // 2. Group into sentence segments and synthesize REAL studio audio per sentence
    const sentences = groupWordsIntoSentences(dubbedWords);
    let primaryEngine: "elevenlabs" | "openai-tts" | "gemini-tts" | "neural-mp3" | "browser" =
      "browser";

    // Limit concurrency to 4 while skipping broken Gemini TTS after first failure
    let allowGeminiTts = Boolean(keys.geminiApiKey && !keys.geminiApiKey.startsWith("AQ."));
    const dubbingSegments: DubbingSegment[] = [];
    for (let i = 0; i < sentences.length; i += 4) {
      const batch = sentences.slice(i, i + 4);
      const batchRes = await Promise.all(
        batch.map(async (seg) => {
          const tts = await synthesizeSegmentAudio({
            text: seg.text,
            language: targetLanguage,
            voice,
            speed,
            keys,
            allowGeminiTts,
          });
          if (tts.geminiTtsFailed) allowGeminiTts = false;
          if (tts.engine === "elevenlabs") primaryEngine = "elevenlabs";
          else if (tts.engine === "openai-tts" && primaryEngine !== "elevenlabs") {
            primaryEngine = "openai-tts";
          } else if (
            tts.engine === "gemini-tts" &&
            !["elevenlabs", "openai-tts"].includes(primaryEngine)
          ) {
            primaryEngine = "gemini-tts";
          } else if (tts.engine === "neural-mp3" && primaryEngine === "browser") {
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
      dubbingSegments.push(...batchRes);
    }

    const mp3ReadyCount = dubbingSegments.filter((s) => Boolean(s.audioDataUrl)).length;

    const updatedClip = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      if (effectiveTranscriptWords.length > 0) {
        target.transcriptWords = effectiveTranscriptWords;
      }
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

    const fallbackResponseClip = updatedClip || {
      ...(clip || {}),
      id,
      transcriptWords: effectiveTranscriptWords,
      dubbingEnabled: true,
      dubbingLanguage: targetLanguage,
      dubbingVoice: voice,
      dubbingSpeed: speed,
      dubbingPitch: pitch,
      dubbingOriginalVolume: originalVolume,
      dubbingSegments,
      dubbingAudioUrl: dubbingSegments[0]?.audioDataUrl || null,
      captionLanguage: syncCaptions ? targetLanguage : clip?.captionLanguage || "en",
      translatedWords:
        targetLanguage !== "en"
          ? {
              ...(clipSnapshot?.translatedWords || clip?.translatedWords || {}),
              [targetLanguage]: dubbedWords,
            }
          : clipSnapshot?.translatedWords || clip?.translatedWords || {},
    };

    return NextResponse.json({
      clip: fallbackResponseClip,
      engine: primaryEngine,
      translationEngine,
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
