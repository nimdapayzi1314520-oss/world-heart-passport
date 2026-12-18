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

const HUB = (day: number) => `nine_day${day}_route`;
const LOCK = `nine_day${LOCK_DAY}_lock`;
const DONE = (day: number) => `v4_late_completed_${day}`;
export function lateDayDone(unlock: UnlockState) {
  return unlock.completedMain.includes(DONE(unlock.currentDay));
}

export function currentLateScene(data: GameData) {
  const day = data.unlock.currentDay;
  if (day === FINAL_DAY && data.rel.endingLocked) return buildEndingScene(data.rel);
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
  if (day >= FINAL_DAY) return advanceChapter(unlock);
  if (day < EARLY_END_DAY) {
    if (buildDayScenes(day).length && !areDayScenesDone(day, unlock))
      return { ok: false, state: unlock, reason: `请先完成 Day ${day} 的全部主线剧情` };
    return { ok: true, state: { ...unlock, currentDay: day + 1 }, reason: `推进至 Day ${day + 1}` };
  }
  if (day === EARLY_END_DAY && !areDayScenesDone(day, unlock))
    return { ok: false, state: unlock, reason: `请先完成 Day ${EARLY_END_DAY} 的全部主线剧情` };
  if (day === EARLY_END_DAY && unlock.stamps.length < 6) {
    return { ok: false, state: unlock, reason: `Day ${LOCK_DAY} 需要至少 6 枚护照印章，可通过旅行与探索补齐` };
  }
  if (day >= LOCK_DAY && !lateDayDone(unlock)) {
    return { ok: false, state: unlock, reason: `请先完成 Day ${day} 的当前路线剧情` };
  }
  return { ok: true, state: { ...unlock, currentDay: day + 1 }, reason: `推进至 Day ${day + 1}` };
}
