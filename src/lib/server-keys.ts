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
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // BitsPerSample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return `data:audio/wav;base64,${Buffer.concat([header, pcm]).toString("base64")}`;
}
