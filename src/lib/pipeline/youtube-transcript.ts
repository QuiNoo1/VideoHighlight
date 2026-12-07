import type { TranscriptWord } from "@/types";

export interface AbsoluteTranscriptWord {
  word: string;
  start: number; // absolute seconds in full YouTube video
  end: number;
}

export interface RealYouTubeTranscriptResult {
  videoId: string;
  title?: string;
  durationSeconds: number;
  language: string;
  words: AbsoluteTranscriptWord[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/\u200B/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseSrv3WordLevelXml(xml: string): AbsoluteTranscriptWord[] {
  const words: AbsoluteTranscriptWord[] = [];

  // Format 1: YouTube SRV3 (<p t="ms" d="ms"><s t="offsetMs">word</s>...</p>)
  const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const attrs = pMatch[1];
    const body = pMatch[2];
    const tAttr = attrs.match(/\bt="(\d+)"/);
    const dAttr = attrs.match(/\bd="(\d+)"/);
    if (!tAttr) continue;

    const pStartSec = parseInt(tAttr[1], 10) / 1000;
    const pDurSec = dAttr ? parseInt(dAttr[1], 10) / 1000 : 2.5;

    const sRegex = /<s\b([^>]*)>([\s\S]*?)<\/s>/g;
    let sMatch: RegExpExecArray | null;
    const lineWords: { word: string; start: number }[] = [];

    while ((sMatch = sRegex.exec(body)) !== null) {
      const sAttrs = sMatch[1];
      const rawText = decodeHtmlEntities(sMatch[2]);
      if (!rawText || /^\[.*\]$/.test(rawText)) continue;

      const offsetMatch = sAttrs.match(/\bt="(\d+)"/);
      const offsetSec = offsetMatch ? parseInt(offsetMatch[1], 10) / 1000 : 0;
      const tokens = rawText.split(/\s+/).filter(Boolean);
      tokens.forEach((tok, idx) => {
        lineWords.push({
          word: tok,
          start: pStartSec + offsetSec + idx * 0.14,
        });
      });
    }

    if (lineWords.length > 0) {
      for (let i = 0; i < lineWords.length; i++) {
        const cur = lineWords[i];
        const nextStart = lineWords[i + 1]?.start;
        const end = nextStart
          ? Math.min(cur.start + 0.85, Math.max(cur.start + 0.12, nextStart))
          : Math.min(cur.start + 0.65, pStartSec + pDurSec);
        words.push({
          word: cur.word,
          start: Number(cur.start.toFixed(2)),
          end: Number(Math.max(cur.start + 0.1, end).toFixed(2)),
        });
      }
      continue;
    }

    // Plain text inside <p> without <s> tags
    const plain = decodeHtmlEntities(body.replace(/<[^>]+>/g, " "));
    if (!plain || /^\[.*\]$/.test(plain)) continue;
    const tokens = plain.split(/\s+/).filter(Boolean);
    const step = Math.max(0.16, pDurSec / Math.max(1, tokens.length));
    tokens.forEach((tok, idx) => {
      const start = pStartSec + idx * step;
      words.push({
        word: tok,
        start: Number(start.toFixed(2)),
        end: Number((start + step * 0.92).toFixed(2)),
      });
    });
  }

  // Format 2: Legacy timedtext (<text start="sec" dur="sec">...</text>)
  if (words.length === 0) {
    const textRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    let m: RegExpExecArray | null;
    while ((m = textRegex.exec(xml)) !== null) {
      const attrs = m[1];
      const startM = attrs.match(/\bstart="([\d.]+)"/);
      const durM = attrs.match(/\bdur="([\d.]+)"/);
      if (!startM) continue;
      const startSec = parseFloat(startM[1]);
      const durSec = durM ? parseFloat(durM[1]) : 2.2;
      const plain = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, " "));
      if (!plain || /^\[.*\]$/.test(plain)) continue;
      const tokens = plain.split(/\s+/).filter(Boolean);
      const step = Math.max(0.15, durSec / Math.max(1, tokens.length));
      tokens.forEach((tok, idx) => {
        const s = startSec + idx * step;
        words.push({
          word: tok,
          start: Number(s.toFixed(2)),
          end: Number((s + step * 0.92).toFixed(2)),
        });
      });
    }
  }

  // Ensure monotonic order and clean end timings
  words.sort((a, b) => a.start - b.start);
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i].end > words[i + 1].start) {
      words[i].end = Number(Math.max(words[i].start + 0.08, words[i + 1].start - 0.01).toFixed(2));
    }
  }
  return words;
}

/**
 * Fetches real word-level timestamped transcript directly from YouTube.
 * Tries multiple clients (Android Innertube -> iOS Innertube -> Watch Page HTML -> Direct TimedText)
 * so extraction remains reliable on both residential and datacenter (Vercel) IPs.
 */
