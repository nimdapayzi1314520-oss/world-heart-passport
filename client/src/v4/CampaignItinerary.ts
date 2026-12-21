import { CITIES, CITY_TRANSITIONS, FINAL_DAY, ROUTE_START_DAY, SINGAPORE_START_DAY } from "../v3/codex/WorldAtlas";
import { getLead } from "../v3/codex/NineLeads";
import { applyDayChoice, buildDayScenes } from "../v3/systems/DayScene";
import { syncUnlock } from "../v3/systems/FreeRoam";
import type { GameData } from "./SaveSystem";
import { chooseLate, currentLateScene, recordEarlyRelationship, storyPhase } from "./StoryFlow";

export interface StoryDestination { cityId: string; cityName: string; sceneId: string; remote?: boolean }

/** The first unfinished scene is the next stop, including multi-person days. */
export function nextStoryDestination(data: GameData): StoryDestination | null {
  // 结局已结算（正常存档必为 Day32）没有待前往的主线地点；天数不一致的
  // 损坏状态同样不伪造目的地，读入校验与 advanceStory 会明确报错。
  if (!data.intro.completed || data.rel.endingLocked) return null;
  const day = data.unlock.currentDay;
  const phase = storyPhase(day);
  const early = phase === "early"
    ? buildDayScenes(day).find(scene => !data.unlock.completedMain.includes(scene.id))
    : undefined;
  const late = phase !== "early" ? currentLateScene(data) : null;
  const sceneId = early?.id ?? late?.id;
  if (!sceneId) return null;
  // 远程事件（Day7 Davis 通话）不占行程：目的地就是玩家当前城市。
  if (early?.remote) {
    const city = CITIES.find(item => item.id === data.free.cityId);
    return city ? { cityId: city.id, cityName: city.nameZh, sceneId, remote: true } : null;
  }
  // 汇合段（Day20-22）与锁线日（Day23）在新加坡；路线段（Day24-31）回锁线
  // 角色的城市（独行留新加坡）；结局 Day32 回新加坡最终门站。
  const cityId = day >= SINGAPORE_START_DAY && phase !== "route" && phase !== "final" ? "singapore_city"
    : phase === "route"
      ? (data.rel.lockedLeadId ? getLead(data.rel.lockedLeadId)?.cityId : "singapore_city")
      : phase === "final" ? "singapore_city"
      : getLead(early?.leadId ?? "")?.cityId;
  const city = CITIES.find(item => item.id === cityId);
  return city ? { cityId: city.id, cityName: city.nameZh, sceneId } : null;
}

/** The trip is included in the story itinerary; optional map travel keeps its own price. */
export function travelToNextStory(data: GameData) {
  const destination = nextStoryDestination(data);
  if (!destination) return { ok: false, data, message: "当前没有待前往的主线地点" };
  if (destination.remote) return { ok: true, data, message: "这是远程通话，不需要前往其他城市" };
  if (data.free.cityId === destination.cityId) return { ok: true, data, message: `已经抵达${destination.cityName}` };
  const stamp = `${destination.cityName} · 到访`;
  const stamps = data.free.stamps.includes(stamp) ? data.free.stamps : [...data.free.stamps, stamp];
  const free = { ...data.free, cityId: destination.cityId, venueId: null, stamps,
    log: [...data.free.log.slice(-60), `主线行程抵达${destination.cityName}`] };
  const day = data.unlock.currentDay;
  const transition = day === ROUTE_START_DAY && data.rel.lockedLeadId
    ? `回程航班落地${destination.cityName}，路线段从这里继续。`
    : day === FINAL_DAY
      ? (data.free.cityId === "singapore_city" ? "你留在新加坡的最终门站，护照翻到最后一页。" : "回到新加坡的最终门站，护照翻到最后一页。")
      : (CITY_TRANSITIONS[destination.cityId] ?? `主线行程已抵达${destination.cityName}，护照记录了这次到访。`);
  return { ok: true, data: { ...data, free, unlock: syncUnlock(data.unlock, { stamps: [stamp], exploredCities: [destination.cityId] }) },
    message: transition };
}

export function chooseItineraryScene(data: GameData, sceneId: string, choice: number | string) {
  const destination = nextStoryDestination(data);
  if (!destination || destination.sceneId !== sceneId)
    return { ok: false, data, message: "请先完成当前的主线事件", lines: [] as readonly string[] };
  if (data.free.cityId !== destination.cityId)
    return { ok: false, data, message: `请先前往${destination.cityName}`, lines: [] as readonly string[] };
  if (typeof choice === "string") {
    const result = chooseLate(data, sceneId, choice);
    // 锁线时同步同行者：路线段的节日/偶遇/约会都以锁线角色为同行者。
    if (result.ok && result.data.rel.lockedLeadId && result.data.free.activeLeadId !== result.data.rel.lockedLeadId) {
      return { ...result, data: { ...result.data, free: { ...result.data.free, activeLeadId: result.data.rel.lockedLeadId } } };
    }
    return result;
  }
  const scene = buildDayScenes(data.unlock.currentDay).find(item => item.id === sceneId);
  if (!scene) return { ok: false, data, message: "当前剧情不存在", lines: [] as readonly string[] };
  const result = applyDayChoice(scene, choice, data.unlock, data.free);
  if (!result.ok) return { ok: false, data, message: result.message, lines: result.effectLines };
  const unlock = syncUnlock(result.unlock, { stamps: [...result.freeRoam.stamps], affinity: { ...result.freeRoam.affinity } });
  return { ok: true, data: { ...data, free: result.freeRoam, unlock,
    rel: recordEarlyRelationship(data.rel, scene, choice) }, message: result.message, lines: result.effectLines };
}
