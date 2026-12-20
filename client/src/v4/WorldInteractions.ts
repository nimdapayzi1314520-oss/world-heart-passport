/**
 * 3D 主世界互动点模型（3D 化返工）。
 *
 * 纯函数：只按 GameData 派生「当前城市街区里有哪些人、哪些点可互动」，
 * 不碰 React/Babylon、不改剧情数值与存档格式。主线去向一律以
 * CampaignItinerary.nextStoryDestination 为准，推进条件与 StoryFlow.advanceStory
 * 对齐；渲染/走近检测/点击后的业务执行由 World3DGame 与上层处理，
 * payload 带齐 sceneId/venueId/npcId/leadId/spot/placeIndex/step 等载荷。
 */

import { npcsForCity, venuesForCity } from "../v3/codex/CityDepth";
import { NINE_LEADS, getLead } from "../v3/codex/NineLeads";
import {
  CITIES, DATE_SPOTS, EARLY_END_DAY, EXPLORE_DATA, FINAL_DAY, ROUTE_END_DAY,
  ROUTE_START_DAY, exploreDataForCity,
} from "../v3/codex/WorldAtlas";
import { hasMetLead } from "../v3/systems/ChapterUnlock";
import { CONVERGENCE_DATE_SPOT, hasDatedToday, inConvergence } from "../v3/systems/Dates";
import { areDayScenesDone, buildDayScenes } from "../v3/systems/DayScene";
import { FESTIVALS, SIDE_ACTIVITIES } from "../v3/systems/SideActivities";
import { nextStoryDestination, type StoryDestination } from "./CampaignItinerary";
import type { GameData } from "./SaveSystem";
import { currentLateScene, lateDayDone } from "./StoryFlow";
import { worldVenueKey } from "./WorldExploreBridge";
import {
  WORLD_LAYOUT, type WorldInteractionPoint, type WorldPerson, type WorldPointKind,
} from "./World3DTypes";

export interface WorldSceneModel {
  venueKey: string;
  objective: string;
  points: WorldInteractionPoint[];
  people: WorldPerson[];
}

interface Pos { x: number; z: number }

const KIND_COLORS: Record<WorldPointKind, string> = {
  story: "#e63946", travel: "#4361ee", advance: "#2a9d8f", intro: "#e63946",
  explore: "#f4a261", venue: "#8d99ae", npc: "#06d6a0", lead: "#ff70a6",
  date: "#ff70a6", festival: "#ffb703", treasure: "#ffd60a", activity: "#7209b7",
  phone: "#118ab2",
};

/** NPC 代理配色轮换（男主用 LeadFigure 参数表，不用此表）。 */
const NPC_COLORS = ["#4cc9f0", "#f72585", "#ffd166", "#06d6a0", "#b5179e", "#ff9e00"] as const;

/** 约会点在活动牌西南侧的错开网格（间距 1.2m，九人汇合时正好 3×3）。 */
const DATE_OFFSETS: readonly Pos[] = [
  { x: -2.4, z: -1.8 }, { x: -1.2, z: -1.8 }, { x: 0, z: -1.8 },
  { x: -2.4, z: -0.6 }, { x: -1.2, z: -0.6 }, { x: 0, z: -0.6 },
  { x: -2.4, z: 0.6 }, { x: -1.2, z: 0.6 }, { x: 0, z: 0.6 },
];

/** 本城男主与锁线男主同场时的站位（第一位在 leadHome/story 旁）。 */
const LEAD_POSITIONS: readonly Pos[] = [
  WORLD_LAYOUT.leadHome, { x: -1.6, z: 5.2 }, { x: -3.2, z: 4.6 },
];

const INTRO_POINTS = [
  { label: "抵达纽约", detail: "航班落地，先去酒店办理入住。", pos: WORLD_LAYOUT.hotel },
  { label: "安顿下来", detail: "在 Heartline 酒店放下行李，准备去街上走走。", pos: WORLD_LAYOUT.hotel },
  { label: "走近戴维斯打招呼", detail: "时代广场拍摄现场，开始这段旅程的第一次对话。", pos: WORLD_LAYOUT.leadHome },
  { label: "与戴维斯的第一项选择", detail: "做出 Day 1 的第一项剧情选择。", pos: WORLD_LAYOUT.story },
  { label: "盖下第一枚印章", detail: "在纽约探索一处地点，盖下护照的第一枚印章。", pos: WORLD_LAYOUT.explore[0] },
] as const;

function clampPos(pos: Pos): Pos {
  const b = WORLD_LAYOUT.bounds;
  return {
    x: Math.min(b.maxX, Math.max(b.minX, pos.x)),
    z: Math.min(b.maxZ, Math.max(b.minZ, pos.z)),
  };
}

