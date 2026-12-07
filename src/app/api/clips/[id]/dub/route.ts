import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { translateCaptionsWithAI } from "@/lib/pipeline/ai";
import { getDb, mutateDb } from "@/lib/store";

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
      originalVolume = 0.12,
      syncCaptions = true,
    } = body as {
      targetLanguage?: string;
      voice?: string;
      speed?: number;
      pitch?: number;
      originalVolume?: number;
      syncCaptions?: boolean;
    };

    const db = getDb();
    const clip = db.clips.find((c) => c.id === id);
    if (!clip) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }

    // Translate the real transcript into the requested dubbing language if not cached yet
    let dubbedWords = clip.transcriptWords;
    if (targetLanguage !== "en") {
      const cached = clip.translatedWords?.[targetLanguage];
      if (cached && cached.length > 0) {
        dubbedWords = cached;
      } else {
        dubbedWords = await translateCaptionsWithAI({
          words: clip.transcriptWords,
          targetLanguage,
        });
      }
    }

    const fullDubScript = dubbedWords.map((w) => w.word).join(" ").trim();
    let audioDataUrl: string | null = null;
    let engine: "openai-tts" | "browser-neural" = "browser-neural";

    // Use real OpenAI TTS (tts-1) when OPENAI_API_KEY is configured
    if (env.openAiApiKey && fullDubScript.length > 0) {
      try {
        const openaiVoice = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"].includes(voice)
          ? voice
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
            input: fullDubScript.slice(0, 4000),
            speed: Math.min(2.0, Math.max(0.5, speed)),
            response_format: "mp3",
          }),
        });
        if (ttsRes.ok) {
          const buf = Buffer.from(await ttsRes.arrayBuffer());
          audioDataUrl = `data:audio/mpeg;base64,${buf.toString("base64")}`;
          engine = "openai-tts";
        }
      } catch {
        // Fall through cleanly to browser neural TTS
      }
    }

    const updatedClip = mutateDb((state) => {
      const target = state.clips.find((c) => c.id === id);
      if (!target) return null;
      target.dubbingEnabled = true;
      target.dubbingLanguage = targetLanguage;
      target.dubbingVoice = voice;
      target.dubbingSpeed = speed;
      target.dubbingPitch = pitch;
      target.dubbingOriginalVolume = originalVolume;
      target.dubbingAudioUrl = audioDataUrl;
      if (targetLanguage !== "en") {
        target.translatedWords = {
          ...(target.translatedWords || {}),
          [targetLanguage]: dubbedWords,
        };
      }
      if (syncCaptions) {
        target.captionLanguage = targetLanguage;
      }
      target.updatedAt = new Date().toISOString();
      return target;
    });

    return NextResponse.json({
      clip: updatedClip,
      engine,
      script: fullDubScript,
      audioDataUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate dubbing" },
      { status: 500 }
    );
  }
}
