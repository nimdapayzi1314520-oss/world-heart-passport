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
import { coreScript, renderScriptLines, type ScriptLine } from "../codex/scripts/index";
import {
  B_PERIODS, CONVERGENCE_INTRO, SINGAPORE_START_DAY, SPECIAL_SCENES, TIMELINE_PAIRS,
  type TimelineEventType,
} from "../codex/WorldAtlas";
import { mainEventId, withCompletedMain, type UnlockState } from "./ChapterUnlock";
import type { FreeRoamState } from "./FreeRoam";

export type EventType = TimelineEventType;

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
  /** 剧情补写多轮对白（new-design，第 3 批）；restored 主题句仍在 text 中逐字保留。 */
  lines?: readonly ScriptLine[];
  choices: readonly DayChoice[];
  source: "restored" | "new-design";
  /** 远程事件（如 Day7 Davis 通话）：不占行程，玩家留在当前城市即可完成。 */
  remote?: boolean;
  /** false = 零数值零旗标零印章（Day3 T / Day20 R），只有选择与记忆差异。 */
  numeric: boolean;
}

export const DAY_CHOICES: readonly DayChoice[] = [
  { text: "主动靠近，并把自己的立场说清楚", preview: "真诚而尊重", quality: "positive" },
  { text: "先倾听，给他保留决定的空间", preview: "稳妥回应", quality: "steady" },
  { text: "保持距离，暂时不介入他的选择", preview: "拒绝靠近", quality: "distant" },
];

function baseEffects(type: EventType): { A: number; T: number; C: number } {
  // T/R 零数值场不走这里（applyDayChoice 提前分支）；保留兜底避免误发数值。
  if (type === "T" || type === "R") return { A: 0, T: 0, C: 0 };
  if (type === "M") return { A: 6, T: 6, C: 4 };
  if (type === "C") return { A: 6, T: 8, C: 6 };
  return { A: 4, T: 8, C: 6 };
}

/** T/R 两场专属选项（new-design）：有选择、有记忆差异，零数值零旗标零印章。 */
const SPECIAL_CHOICES: Readonly<Record<string, readonly DayChoice[]>> = {
  T: [
    { text: "当面告诉他：下一站想去看看温哥华的山海", preview: "把启程说出口", quality: "positive" },
    { text: "先听他说完素材的故事，再道别", preview: "稳妥告别", quality: "steady" },
    { text: "只说一句再见，不解释接下来的行程", preview: "保留距离", quality: "distant" },
  ],
  R: [
    { text: "走近他：这一格，我愿意当面补上", preview: "当面重逢", quality: "positive" },
    { text: "先陪他把栈道走完，再慢慢说", preview: "稳妥重逢", quality: "steady" },
    { text: "远远点头，今晚先不靠近", preview: "保留距离", quality: "distant" },
  ],
};

/** 生成某一天的全部核心场景（32 天时间线）。 */
export function buildDayScenes(day: number): readonly DayScene[] {
  const pairs = TIMELINE_PAIRS[day] ?? [];
  return pairs.map(([leadId, type], index) => {
    const lead = getLead(leadId);
    const special = SPECIAL_SCENES[`${day}:${leadId}:${type}`];
    // Day7 Davis B 的恢复文本是远程通话，不要求玩家身在纽约。
    const remote = special?.remote ?? (day === 7 && leadId === "davis" && type === "B");
    const convergence = (type === "B" || type === "R") && day >= SINGAPORE_START_DAY ? lead?.convergence : undefined;
    // 汇合交代（new-design 前缀）：Day20 首场先共享交代，逐人再交代来新加坡的原因；
    // 历史 B 主题文本逐字保留在前缀之后，不改动 restored themes。
    const prefix = `${special?.prefix ? `${special.prefix}\n` : ""}${convergence
      ? `${day === SINGAPORE_START_DAY && index === 0 ? `${CONVERGENCE_INTRO}\n` : ""}${convergence.reason}\n`
      : ""}`;
    // 剧情补写（new-design）：多轮对白 + 贴合场景的选项；无脚本时回退通用三选。
    const script = coreScript(leadId, type);
    return {
      id: mainEventId(day, leadId, type),
      day, leadId, type,
      location: special?.location ?? (remote ? "远程通话"
        : convergence ? convergence.venue
        : day >= SINGAPORE_START_DAY ? "新加坡 · 汇合节点"
        : `${lead?.country ?? ""} · ${lead?.city ?? ""}`),
      period: special?.period ?? (type === "B" ? B_PERIODS[Math.min(index, B_PERIODS.length - 1)] : "下午"),
      speaker: lead?.name ?? leadId,
      text: prefix + (special?.text ?? (type === "M" || type === "C" || type === "B" ? lead?.themes[type] ?? "" : "")),
      ...(script ? { lines: script.lines } : {}),
      choices: script
        ? (["positive", "steady", "distant"] as const).map((quality) => ({
            text: script.choices[quality].text, preview: script.choices[quality].preview, quality,
          }))
        : SPECIAL_CHOICES[type] ?? DAY_CHOICES,
      source: special?.text ? "new-design" : "restored",
      ...(remote ? { remote: true } : {}),
      numeric: special?.numeric ?? true,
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
  // 剧情补写回应段落（new-design）：先呈现对方反应，再报数值变化。
  const response = coreScript(scene.leadId, scene.type)?.choices[choice.quality].response;
  if (response) lines.push(...renderScriptLines(response));
  let affinity = { ...freeRoam.affinity };
  let stamps = [...freeRoam.stamps];
  let souvenirs = [...freeRoam.souvenirs];
  let energy = freeRoam.energy;
  let nextUnlock = withCompletedMain(unlock, scene.id);
  const addAffinity = (v: number) => { affinity[scene.leadId] = (affinity[scene.leadId] ?? 0) + v; };

  if (!scene.numeric) {
    // Day3 T / Day20 R（new-design）：零数值零旗标零印章，只记录选择本身。
    lines.push("完成过渡剧情", "好感 / 信任 / 旗标 / 印章均不变");
  } else if (choice.quality === "distant") {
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
