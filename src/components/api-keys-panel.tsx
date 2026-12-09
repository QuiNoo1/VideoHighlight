"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/providers";
import { Badge, Button, Modal } from "@/components/ui/primitives";
import {
  EMPTY_API_KEYS,
  loadUserApiKeys,
  saveUserApiKeys,
  type UserApiKeys,
} from "@/lib/api-keys";

const PROVIDERS: Array<{
  keyField: keyof UserApiKeys;
  providerId: "gemini" | "openai" | "elevenlabs" | "supadata";
  name: string;
  badge: string;
  badgeClass: string;
  desc: string;
  placeholder: string;
  getKeyUrl: string;
  getKeyLabel: string;
}> = [
  {
    keyField: "geminiApiKey",
    providerId: "gemini",
    name: "Google Gemini API Key",
    badge: "Khuyên dùng · 1 Key làm cả 3",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    desc: "1 key miễn phí xử lý trọn gói: đọc video YouTube lấy Transcript thật (xuyên chặn IP Vercel) + dịch chuẩn ngữ cảnh 100% + lồng tiếng Gemini Studio TTS.",
    placeholder: "AIzaSy... hoặc AQ....",
    getKeyUrl: "https://aistudio.google.com/apikey",
    getKeyLabel: "Lấy Gemini Key miễn phí",
  },
  {
    keyField: "openAiApiKey",
    providerId: "openai",
    name: "OpenAI API Key",
    badge: "GPT-4o Dịch + TTS-1-HD",
    badgeClass: "bg-blue-500/15 text-[#3782F7] border-blue-500/30",
    desc: "Dịch chuẩn ngữ cảnh bằng GPT-4o-mini và lồng tiếng giọng phòng thu OpenAI TTS-1-HD (Nova, Onyx, Alloy, Shimmer).",
    placeholder: "sk-proj-...",
    getKeyUrl: "https://platform.openai.com/api-keys",
    getKeyLabel: "Lấy OpenAI Key",
  },
  {
    keyField: "elevenLabsApiKey",
    providerId: "elevenlabs",
    name: "ElevenLabs API Key",
    badge: "Giọng Lồng Tiếng Đỉnh Nhất",
    badgeClass: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30",
    desc: "Lồng tiếng giọng người thật Multilingual v2 siêu tự nhiên cho Tiếng Việt, Anh, Nhật, Hàn, Pháp...",
    placeholder: "sk_...",
    getKeyUrl: "https://elevenlabs.io/app/settings/api-keys",
    getKeyLabel: "Lấy ElevenLabs Key",
  },
  {
    keyField: "supadataApiKey",
    providerId: "supadata",
    name: "Supadata API Key (YouTube Transcript)",
    badge: "Miễn phí 100 req/tháng",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    desc: "Chuyên trích xuất phụ đề YouTube thật kèm timestamp chính xác xuyên qua mọi chặn IP datacenter của Vercel.",
    placeholder: "sd_...",
    getKeyUrl: "https://dash.supadata.ai/",
    getKeyLabel: "Lấy Supadata Key",
  },
];

