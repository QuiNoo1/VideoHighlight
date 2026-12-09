export interface UserApiKeys {
  geminiApiKey: string;
  openAiApiKey: string;
  elevenLabsApiKey: string;
  supadataApiKey: string;
}

const STORAGE_KEY = "ssemble_user_api_keys_v1";

export const EMPTY_API_KEYS: UserApiKeys = {
  geminiApiKey: "",
  openAiApiKey: "",
  elevenLabsApiKey: "",
  supadataApiKey: "",
};

export function loadUserApiKeys(): UserApiKeys {
  if (typeof window === "undefined") return { ...EMPTY_API_KEYS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_API_KEYS };
    const parsed = JSON.parse(raw) as Partial<UserApiKeys>;
    return {
      geminiApiKey: (parsed.geminiApiKey || "").trim(),
      openAiApiKey: (parsed.openAiApiKey || "").trim(),
      elevenLabsApiKey: (parsed.elevenLabsApiKey || "").trim(),
      supadataApiKey: (parsed.supadataApiKey || "").trim(),
    };
  } catch {
    return { ...EMPTY_API_KEYS };
  }
}

export function saveUserApiKeys(keys: UserApiKeys): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        geminiApiKey: keys.geminiApiKey.trim(),
        openAiApiKey: keys.openAiApiKey.trim(),
        elevenLabsApiKey: keys.elevenLabsApiKey.trim(),
        supadataApiKey: keys.supadataApiKey.trim(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function getApiKeyHeaders(override?: Partial<UserApiKeys>): Record<string, string> {
  const saved = loadUserApiKeys();
  const merged = {
    geminiApiKey: override?.geminiApiKey ?? saved.geminiApiKey,
    openAiApiKey: override?.openAiApiKey ?? saved.openAiApiKey,
    elevenLabsApiKey: override?.elevenLabsApiKey ?? saved.elevenLabsApiKey,
    supadataApiKey: override?.supadataApiKey ?? saved.supadataApiKey,
  };
  const headers: Record<string, string> = {};
  if (merged.geminiApiKey) headers["x-gemini-key"] = merged.geminiApiKey;
  if (merged.openAiApiKey) headers["x-openai-key"] = merged.openAiApiKey;
  if (merged.elevenLabsApiKey) headers["x-elevenlabs-key"] = merged.elevenLabsApiKey;
  if (merged.supadataApiKey) headers["x-supadata-key"] = merged.supadataApiKey;
  return headers;
}

export function hasAnyConfiguredKey(keys: UserApiKeys): boolean {
  return Boolean(
    keys.geminiApiKey || keys.openAiApiKey || keys.elevenLabsApiKey || keys.supadataApiKey
  );
}
