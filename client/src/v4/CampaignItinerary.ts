import { CITIES } from "../v3/codex/WorldAtlas";
import { getLead } from "../v3/codex/NineLeads";
import { applyDayChoice, buildDayScenes } from "../v3/systems/DayScene";
import { syncUnlock } from "../v3/systems/FreeRoam";
import type { GameData } from "./SaveSystem";
import { chooseLate, currentLateScene, recordEarlyRelationship } from "./StoryFlow";

export interface StoryDestination { cityId: string; cityName: string; sceneId: string; remote?: boolean }

/** The first unfinished scene is the next stop, including multi-person days. */
export function nextStoryDestination(data: GameData): StoryDestination | null {
  if (!data.intro.completed || data.rel.endingLocked) return null;
  const day = data.unlock.currentDay;
  const early = day <= 20
    ? buildDayScenes(day).find(scene => !data.unlock.completedMain.includes(scene.id))
    : undefined;
  const late = day > 20 ? currentLateScene(data) : null;
  const sceneId = early?.id ?? late?.id;
  if (!sceneId) return null;
  // 远程事件（Day7 Davis 通话）不占行程：目的地就是玩家当前城市。
  if (early?.remote) {
    const city = CITIES.find(item => item.id === data.free.cityId);
    return city ? { cityId: city.id, cityName: city.nameZh, sceneId, remote: true } : null;
  }
  const cityId = day >= 18 ? "singapore_city" : getLead(early?.leadId ?? "")?.cityId;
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
  return { ok: true, data: { ...data, free, unlock: syncUnlock(data.unlock, { stamps: [stamp], exploredCities: [destination.cityId] }) },
    message: `主线行程已抵达${destination.cityName}，护照记录了这次到访。` };
}

export function chooseItineraryScene(data: GameData, sceneId: string, choice: number | string) {
  const destination = nextStoryDestination(data);
  if (!destination || destination.sceneId !== sceneId)
    return { ok: false, data, message: "请先完成当前的主线事件", lines: [] as readonly string[] };
  if (data.free.cityId !== destination.cityId)
    return { ok: false, data, message: `请先前往${destination.cityName}`, lines: [] as readonly string[] };
  if (typeof choice === "string") return chooseLate(data, sceneId, choice);
  const scene = buildDayScenes(data.unlock.currentDay).find(item => item.id === sceneId);
  if (!scene) return { ok: false, data, message: "当前剧情不存在", lines: [] as readonly string[] };
  const result = applyDayChoice(scene, choice, data.unlock, data.free);
  if (!result.ok) return { ok: false, data, message: result.message, lines: result.effectLines };
  const unlock = syncUnlock(result.unlock, { stamps: [...result.freeRoam.stamps], affinity: { ...result.freeRoam.affinity } });
  return { ok: true, data: { ...data, free: result.freeRoam, unlock,
    rel: recordEarlyRelationship(data.rel, scene, choice) }, message: result.message, lines: result.effectLines };
}
