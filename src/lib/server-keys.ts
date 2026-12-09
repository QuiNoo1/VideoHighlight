import { env } from "@/lib/env";

export interface RuntimeApiKeys {
  geminiApiKey?: string;
  openAiApiKey?: string;
  elevenLabsApiKey?: string;
  supadataApiKey?: string;
}

/**
 * Extracts user-provided BYOK API keys from request headers, falling back cleanly
 * to server environment variables when headers are absent.
 */
export function resolveRuntimeApiKeys(request?: Request): RuntimeApiKeys {
  const h = request?.headers;
  return {
    geminiApiKey: h?.get("x-gemini-key")?.trim() || env.geminiApiKey || undefined,
    openAiApiKey: h?.get("x-openai-key")?.trim() || env.openAiApiKey || undefined,
    elevenLabsApiKey:
      h?.get("x-elevenlabs-key")?.trim() || process.env.ELEVENLABS_API_KEY?.trim() || undefined,
    supadataApiKey:
      h?.get("x-supadata-key")?.trim() || process.env.SUPADATA_API_KEY?.trim() || undefined,
  };
}

/**
 * Unified Gemini generateContent caller supporting BOTH:
 * - Standard Gemini Developer API keys (AIza...) on generativelanguage.googleapis.com
 * - New Google AI Studio / Vertex AI Express auth keys (AQ....) on aiplatform.googleapis.com
 */
export async function callGeminiGenerateContent(params: {
  apiKey: string;
  model: string;
  body: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string; endpoint?: string }> {
  const { apiKey, model, body, timeoutMs = 28000 } = params;
  const isAqKey = apiKey.startsWith("AQ.");

  const endpoints = isAqKey
    ? [
        {
          name: "vertex-express",
          url: `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          headers: { "Content-Type": "application/json" } as Record<string, string>,
        },
        {
          name: "generativelanguage",
          url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          } as Record<string, string>,
        },
      ]
    : [
        {
          name: "generativelanguage",
          url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          } as Record<string, string>,
        },
        {
          name: "vertex-express",
          url: `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          headers: { "Content-Type": "application/json" } as Record<string, string>,
        },
      ];

  let lastError = "Gemini request failed";

  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(ep.url, {
        method: "POST",
        headers: ep.headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok) {
        return { ok: true, data: json, endpoint: ep.name };
      }

      const errObj = json.error as { message?: string } | undefined;
      lastError = `[${ep.name}/${model} HTTP ${res.status}] ${errObj?.message || "Request rejected"}`;
    } catch (err) {
      lastError = `[${ep.name}/${model}] ${err instanceof Error ? err.message : "Network/timeout error"}`;
    }
  }

  return { ok: false, error: lastError };
}

/**
 * Wraps raw 16-bit signed little-endian PCM (24kHz mono from Gemini TTS) into a standard
 * browser-playable WAV container so HTML5 <audio> plays it natively everywhere.
 */
export function pcm16ToWavDataUrl(pcmBase64: string, sampleRate = 24000, channels = 1): string {
  const pcm = Buffer.from(pcmBase64, "base64");
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return `data:audio/wav;base64,${Buffer.concat([header, pcm]).toString("base64")}`;
}