/** 已初遇判定：主线 M 完成，或关系层已有真实记录（好感/记忆/阶段推进）。 */
function metLead(data: GameData, leadId: string): boolean {
  if (hasMetLead(data.unlock, leadId) || data.rel.lockedLeadId === leadId) return true;
  const rel = data.rel.leads[leadId];
  return !!rel && (rel.affinity > 0 || rel.memories.length > 0 || rel.stage !== "acquaintance");
}

interface SceneContext {
  day: number;
  cityId: string;
  cityName: string;
  destination: StoryDestination | null;
  /** 主线在本城（含远程通话）时为 true；异城需先 travel。 */
  destinationHere: boolean;
  speakerLeadId: string | null;
  speakerLabel: string;
  location: string;
  period: string;
  convergence: boolean;
  canAdvance: boolean;
  /** 当日主线已完成但仍不能推进的原因（如 Day22 印章门槛）。 */
  advanceBlockedReason: string | null;
}

function sceneContext(data: GameData): SceneContext {
  const day = data.unlock.currentDay;
  const cityId = data.free.cityId;
  const destination = nextStoryDestination(data);
  const early = destination && day <= EARLY_END_DAY
    ? buildDayScenes(day).find((scene) => scene.id === destination.sceneId)
    : undefined;
  const late = destination && day > EARLY_END_DAY ? currentLateScene(data) : null;
  const lockedLeadId = data.rel.lockedLeadId;
  const speakerLeadId = early?.leadId ?? (late ? lockedLeadId : null);
  const speakerLabel = early
    ? getLead(early.leadId)?.localizedName ?? early.speaker
    : late && lockedLeadId && late.speaker === getLead(lockedLeadId)?.name
      ? getLead(lockedLeadId)?.localizedName ?? late.speaker
      : late?.speaker ?? "";
  // 与 StoryFlow.advanceStory 对齐：early 当日主线全完成；late 当日路线完成
  // （或结局已锁定）；Day32 不再推进。Day22 另有 6 枚印章门槛，单独标注。
  const mainDone = day <= EARLY_END_DAY
    ? areDayScenesDone(day, data.unlock)
    : lateDayDone(data.unlock) || data.rel.endingLocked;
  const stampCount = new Set(data.unlock.stamps).size;
  const stampBlocked = day === EARLY_END_DAY && mainDone && stampCount < 6;
  return {
    day,
    cityId,
    cityName: CITIES.find((city) => city.id === cityId)?.nameZh ?? cityId,
    destination,
    destinationHere: !!destination && destination.cityId === cityId,
    speakerLeadId,
    speakerLabel,
    location: early?.location ?? late?.location ?? "",
    period: early?.period ?? late?.period ?? "",
    convergence: inConvergence(data),
    canAdvance: data.intro.completed && day < FINAL_DAY && mainDone && !stampBlocked,
    advanceBlockedReason: stampBlocked
      ? `需要至少 6 枚护照印章才能进入锁线日（当前 ${stampCount} 枚），可通过旅行与探索补齐`
      : null,
  };
}

/** 一句话今日目标：开场 / 前往城市 / 主线地点 / 自由探索+回旅馆。 */
export function worldObjective(data: GameData): string {
  if (!data.intro.completed) {
    const step = Math.min(INTRO_POINTS.length - 1, Math.max(0, data.intro.step));
    return `开场 ${step + 1}/${INTRO_POINTS.length}：${INTRO_POINTS[step].label}`;
  }
  const ctx = sceneContext(data);
  if (data.rel.endingLocked) return `三十二天旅程已完成，在${ctx.cityName}自由探索`;
  if (ctx.destination && !ctx.destinationHere) {
    return `前往${ctx.destination.cityName}，继续 Day ${ctx.day} 主线`;
  }
  if (ctx.destination?.remote) return `接听戴维斯的远程通话（Day ${ctx.day} 主线）`;
  if (ctx.destination) {
    const where = ctx.location ? `前往${ctx.location}` : `继续 Day ${ctx.day} 主线`;
    const who = ctx.speakerLabel ? `，与${ctx.speakerLabel}把话说完` : "";
    return `${where}${who}`;
  }
  if (ctx.advanceBlockedReason) return `今日主线已完成：${ctx.advanceBlockedReason}`;
  if (ctx.canAdvance) return `今日主线已完成，自由探索后回旅馆休息，推进到 Day ${ctx.day + 1}`;
  return `在${ctx.cityName}自由探索，完成后回旅馆休息`;
}

