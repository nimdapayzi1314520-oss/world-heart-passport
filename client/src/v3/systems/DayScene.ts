/**
 * Day 剧情呈现引擎 —— 恢复历史 2D 版的 buildCoreScene 选项与 eventEffects
 *
 * 来源：~/Downloads/世界心动护照_30天可玩版.zip / index.html 内联 NineNationsRuntime
 *   - themes[id][M/C/B/D]        （逐字恢复，见 NineLeads.ts）
 *   - buildCoreScene 的三个选项文本与 preview
 *   - eventEffects 的 A/T/C 数值、steady 折扣、positiveFlag、visit_place 印章
 *   - 第三个选项「保持距离」的 T -3 / S +2
 *
 * 这是实际可操作的剧情呈现：选择会真实改变角色数值、旗标、印章与主线完成状态，
 * 并同步到章节解锁引擎，不是静态文本或空按钮。
 */

import { NINE_LEADS, getLead } from "../codex/NineLeads";
import { TIMELINE_PAIRS } from "../codex/WorldAtlas";
import { mainEventId, withCompletedMain, type UnlockState } from "./ChapterUnlock";
import type { FreeRoamState } from "./FreeRoam";

export type EventType = "M" | "C" | "B";

export interface DayChoice {
  text: string;
  preview: string;
  quality: "positive" | "steady" | "distant";
}

export interface DayScene {
  id: string;
  day: number;
  leadId: string;
  type: EventType;
  location: string;
  period: string;
  speaker: string;
  text: string;
  choices: readonly DayChoice[];
  source: "restored";
  /** 远程事件（如 Day7 Davis 通话）：不占行程，玩家留在当前城市即可完成。 */
  remote?: boolean;
}

export const DAY_CHOICES: readonly DayChoice[] = [
  { text: "主动靠近，并把自己的立场说清楚", preview: "真诚而尊重", quality: "positive" },
  { text: "先倾听，给他保留决定的空间", preview: "稳妥回应", quality: "steady" },
  { text: "保持距离，暂时不介入他的选择", preview: "拒绝靠近", quality: "distant" },
];

function baseEffects(type: EventType): { A: number; T: number; C: number } {
  if (type === "M") return { A: 6, T: 6, C: 4 };
  if (type === "C") return { A: 6, T: 8, C: 6 };
  return { A: 4, T: 8, C: 6 };
}

/** 生成某一天的全部核心场景（历史时间线）。 */
export function buildDayScenes(day: number): readonly DayScene[] {
  const pairs = TIMELINE_PAIRS[day] ?? [];
  return pairs.map(([leadId, type]) => {
    const lead = getLead(leadId);
    // Day7 Davis B 的恢复文本是远程通话，不要求玩家身在纽约。
    const remote = day === 7 && leadId === "davis" && type === "B";
    return {
      id: mainEventId(day, leadId, type),
      day, leadId, type,
      location: remote ? "远程通话" : day >= 18 ? "新加坡 · 转运节点" : `${lead?.country ?? ""} · ${lead?.city ?? ""}`,
      period: type === "B" ? "夜晚" : "下午",
      speaker: lead?.name ?? leadId,
      text: lead?.themes[type] ?? "",
      choices: DAY_CHOICES,
      source: "restored",
      ...(remote ? { remote: true } : {}),
    };
  });
}

export interface DayChoiceResult {
  ok: boolean;
  unlock: UnlockState;
  freeRoam: FreeRoamState;
  message: string;
  effectLines: readonly string[];
}

/**
 * 应用一次剧情选择：真实写入角色数值、正向旗标、印章、主线完成状态。
 * 同一场景只能选择一次（与历史 complete_core_event 语义一致）。
 */
export function applyDayChoice(scene: DayScene, choiceIndex: number, unlock: UnlockState, freeRoam: FreeRoamState): DayChoiceResult {
  const choice = scene.choices[choiceIndex];
  if (!choice) return { ok: false, unlock, freeRoam, message: "选项不存在", effectLines: [] };
  if (unlock.completedMain.includes(scene.id)) return { ok: false, unlock, freeRoam, message: "今日这段剧情已经完成", effectLines: [] };
  const lead = getLead(scene.leadId);
  if (!lead) return { ok: false, unlock, freeRoam, message: "角色资料缺失", effectLines: [] };

  const lines: string[] = [];
  let affinity = { ...freeRoam.affinity };
  let stamps = [...freeRoam.stamps];
  let souvenirs = [...freeRoam.souvenirs];
  let energy = freeRoam.energy;
  let nextUnlock = withCompletedMain(unlock, scene.id);
  const addAffinity = (v: number) => { affinity[scene.leadId] = (affinity[scene.leadId] ?? 0) + v; };

  if (choice.quality === "distant") {
    addAffinity(-3);
    energy = Math.min(20, energy + 2);
    // 只报告实际落盘的数值：信任 -3（关系层）、精力 +2。S 无存储字段，不再宣称。
    lines.push("信任 -3", "精力 +2", "完成核心事件", "解锁回忆「保留距离」");
  } else {
    const v = baseEffects(scene.type);
    const values = choice.quality === "steady"
      ? { A: Math.max(2, v.A - 2), T: Math.max(3, v.T - 2), C: Math.max(2, v.C - 2) }
      : v;
    // 历史 A/T 提升作用于角色；此处统一映射到 UI 的 affinity，并保留 T 作为主要增量
    addAffinity(values.T);
    // 报告关系层实际写入的好感/信任；C 无存储字段，不再宣称。
    lines.push(`好感 +${values.A} / 信任 +${values.T}`);
    // gg 2026-12-18 拍板：steady 与 positive 一样获得正向核心旗标（与关系层一致）。
    {
      const index = scene.type === "M" ? 0 : scene.type === "C" ? 1 : 2;
      const flag = lead.keyFlags.positive[index];
      nextUnlock = { ...nextUnlock, hiddenEvents: [...nextUnlock.hiddenEvents, `flag_${flag}`] };
      lines.push(`正向旗标 ${flag}`);
    }
    if (scene.type === "M") {
      const stamp = `${lead.city} · ${lead.name}`;
      if (!stamps.includes(stamp)) stamps.push(stamp);
      lines.push(`护照印章「${stamp}」`);
      souvenirs.push(`${scene.type} · ${scene.text.slice(0, 12)}…`);
    }
    lines.push(`关系阶段 ${scene.type === "M" ? "familiar" : scene.type === "C" ? "close" : "romantic"}`);
  }

  const nextFree: FreeRoamState = {
    ...freeRoam,
    affinity, stamps, souvenirs, energy,
    activeLeadId: scene.leadId,
    log: [...freeRoam.log.slice(-60), `✓ Day ${scene.day} ${scene.speaker} ${scene.type}：${choice.text}（${choice.preview}）`],
  };
  return {
    ok: true, unlock: nextUnlock, freeRoam: nextFree,
    message: `${scene.speaker} · ${choice.text}`,
    effectLines: lines,
  };
}

/** 当日核心事件是否全部完成（历史 areCoreEventsDone 语义）。 */
export function areDayScenesDone(day: number, unlock: UnlockState): boolean {
  const scenes = buildDayScenes(day);
  return scenes.length > 0 && scenes.every((s) => unlock.completedMain.includes(s.id));
}

export const ALL_LEADS = NINE_LEADS;