export async function fetchRealYouTubeTranscript(
  videoId: string,
  preferredLanguage = "en"
): Promise<RealYouTubeTranscriptResult | null> {
  const innertubeClients = [
    {
      clientName: "ANDROID",
      clientVersion: "20.10.38",
      userAgent: "com.google.android.youtube/20.10.38 (Linux; U; Android 14)",
    },
    {
      clientName: "IOS",
      clientVersion: "20.10.4",
      userAgent: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
    },
  ];

  let tracks: Array<{ baseUrl?: string; languageCode?: string; kind?: string }> = [];
  let videoTitle: string | undefined;
  let rawDur = 0;

  // Attempt 1 & 2: Innertube Android & iOS clients
  for (const client of innertubeClients) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      const playerRes = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": client.userAgent,
          "Accept-Language": `${preferredLanguage || "en"},en;q=0.9`,
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: client.clientName,
              clientVersion: client.clientVersion,
              hl: preferredLanguage || "en",
            },
          },
          videoId,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (playerRes.ok) {
        const playerJson = await playerRes.json();
        const found = playerJson?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
        if (found.length > 0) {
          tracks = found;
          videoTitle = playerJson?.videoDetails?.title;
          rawDur = parseInt(playerJson?.videoDetails?.lengthSeconds || "0", 10);
          break;
        }
      }
    } catch {
      // Try next client
    }
  }

  // Attempt 3: Watch page HTML captionTracks extraction
  if (tracks.length === 0) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      const htmlRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const trackMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
        if (trackMatch) {
          tracks = JSON.parse(trackMatch[1]);
        }
        const durMatch = html.match(/"lengthSeconds":"(\d+)"/);
        if (durMatch) rawDur = parseInt(durMatch[1], 10);
      }
    } catch {
      // Try direct timedtext fallback below
    }
  }

  // Pick best track and fetch XML
  const candidateUrls: Array<{ url: string; lang: string }> = [];
  if (tracks.length > 0) {
    const picked =
      tracks.find((t) => t.languageCode === preferredLanguage && t.kind !== "asr") ||
      tracks.find((t) => t.languageCode === preferredLanguage) ||
      tracks.find((t) => t.languageCode?.startsWith("en") && t.kind !== "asr") ||
      tracks.find((t) => t.languageCode?.startsWith("en")) ||
      tracks[0];
    if (picked?.baseUrl) {
      candidateUrls.push({ url: picked.baseUrl, lang: picked.languageCode || "en" });
    }
  }

  // Attempt 4: Direct timedtext endpoints (manual & auto-generated ASR)
  candidateUrls.push(
    { url: `https://www.youtube.com/api/timedtext?v=${videoId}&lang=${preferredLanguage || "en"}&fmt=srv3`, lang: preferredLanguage || "en" },
    { url: `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en&fmt=srv3`, lang: "en" },
    { url: `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en&kind=asr&fmt=srv3`, lang: "en" },
    { url: `https://www.youtube.com/api/timedtext?v=${videoId}&lang=vi&kind=asr&fmt=srv3`, lang: "vi" }
  );

  for (const cand of candidateUrls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      const xmlRes = await fetch(cand.url, {
        headers: {
          "User-Agent": "com.google.android.youtube/20.10.38 (Linux; U; Android 14)",
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!xmlRes.ok) continue;
      const xml = await xmlRes.text();
      if (!xml || xml.length < 40) continue;
      const words = parseSrv3WordLevelXml(xml);
      if (words.length >= 10) {
        const durationSeconds = rawDur > 0 ? rawDur : Math.ceil(words[words.length - 1].end + 2);
        return {
          videoId,
          title: videoTitle,
          durationSeconds,
          language: cand.lang,
          words,
        };
      }
    } catch {
      // Try next URL
    }
  }

  return null;
}

const HOOK_KEYWORDS = [
  "never",
  "secret",
  "why",
  "stop",
  "million",
  "billion",
  "money",
  "truth",
  "crazy",
  "insane",
  "mistake",
  "happy",
  "miserable",
  "nobody",
  "everyone",
  "actually",
  "problem",
  "biggest",
  "first",
  "best",
  "worst",
  "how",
  "what",
  "không",
  "bí mật",
  "tại sao",
  "sai lầm",
  "triệu",
];

function buildHeadlineFromText(text: string, fallbackIndex: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter(Boolean);
  if (words.length === 0) return `Viral Highlight #${fallbackIndex + 1}`;
  const snippet = words.slice(0, 9).join(" ");
  const capitalized = snippet.charAt(0).toUpperCase() + snippet.slice(1);
  return words.length > 9 ? `${capitalized}...` : capitalized;
}

/**
 * Slices a real word-level YouTube transcript into 4 high-retention viral short clips
 * with exact relative timestamps synced to the source video.
 */
