import { getLead } from "../v3/codex/NineLeads";
import { EARLY_END_DAY, FINAL_DAY, LOCK_DAY, ROUTE_END_DAY, ROUTE_START_DAY } from "../v3/codex/WorldAtlas";
import { advanceChapter, withCompletedMain, type UnlockState } from "../v3/systems/ChapterUnlock";
import { areDayScenesDone, buildDayScenes, type DayScene } from "../v3/systems/DayScene";
import { applyLateChoice, buildEndingScene, buildLateScenes, routeDetailScene } from "../v3/systems/LateCampaign";
import { adjustRelation, type RelationshipState } from "../v3/systems/Relationship";
import type { GameData } from "./SaveSystem";

export function recordEarlyRelationship(rel: RelationshipState, scene: DayScene, choiceIndex: number) {
  const choice = scene.choices[choiceIndex];
  if (!choice) return rel;
  if (!scene.numeric) {
    // Day3 T / Day20 R（new-design）：零数值零旗标，只有选择与记忆差异。
    return adjustRelation(rel, scene.leadId, {
      memory: `Day ${scene.day} · ${choice.text}`,
      pivotalChoice: `${scene.type === "T" ? "departure" : "reunion"}_choice_${choice.quality}`,
    });
  }
  if (choice.quality === "distant") return adjustRelation(rel, scene.leadId, { trust: -3 });
  const [affinity, trust, index] = scene.type === "M" ? [6, 6, 0] : scene.type === "C" ? [6, 8, 1] : [4, 8, 2];
  const steady = choice.quality === "steady";
  return adjustRelation(rel, scene.leadId, {
    affinity: steady ? Math.max(2, affinity - 2) : affinity,
    trust: steady ? Math.max(3, trust - 2) : trust,
    // gg 2026-12-18 拍板：稳妥（先倾听、给空间）与主动靠近一样是认真对待，
    // 同样获得正向核心旗标，不再永久封死锁线与 HE；distant 仍无旗标。
    positiveFlag: getLead(scene.leadId)?.keyFlags.positive[index],
    memory: scene.text,
    stage: scene.type === "M" ? "familiar" : scene.type === "C" ? "close" : "romantic",
  });
}

/**
 * 统一日历口径（与 CampaignItinerary 共用，避免两份天数判定漂移）：
 * Day1–22 早期主线 / Day23 锁线 / Day24–31 路线段 / Day32 结局。
 * 结局只在 Day32 结算（finalizeEnding），endingLocked 的存档天数必为 FINAL_DAY。
 */
export type StoryPhase = "early" | "lock" | "route" | "final";
export function storyPhase(day: number): StoryPhase {
  if (day <= EARLY_END_DAY) return "early";
  if (day === LOCK_DAY) return "lock";
  if (day >= ROUTE_START_DAY && day <= ROUTE_END_DAY) return "route";
  return "final";
}

const HUB = (day: number) => `nine_day${day}_route`;
const LOCK = `nine_day${LOCK_DAY}_lock`;
const DONE = (day: number) => `v4_late_completed_${day}`;
export function lateDayDone(unlock: UnlockState) {
  return unlock.completedMain.includes(DONE(unlock.currentDay));
}

export function currentLateScene(data: GameData) {
  const day = data.unlock.currentDay;
  if (storyPhase(day) === "final" && data.rel.endingLocked) return buildEndingScene(data.rel);
  if (lateDayDone(data.unlock)) return null;
  const scene = buildLateScenes(day, data.rel)[0];
  if (scene && day >= ROUTE_START_DAY && day <= ROUTE_END_DAY && data.unlock.completedMain.includes(HUB(day))) {
    const route = scene.choices[0];
    return route ? routeDetailScene(day, data.rel, route) : null;
  }
  return scene ?? null;
}

export function chooseLate(data: GameData, sceneId: string, choiceId: string) {
  const scene = currentLateScene(data);
  const choice = scene?.id === sceneId ? scene.choices.find(c => c.id === choiceId) : undefined;
  if (!scene || !choice || lateDayDone(data.unlock)) {
    return { ok: false, data, message: "该选项已经完成或不在当前场景", lines: [] as readonly string[] };
  }
  const r = applyLateChoice(scene, choice, data.rel);
  if (!r.ok) return { ok: false, data, message: r.message, lines: r.effectLines };
  let unlock = withCompletedMain(data.unlock, scene.id);
  if (data.unlock.currentDay === LOCK_DAY) unlock = withCompletedMain(unlock, LOCK);
  if (!r.nextSceneId || r.rel.endingLocked) unlock = withCompletedMain(unlock, DONE(scene.day));
  return { ok: true, data: { ...data, rel: r.rel, unlock }, message: r.message, lines: r.effectLines };
}

/** Targets that require their own scene cannot also be prerequisites for entering them. */
export function advanceStory(data: GameData) {
  const { unlock } = data;
  const day = unlock.currentDay;
  // 结局已结算则旅程结束；天数不是 FINAL_DAY 说明存档不一致（正常读入已被
  // SaveSystem 拒绝），运行时也明确报错，不用「请先完成当日剧情」软锁玩家。
  if (data.rel.endingLocked) {
    return {
      ok: false, state: unlock,
      reason: day === FINAL_DAY
        ? "结局已结算，旅程已完成"
        : `结局已结算但当前为 Day ${day}，与 Day ${FINAL_DAY} 结局不一致，拒绝推进以免破坏存档`,
    };
  }
  if (storyPhase(day) === "final") return advanceChapter(unlock);
  if (day < EARLY_END_DAY) {
    if (buildDayScenes(day).length && !areDayScenesDone(day, unlock))
      return { ok: false, state: unlock, reason: `请先完成 Day ${day} 的全部主线剧情` };
    return { ok: true, state: { ...unlock, currentDay: day + 1 }, reason: `推进至 Day ${day + 1}` };
  }
  if (day === EARLY_END_DAY && !areDayScenesDone(day, unlock))
    return { ok: false, state: unlock, reason: `请先完成 Day ${EARLY_END_DAY} 的全部主线剧情` };
  if (day === EARLY_END_DAY && new Set(unlock.stamps).size < 6) {
    return { ok: false, state: unlock, reason: `Day ${LOCK_DAY} 需要至少 6 枚护照印章，可通过旅行与探索补齐` };
  }
  if (day >= LOCK_DAY && !lateDayDone(unlock)) {
    return { ok: false, state: unlock, reason: `请先完成 Day ${day} 的当前路线剧情` };
  }
  return { ok: true, state: { ...unlock, currentDay: day + 1 }, reason: `推进至 Day ${day + 1}` };
}
