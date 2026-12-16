/**
 * 启动页真实加载检查（任务 1）
 *
 * 每一步都执行真实校验，进度按已完成步数推进；任何一步失败都会返回
 * 具体失败步骤与原因，启动页提供重试。不使用定时器伪造的「假进度条」。
 */

import { CHAPTERS } from "../v3/systems/ChapterUnlock";
import { buildDayScenes } from "../v3/systems/DayScene";
import { CITIES, DAY_COUNT } from "../v3/codex/WorldAtlas";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import { listSlots, upgradeSaves, type SaveSlot, type StorageLike, type UpgradeReport } from "./SaveSystem";
import { GAME_VERSION, SAVE_SCHEMA_VERSION } from "./Version";

export const AUTOSAVE_KEY = "whp-v4-autosave";
export const SHOW_SOURCE_KEY = "whp-v4-show-source";

export interface BootSettings { autosave: boolean; showSource: boolean }

export const BOOT_STEP_LABELS = [
  "检查浏览器存储可用性",
  "核对版本并执行存档迁移",
  "校验剧情与世界数据",
  "读取存档槽",
  "载入游戏设置",
] as const;

export interface BootReport {
  ok: boolean;
  progress: number;
  completed: readonly string[];
  failedStep: string | null;
  error: string | null;
  upgrade: UpgradeReport | null;
  slots: readonly SaveSlot[];
  settings: BootSettings;
  version: string;
  saveSchemaVersion: number;
}

/** 等待一帧真实渲染，让加载进度可见；不是伪造的数据加载。 */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 16);
  });
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

export async function runBootChecks(
  storage: StorageLike,
  onProgress: (progress: number, label: string) => void,
): Promise<BootReport> {
  const completed: string[] = [];
  let upgrade: UpgradeReport | null = null;
  let slots: readonly SaveSlot[] = [];
  const settings: BootSettings = { autosave: true, showSource: true };
  const total = BOOT_STEP_LABELS.length;

  try {
    for (let i = 0; i < total; i++) {
      const label = BOOT_STEP_LABELS[i];
      onProgress(Math.round((i / total) * 100), label);
      await nextFrame();
      switch (i) {
        case 0: {
          const probe = "whp-v4-boot-probe";
          storage.setItem(probe, "ok");
          assert(storage.getItem(probe) === "ok", "浏览器存储不可写，请检查隐私模式或存储权限");
          storage.removeItem(probe);
          break;
        }
        case 1: {
          upgrade = upgradeSaves(storage);
          assert(upgrade.reason.length > 0, "版本检查未返回结果");
          break;
        }
        case 2: {
          assert(CHAPTERS.length === DAY_COUNT, `章节数据应为 ${DAY_COUNT} 天，实际 ${CHAPTERS.length} 天`);
          assert(NINE_LEADS.length === 9, `九位男主数据缺失，实际 ${NINE_LEADS.length} 位`);
          assert(CITIES.length === 10, `城市数据缺失，实际 ${CITIES.length} 座`);
          assert(buildDayScenes(1).length > 0, "Day 1 剧情场景缺失，拒绝以空内容启动");
          break;
        }
        case 3: {
          slots = listSlots(storage);
          break;
        }
        case 4: {
          settings.autosave = storage.getItem(AUTOSAVE_KEY) !== "off";
          settings.showSource = storage.getItem(SHOW_SOURCE_KEY) !== "off";
          break;
        }
      }
      completed.push(label);
      onProgress(Math.round(((i + 1) / total) * 100), label);
    }
    return {
      ok: true, progress: 100, completed, failedStep: null, error: null,
      upgrade, slots, settings, version: GAME_VERSION, saveSchemaVersion: SAVE_SCHEMA_VERSION,
    };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    const failedStep = BOOT_STEP_LABELS[completed.length] ?? "未知步骤";
    return {
      ok: false, progress: Math.round((completed.length / total) * 100), completed,
      failedStep, error, upgrade, slots, settings,
      version: GAME_VERSION, saveSchemaVersion: SAVE_SCHEMA_VERSION,
    };
  }
}
