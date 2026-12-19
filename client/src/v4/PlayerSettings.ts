/**
 * 《世界心动护照》玩家设置持久化（第 5 批：声音 / 显示）
 *
 * - 声音三轨（环境 / 音乐 / 音效）+ 总静音，默认低音量（gg 对背景音敏感，
 *   环境与音乐默认近乎耳语，需要时自己在设置里调大）。
 * - 文字速度控制对白逐句呈现节奏。
 * 全部写入本机 localStorage，与存档槽分离；损坏值回退默认，不伪造。
 */

import type { StorageLike } from "./SaveSystem";

export const SOUND_SETTINGS_KEY = "whp-v4-sound-settings";
export const DISPLAY_SETTINGS_KEY = "whp-v4-display-settings";

export interface SoundSettings {
  /** 城市环境音 0–100 */
  ambient: number;
  /** 背景音乐 0–100 */
  music: number;
  /** 界面 / 互动音效 0–100 */
  sfx: number;
  muted: boolean;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  ambient: 14,
  music: 12,
  sfx: 40,
  muted: false,
};

function clampVolume(v: unknown, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.min(100, Math.max(0, Math.round(v)));
}

export function normalizeSoundSettings(input: unknown): SoundSettings {
  const v = (input && typeof input === "object" ? input : {}) as Partial<SoundSettings>;
  return {
    ambient: clampVolume(v.ambient, DEFAULT_SOUND_SETTINGS.ambient),
    music: clampVolume(v.music, DEFAULT_SOUND_SETTINGS.music),
    sfx: clampVolume(v.sfx, DEFAULT_SOUND_SETTINGS.sfx),
    muted: v.muted === true,
  };
}

export function loadSoundSettings(storage: StorageLike | null): SoundSettings {
  if (!storage) return { ...DEFAULT_SOUND_SETTINGS };
  try {
    const raw = storage.getItem(SOUND_SETTINGS_KEY);
    return raw ? normalizeSoundSettings(JSON.parse(raw)) : { ...DEFAULT_SOUND_SETTINGS };
  } catch {
    return { ...DEFAULT_SOUND_SETTINGS };
  }
}

export function saveSoundSettings(storage: StorageLike | null, settings: SoundSettings): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(normalizeSoundSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

export type TextSpeed = "slow" | "normal" | "fast" | "instant";

/** 每句对白的呈现间隔（毫秒）；instant 为整段立即显示。 */
export const TEXT_SPEED_MS: Readonly<Record<TextSpeed, number>> = {
  slow: 1200,
  normal: 700,
  fast: 320,
  instant: 0,
};

export const TEXT_SPEED_LABELS: Readonly<Record<TextSpeed, string>> = {
  slow: "慢",
  normal: "中",
  fast: "快",
  instant: "立即显示",
};

export const DEFAULT_TEXT_SPEED: TextSpeed = "fast";

export function normalizeTextSpeed(input: unknown): TextSpeed {
  return input === "slow" || input === "normal" || input === "fast" || input === "instant"
    ? input
    : DEFAULT_TEXT_SPEED;
}

export function loadTextSpeed(storage: StorageLike | null): TextSpeed {
  if (!storage) return DEFAULT_TEXT_SPEED;
  try {
    const raw = storage.getItem(DISPLAY_SETTINGS_KEY);
    if (!raw) return DEFAULT_TEXT_SPEED;
    return normalizeTextSpeed((JSON.parse(raw) as { textSpeed?: unknown }).textSpeed);
  } catch {
    return DEFAULT_TEXT_SPEED;
  }
}

export function saveTextSpeed(storage: StorageLike | null, speed: TextSpeed): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DISPLAY_SETTINGS_KEY, JSON.stringify({ textSpeed: normalizeTextSpeed(speed) }));
    return true;
  } catch {
    return false;
  }
}
