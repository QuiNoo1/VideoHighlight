import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { provider, apiKey } = body as {
      provider?: "gemini" | "openai" | "elevenlabs" | "supadata";
      apiKey?: string;
    };

    const key = (apiKey || "").trim();
    if (!provider || !key) {
      return NextResponse.json({ ok: false, error: "Vui lòng nhập API key." }, { status: 400 });
    }

    if (provider === "gemini") {
      // Support both classic AIza... keys and new Google AI Studio AQ.... auth keys
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
        headers: { "x-goog-api-key": key },
      });
      if (res.ok) {
        return NextResponse.json({
          ok: true,
          message: "Gemini API Key hợp lệ! Sẵn sàng nghe YouTube, dịch chuẩn ngữ cảnh & lồng tiếng.",
        });
      }
      // Fallback: also test with query param in case key type expects ?key=
      const res2 = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`
      );
      if (res2.ok) {
        return NextResponse.json({
          ok: true,
          message: "Gemini API Key hợp lệ! Sẵn sàng nghe YouTube, dịch chuẩn ngữ cảnh & lồng tiếng.",
        });
      }
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        { ok: false, error: err?.error?.message || `Gemini trả về mã lỗi ${res.status}` },
        { status: 400 }
      );
    }

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) {
        return NextResponse.json({
          ok: true,
          message: "OpenAI API Key hợp lệ! Sẵn sàng dịch GPT-4o & lồng tiếng OpenAI TTS-1-HD.",
        });
      }
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        { ok: false, error: err?.error?.message || `OpenAI trả về mã lỗi ${res.status}` },
        { status: 400 }
      );
    }

    if (provider === "elevenlabs") {
      const res = await fetch("https://api.elevenlabs.io/v1/user", {
        headers: { "xi-api-key": key },
      });
      if (res.ok) {
        return NextResponse.json({
          ok: true,
          message: "ElevenLabs API Key hợp lệ! Sẵn sàng lồng tiếng Multilingual v2 siêu tự nhiên.",
        });
      }
      return NextResponse.json(
        { ok: false, error: `ElevenLabs API key không hợp lệ (HTTP ${res.status}).` },
        { status: 400 }
      );
    }

    if (provider === "supadata") {
      const res = await fetch(
        "https://api.supadata.ai/v1/youtube/transcript?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        { headers: { "x-api-key": key } }
      );
      if (res.ok || res.status === 404) {
        return NextResponse.json({
          ok: true,
          message: "Supadata API Key hợp lệ! Lấy phụ đề YouTube thật xuyên chặn IP Vercel.",
        });
      }
      return NextResponse.json(
        { ok: false, error: `Supadata API key không hợp lệ (HTTP ${res.status}).` },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: false, error: "Provider không được hỗ trợ." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Lỗi kiểm tra API key" },
      { status: 500 }
    );
  }
}