function point(
  id: string, kind: WorldPointKind, label: string, detail: string, pos: Pos,
  extra: Partial<WorldInteractionPoint> = {},
): WorldInteractionPoint {
  const { x, z } = clampPos(pos);
  return { id, kind, label, detail, x, z, color: KIND_COLORS[kind], ...extra };
}

/** 保证点位不完全重叠：同坐标的后续点沿 x 错开（确定性、仍在 bounds 内）。 */
function dedupePointPositions(points: WorldInteractionPoint[]): WorldInteractionPoint[] {
  const used = new Set<string>();
  return points.map((p) => {
    let { x, z } = p;
    let guard = 0;
    while (used.has(`${x.toFixed(2)},${z.toFixed(2)}`) && guard < 12) {
      x += x > 10 ? -0.45 : 0.45;
      guard += 1;
    }
    const clamped = clampPos({ x, z });
    used.add(`${clamped.x.toFixed(2)},${clamped.z.toFixed(2)}`);
    return { ...p, ...clamped };
  });
}

function buildIntroModel(data: GameData, venueKey: string): WorldSceneModel {
  const step = Math.min(INTRO_POINTS.length - 1, Math.max(0, data.intro.step));
  const def = INTRO_POINTS[step];
  const people: WorldPerson[] = step >= 2
    ? [{
        id: "lead:davis", name: getLead("davis")?.localizedName ?? "戴维斯", leadId: "davis",
        ...clampPos(WORLD_LAYOUT.leadHome), marker: "!", important: true,
      }]
    : [];
  return {
    venueKey,
    objective: worldObjective(data),
    people,
    points: [point(`intro:${step}`, "intro", def.label, def.detail, def.pos, {
      important: true, marker: "!",
      payload: {
        step,
        ...(step === 2 || step === 3 ? { leadId: "davis" } : {}),
        ...(step === 4 ? { placeIndex: 0, venueKey } : {}),
      },
    })],
  };
}