export function extractViralClipsFromRealTranscript(params: {
  words: AbsoluteTranscriptWord[];
  durationSeconds: number;
  videoTitle: string;
}): Array<{
  title: string;
  viralityScore: number;
  viralityReason: string;
  startSeconds: number;
  endSeconds: number;
  hookTitle: string;
  hookCta: string;
  transcriptWords: TranscriptWord[];
}> {
  const { words, durationSeconds } = params;
  if (words.length < 12) return [];

  const targetClipDur = Math.min(24, Math.max(14, Math.floor(durationSeconds / 5) || 20));
  const candidates: Array<{
    startIdx: number;
    endIdx: number;
    startSeconds: number;
    endSeconds: number;
    score: number;
    reason: string;
    text: string;
  }> = [];

  // Sample candidate windows across the video aligned on natural speech pauses
  const stepSeconds = Math.max(12, Math.floor(durationSeconds / 18));
  for (let anchor = Math.max(0, words[0].start); anchor < durationSeconds - 10; anchor += stepSeconds) {
    let startIdx = words.findIndex((w) => w.start >= anchor);
    if (startIdx === -1) break;

    // Snap slightly forward to a natural pause (>0.3s gap) if nearby
    for (let k = startIdx; k < Math.min(words.length - 1, startIdx + 12); k++) {
      if (k > 0 && words[k].start - words[k - 1].end >= 0.32) {
        startIdx = k;
        break;
      }
    }

    const startSeconds = words[startIdx].start;
    const idealEnd = startSeconds + targetClipDur;
    let endIdx = startIdx;
    while (endIdx < words.length - 1 && words[endIdx].end < idealEnd) {
      endIdx++;
    }
    // Snap end cleanly to a pause within +3s
    for (let k = endIdx; k < Math.min(words.length - 1, endIdx + 10); k++) {
      if (words[k + 1].start - words[k].end >= 0.3) {
        endIdx = k;
        break;
      }
    }

    const slice = words.slice(startIdx, endIdx + 1);
    if (slice.length < 14) continue;

    const endSeconds = Math.max(startSeconds + 8, slice[slice.length - 1].end + 0.25);
    const dur = endSeconds - startSeconds;
    const text = slice.map((w) => w.word).join(" ");
    const lower = text.toLowerCase();

    // Compute real virality score from speech pacing + hook density + numeric/question signals
    const wps = slice.length / Math.max(1, dur);
    const pacingScore = wps >= 2.2 && wps <= 3.8 ? 14 : wps >= 1.6 ? 9 : 4;
    const keywordHits = HOOK_KEYWORDS.filter((kw) => lower.includes(kw)).length;
    const openingBoost = anchor < 45 ? 6 : 0;
    const numberBoost = /\d/.test(text) ? 4 : 0;
    const score = Math.min(98, Math.max(76, Math.round(72 + pacingScore + keywordHits * 3.2 + openingBoost + numberBoost)));

    const reason =
      keywordHits >= 3
        ? `High hook density (${keywordHits} emotional/curiosity triggers) at ${wps.toFixed(1)} words/sec keeps viewers watching past second 3.`
        : openingBoost > 0
          ? `Strong opening segment with crisp ${wps.toFixed(1)} words/sec delivery and natural sentence cadence.`
          : `Engaging standalone insight (${slice.length} synced spoken words) cleanly trimmed on natural speech pauses.`;

    candidates.push({
      startIdx,
      endIdx,
      startSeconds: Number(startSeconds.toFixed(2)),
      endSeconds: Number(endSeconds.toFixed(2)),
      score,
      reason,
      text,
    });
  }

  // Pick top 4 non-overlapping windows (minimum 18s separation)
  candidates.sort((a, b) => b.score - a.score);
  const picked: typeof candidates = [];
  for (const cand of candidates) {
    const overlaps = picked.some(
      (p) => !(cand.endSeconds + 4 <= p.startSeconds || cand.startSeconds >= p.endSeconds + 4)
    );
    if (!overlaps) {
      picked.push(cand);
    }
    if (picked.length >= 4) break;
  }

  // Fallback: if video is very short (<45s), at least return 1 exact clip from start to end
  if (picked.length === 0) {
    const startSeconds = words[0].start;
    const endSeconds = Math.min(durationSeconds, words[words.length - 1].end + 0.3);
    picked.push({
      startIdx: 0,
      endIdx: words.length - 1,
      startSeconds: Number(startSeconds.toFixed(2)),
      endSeconds: Number(endSeconds.toFixed(2)),
      score: 94,
      reason: "Complete synced transcript extracted directly from the source YouTube video.",
      text: words.map((w) => w.word).join(" "),
    });
  }

  const ctas = [
    "Save this before it gets buried",
    "Follow for Part 2",
    "Comment your thoughts below",
    "Share with a friend who needs this",
  ];

  return picked.map((p, idx) => {
    const slice = words.slice(p.startIdx, p.endIdx + 1);
    const relativeWords: TranscriptWord[] = slice.map((w, wIdx) => ({
      id: `yt_${idx}_${wIdx}`,
      word: w.word,
      start: Number(Math.max(0, w.start - p.startSeconds).toFixed(2)),
      end: Number(Math.max(0.08, w.end - p.startSeconds).toFixed(2)),
    }));

    const headline = buildHeadlineFromText(p.text, idx);
    return {
      title: headline,
      viralityScore: p.score,
      viralityReason: p.reason,
      startSeconds: p.startSeconds,
      endSeconds: p.endSeconds,
      hookTitle: headline.length > 52 ? `${headline.slice(0, 49)}...` : headline,
      hookCta: ctas[idx % ctas.length],
      transcriptWords: relativeWords,
    };
  });
}