export function ApiKeysForm({
  onSaved,
  compact = false,
}: {
  onSaved?: (keys: UserApiKeys) => void;
  compact?: boolean;
}) {
  const { toast } = useToast();
  const [keys, setKeys] = useState<UserApiKeys>(EMPTY_API_KEYS);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const [verified, setVerified] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setKeys(loadUserApiKeys());
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveUserApiKeys(keys);
    toast({
      title: "Đã lưu API Keys thành công!",
      description: "Mọi tác vụ Transcript, Dịch chuẩn ngữ cảnh & Lồng tiếng AI sẽ dùng key của bạn ngay lập tức.",
      variant: "success",
    });
    onSaved?.(keys);
  };

  const handleTest = async (
    providerId: "gemini" | "openai" | "elevenlabs" | "supadata",
    apiKey: string
  ) => {
    if (!apiKey.trim()) {
      toast({ title: "Hãy dán API key trước khi kiểm tra", variant: "error" });
      return;
    }
    setTesting(providerId);
    try {
      const res = await fetch("/api/settings/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId, apiKey: apiKey.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "API key không hợp lệ");
      }
      setVerified((prev) => ({ ...prev, [providerId]: true }));
      saveUserApiKeys(keys);
      toast({
        title: "Kết nối thành công!",
        description: data.message,
        variant: "success",
      });
    } catch (err) {
      setVerified((prev) => ({ ...prev, [providerId]: false }));
      toast({
        title: "Kiểm tra thất bại",
        description: err instanceof Error ? err.message : "Key không hợp lệ",
        variant: "error",
      });
    } finally {
      setTesting(null);
    }
  };

  const handleClearAll = () => {
    setKeys({ ...EMPTY_API_KEYS });
    saveUserApiKeys({ ...EMPTY_API_KEYS });
    setVerified({});
    toast({ title: "Đã xóa toàn bộ API keys khỏi trình duyệt", variant: "info" });
    onSaved?.({ ...EMPTY_API_KEYS });
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="rounded-2xl border border-[#3782F7]/30 bg-[#3782F7]/8 p-3.5 flex items-start gap-3 text-xs">
        <ShieldCheck className="w-4 h-4 text-[#3782F7] shrink-0 mt-0.5" />
        <div className="text-muted-foreground leading-relaxed">
          <strong className="text-foreground">An toàn &amp; riêng tư (BYOK):</strong> API Key chỉ
          lưu trong trình duyệt của bạn (`localStorage`) và gửi qua header HTTPS mỗi khi gọi AI —
          không lưu trên database công cộng. Chỉ cần <strong className="text-foreground">1 Gemini API Key miễn phí</strong> là đủ chạy chuẩn 100% cả Transcript YouTube, Dịch ngữ cảnh và Lồng tiếng!
        </div>
      </div>

      <div className={compact ? "space-y-3" : "grid md:grid-cols-2 gap-4"}>
        {PROVIDERS.map((p) => {
          const val = keys[p.keyField];
          const isShown = Boolean(visible[p.providerId]);
          const isTesting = testing === p.providerId;
          const isOk = Boolean(verified[p.providerId]);

          return (
            <div
              key={p.providerId}
              className="rounded-2xl border border-border bg-card p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#3782F7]" />
                    <span className="text-sm font-bold text-foreground">{p.name}</span>
                  </div>
                  <Badge className={p.badgeClass}>{p.badge}</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{p.desc}</p>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={isShown ? "text" : "password"}
                      value={val}
                      onChange={(e) => {
                        setKeys((prev) => ({ ...prev, [p.keyField]: e.target.value }));
                        setVerified((prev) => ({ ...prev, [p.providerId]: false }));
                      }}
                      placeholder={p.placeholder}
                      autoComplete="off"
                      className="w-full h-9 pl-3 pr-9 rounded-xl border border-input bg-background text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-[#3782F7]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVisible((prev) => ({ ...prev, [p.providerId]: !prev[p.providerId] }))
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Hiện/ẩn key"
                    >
                      {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isTesting || !val.trim()}
                    onClick={() => handleTest(p.providerId, val)}
                  >
                    {isTesting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isOk ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#3782F7]" />
                    )}
                    Test
                  </Button>
                </div>

                <a
                  href={p.getKeyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3782F7] hover:underline"
                >
                  {p.getKeyLabel} <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
        <Button type="button" variant="ghost" size="sm" onClick={handleClearAll}>
          <Trash2 className="w-3.5 h-3.5 text-rose-500" />
          Xóa keys
        </Button>
        <Button type="submit">
          <Save className="w-4 h-4" />
          Lưu API Keys
        </Button>
      </div>
    </form>
  );
}

export function ApiKeysModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: (keys: UserApiKeys) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cấu Hình AI API Keys (Transcript · Dịch Chuẩn · Lồng Tiếng)"
      subtitle="Dán Gemini API Key (miễn phí) hoặc OpenAI / ElevenLabs Key để mở khóa 100% chất lượng phòng thu."
      maxWidth="max-w-2xl"
    >
      <ApiKeysForm
        compact
        onSaved={(savedKeys) => {
          onSaved?.(savedKeys);
          onClose();
        }}
      />
    </Modal>
  );
}