export function buildWorldSceneModel(data: GameData): WorldSceneModel {
  const venueKey = worldVenueKey(data.free.cityId) ?? "davis";
  if (!data.intro.completed) return buildIntroModel(data, venueKey);

  const ctx = sceneContext(data);
  const { day, cityId } = ctx;
  const city = CITIES.find((item) => item.id === cityId);
  const points: WorldInteractionPoint[] = [];
  const people: WorldPerson[] = [];
  const leadPos = new Map<string, Pos>();

  // ---- 人物：男主 ------------------------------------------------------
  const addLeadPerson = (leadId: string, pos: Pos) => {
    if (leadPos.has(leadId)) return;
    const lead = getLead(leadId);
    if (!lead) return;
    const clamped = clampPos(pos);
    leadPos.set(leadId, clamped);
    const isSpeaker = ctx.destinationHere && !ctx.destination?.remote && ctx.speakerLeadId === leadId;
    people.push({
      id: `lead:${leadId}`, name: lead.localizedName, leadId, ...clamped,
      marker: isSpeaker ? "!" : metLead(data, leadId) ? "♥" : "?",
      ...(isSpeaker ? { important: true } : {}),
    });
  };

  if (ctx.convergence) {
    // 新加坡汇合段：九人全在广场弧线，当日主线说话人带「!」。
    NINE_LEADS.forEach((lead, index) => {
      addLeadPerson(lead.id, WORLD_LAYOUT.convergence[index] ?? WORLD_LAYOUT.leadHome);
    });
  } else {
    // 路线段/终章锁线男主在当前城市（站 leadHome/story 旁）；本城男主同场时错开。
    // 未初遇男主也可见、名字牌显示名字（gg 要看见人），marker 用「?」区分。
    const lockedPresent = data.rel.lockedLeadId && day >= ROUTE_START_DAY && day <= FINAL_DAY
      ? data.rel.lockedLeadId
      : null;
    const leadIds = [
      ...(lockedPresent ? [lockedPresent] : []),
      ...(city?.characterIds ?? []).filter((id) => id !== lockedPresent),
    ];
    leadIds.forEach((leadId, index) => {
      addLeadPerson(leadId, LEAD_POSITIONS[index] ?? { x: -3.2 - index, z: 4.6 });
    });
  }

  // ---- 人物：NPC（本城男主偶遇 NPC 与男主本人去重，不重复渲染）---------
  const npcPersonPos = new Map<string, Pos>();
  let npcIndex = 0;
  for (const npc of npcsForCity(cityId)) {
    if (npc.leadId && leadPos.has(npc.leadId)) continue;
    const pos = clampPos(WORLD_LAYOUT.npcs[npcIndex % WORLD_LAYOUT.npcs.length]);
    npcPersonPos.set(npc.id, pos);
    people.push({
      id: `npc:${npc.id}`, name: npc.name, npcId: npc.id,
      ...(npc.leadId ? { leadId: npc.leadId } : {}),
      ...pos, color: NPC_COLORS[npcIndex % NPC_COLORS.length], marker: "·",
    });
    npcIndex += 1;
  }

  // ---- 主线点：travel / phone / story ----------------------------------
  const destination = ctx.destination;
  if (destination && !ctx.destinationHere) {
    points.push(point(
      `travel:${destination.sceneId}`, "travel", `前往${destination.cityName}`,
      `Day ${day} 主线在${destination.cityName}，走近出发（行程已包含在剧情里）。`,
      WORLD_LAYOUT.travel,
      { important: true, marker: "!", payload: { sceneId: destination.sceneId, cityId: destination.cityId, day } },
    ));
  } else if (destination?.remote) {
    points.push(point(
      `phone:${destination.sceneId}`, "phone", "接听戴维斯的远程通话",
      `Day ${day} 主线是远程通话，不需要前往其他城市。`,
      WORLD_LAYOUT.phone,
      { important: true, marker: "!", payload: { sceneId: destination.sceneId, leadId: "davis", day } },
    ));
  } else if (destination) {
    const label = [ctx.speakerLabel, ctx.location].filter(Boolean).join(" · ") || `Day ${day} 主线`;
    points.push(point(
      `story:${destination.sceneId}`, "story", label,
      `Day ${day} 主线${ctx.period ? `（${ctx.period}）` : ""}：走近开始剧情。`,
      WORLD_LAYOUT.story,
      {
        important: true, marker: "!",
        payload: {
          sceneId: destination.sceneId, day,
          ...(ctx.speakerLeadId ? { leadId: ctx.speakerLeadId } : {}),
        },
      },
    ));
  }

  // ---- 旅馆槽：可推进时是 advance，否则是本城 hotel 场所点 --------------
  const venues = venuesForCity(cityId);
  const hotel = venues.find((venue) => venue.type === "hotel");
  if (ctx.canAdvance || ctx.advanceBlockedReason) {
    points.push(point(
      `advance:${day}`, "advance", "回旅馆休息 · 推进到下一天",
      ctx.advanceBlockedReason ?? `Day ${day} 主线已完成，回旅馆休息推进到 Day ${day + 1}。`,
      WORLD_LAYOUT.hotel,
      {
        important: true, marker: "!",
        ...(ctx.advanceBlockedReason ? { disabled: true } : {}),
        payload: { day, nextDay: day + 1, ...(hotel ? { venueId: hotel.id } : {}) },
      },
    ));
  } else if (hotel) {
    points.push(point(
      `venue:${hotel.id}`, "venue", hotel.name, hotel.description, WORLD_LAYOUT.hotel,
      { marker: "⌂", payload: { venueId: hotel.id, venueType: hotel.type } },
    ));
  }

  // ---- 探索三地点 + 寻宝小标记 ------------------------------------------
  const exploreData = exploreDataForCity(cityId) ?? EXPLORE_DATA[venueKey];
  const exploreUsed = data.free.exploreCountByDay[data.free.day] ?? 0;
  exploreData?.places.forEach((place, placeIndex) => {
    const pos = WORLD_LAYOUT.explore[placeIndex % WORLD_LAYOUT.explore.length];
    points.push(point(
      `explore:${venueKey}:${placeIndex}`, "explore", place.name, place.opening, pos,
      {
        marker: "◎",
        ...(exploreUsed >= 2 ? { disabled: true } : {}),
        payload: { placeIndex, venueKey },
      },
    ));
    points.push(point(
      `treasure:${venueKey}:${placeIndex}`, "treasure", `寻宝 · ${place.name}`,
      `城市寻宝：在「${place.name}」附近找找「${place.keepsake}」。`,
      { x: pos.x + 0.9, z: pos.z - 0.9 },
      { marker: "◆", payload: { placeIndex, venueKey, activityKind: "city_treasure" } },
    ));
  });

  // ---- 场所点（hotel 已在旅馆槽；hidden 未发现不放；dayLocked 标 disabled）
  venues.forEach((venue, index) => {
    if (venue.type === "hotel") return;
    if (venue.type === "hidden" && !data.free.hiddenPlaces.includes(venue.id)) return;
    const lockedUntil = venue.id === "brooklyn_studio" && day < 2 ? 2
      : venue.id === "screening_room" && day < 3 ? 3
      : null;
    points.push(point(
      `venue:${venue.id}`, "venue", venue.name,
      lockedUntil ? `Day ${lockedUntil} 起开放 · ${venue.description}` : venue.description,
      WORLD_LAYOUT.venues[index % WORLD_LAYOUT.venues.length],
      {
        ...(venue.type === "hidden" ? { marker: "◆" } : {}),
        ...(lockedUntil ? { disabled: true } : {}),
        payload: { venueId: venue.id, venueType: venue.type },
      },
    ));
  });

  // ---- NPC 点（与人物同位；同一人多个 NPC 入口时错开）--------------------
  const npcPointCount = new Map<string, number>();
  for (const npc of npcsForCity(cityId)) {
    const base = (npc.leadId ? leadPos.get(npc.leadId) : undefined)
      ?? npcPersonPos.get(npc.id)
      ?? WORLD_LAYOUT.npcs[0];
    const key = `${base.x.toFixed(2)},${base.z.toFixed(2)}`;
    const seen = npcPointCount.get(key) ?? 0;
    npcPointCount.set(key, seen + 1);
    const name = npc.leadId ? getLead(npc.leadId)?.localizedName ?? npc.name : npc.name;
    points.push(point(
      `npc:${npc.id}`, "npc", name, `${npc.role}：${npc.line}`,
      { x: base.x + seen * 0.9, z: base.z },
      {
        marker: "·",
        payload: { npcId: npc.id, ...(npc.leadId ? { leadId: npc.leadId } : {}) },
      },
    ));
  }

  // ---- 约会点 ------------------------------------------------------------
  const dateEntries: { leadId: string; spot: string; spotIndex: number }[] = ctx.convergence
    ? NINE_LEADS.map((lead) => ({ leadId: lead.id, spot: CONVERGENCE_DATE_SPOT, spotIndex: -1 }))
    : data.rel.lockedLeadId && day >= ROUTE_START_DAY && day <= ROUTE_END_DAY
      ? (DATE_SPOTS[data.rel.lockedLeadId] ?? []).map((spot, spotIndex) => ({
          leadId: data.rel.lockedLeadId!, spot, spotIndex,
        }))
      : (city?.characterIds ?? []).flatMap((leadId) =>
          (DATE_SPOTS[leadId] ?? []).map((spot, spotIndex) => ({ leadId, spot, spotIndex })));
  dateEntries.forEach((entry, index) => {
    const lead = getLead(entry.leadId);
    const offset = DATE_OFFSETS[index % DATE_OFFSETS.length];
    const ring = Math.floor(index / DATE_OFFSETS.length);
    const blockedReason = data.rel.endingLocked ? "结局已经结算"
      : data.rel.flags.includes("single_route") ? "独行路线不接受约会"
      : data.rel.lockedLeadId && data.rel.lockedLeadId !== entry.leadId ? "已经锁线其他人"
      : !metLead(data, entry.leadId) ? "先完成与他的初遇剧情"
      : hasDatedToday(data.unlock.completedSides, day, entry.leadId) ? "今天已经和他约过会了"
      : null;
    points.push(point(
      `date:${entry.leadId}:${entry.spotIndex}`, "date",
      `与${lead?.localizedName ?? entry.leadId}约会`,
      blockedReason ?? `在「${entry.spot}」单独待一会儿（每人每天一次）。`,
      { x: WORLD_LAYOUT.activity.x + offset.x, z: WORLD_LAYOUT.activity.z + offset.z - ring * 0.6 },
      {
        marker: "♥",
        ...(blockedReason ? { disabled: true } : {}),
        payload: { leadId: entry.leadId, spot: entry.spot, spotIndex: entry.spotIndex },
      },
    ));
  });

  // ---- 节日点 ------------------------------------------------------------
  const festival = FESTIVALS[day];
  if (festival && festival.cityId === cityId) {
    points.push(point(
      `festival:${day}`, "festival", festival.name, festival.note, WORLD_LAYOUT.festival,
      { marker: "✦", payload: { day, festival: festival.name, cityId, activityKind: "festival" } },
    ));
  }

  // ---- 城市活动牌 ----------------------------------------------------------
  const activityTitles = SIDE_ACTIVITIES.filter((a) => a.status === "playable").map((a) => a.title);
  points.push(point(
    `activity:${cityId}`, "activity", "城市活动",
    `支线活动：${activityTitles.slice(0, 4).join("、")}等。`,
    WORLD_LAYOUT.activity,
    { marker: "★", payload: { panel: "activities", cityId } },
  ));

  return {
    venueKey,
    objective: worldObjective(data),
    people,
    points: dedupePointPositions(points),
  };
}
