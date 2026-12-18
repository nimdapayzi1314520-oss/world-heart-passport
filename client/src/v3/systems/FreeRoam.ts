/**
 * 纽约半开放世界样板引擎 —— V3.0 新设计（不是历史原有系统）
 *
 * 真实有状态实现：场所进入（按时段）、NPC 互动、日夜推进、快速旅行、
 * 隐藏地点、随机事件（确定性）、拍照打卡、旅行纪念品、护照印章、每日探索次数上限。
 * 历史规则：每日自由探索最多 2 次（index.html NineNationsRuntime.explore）。
 *
 * 第 4 批十城深度：十城均已按纽约同一结构展开可进入场所/NPC/随机事件
 * （数据在 codex/CityDepth.ts，全部 new-design）；历史探索地点仍在 WorldAtlas。
 */

import {
  exploreDataForCity, TIMES_OF_DAY,
  type ExploreChoice, type ExplorePlace, type RandomEvent, type TimeOfDay, type Venue,
} from "../codex/WorldAtlas";
import { eventsForCity, hiddenVenueForCity, npcById, venueById } from "../codex/CityDepth";
import { hasMetLead, type UnlockState } from "./ChapterUnlock";

export const MAX_EXPLORE_PER_DAY = 2;
export const MAX_ENERGY = 20;
export const START_FUNDS = 120;

export interface FreeRoamState {
  schemaVersion: 1;
  day: number;
  cityId: string;
  venueId: string | null;
  timeOfDay: TimeOfDay["id"];
  energy: number;
  funds: number;
  stamps: readonly string[];
  souvenirs: readonly string[];
  photos: readonly string[];
  hiddenPlaces: readonly string[];
  visitedVenues: readonly string[];
  npcTalks: readonly string[];
  exploreCountByDay: Readonly<Record<number, number>>;
  eventCursor: number;
  seenEvents: readonly string[];
  achievements: readonly string[];
  activeLeadId: string | null;
  affinity: Readonly<Record<string, number>>;
  log: readonly string[];
}

export interface ActionResult {
  ok: boolean;
  state: FreeRoamState;
  message: string;
  /** 供章节解锁引擎同步的增量 */
  unlockDelta?: {
    stamps?: string[];
    exploredCities?: string[];
    hiddenEvents?: string[];
    soloChallenges?: string[];
    affinity?: Record<string, number>;
    completedSides?: string[];
  };
}

export function initialFreeRoamState(day = 1): FreeRoamState {
  return {
    schemaVersion: 1, day, cityId: "new_york", venueId: null, timeOfDay: "morning",
    energy: 12, funds: START_FUNDS, stamps: [], souvenirs: [], photos: [],
    hiddenPlaces: [], visitedVenues: [], npcTalks: [], exploreCountByDay: {},
    eventCursor: 0, seenEvents: [], achievements: [], activeLeadId: null, affinity: {},
    log: [`Day ${day} · 抵达纽约，自由探索开始。`],
  };
}

function append(s: FreeRoamState, message: string): FreeRoamState {
  return { ...s, log: [...s.log.slice(-60), message] };
}
function fail(s: FreeRoamState, message: string): ActionResult {
  return { ok: false, state: append(s, `✗ ${message}`), message };
}
function ok(s: FreeRoamState, message: string, unlockDelta?: ActionResult["unlockDelta"]): ActionResult {
  return { ok: true, state: append(s, `✓ ${message}`), message, unlockDelta };
}

/** 场所是否在当前时段营业；未营业则拒绝进入（不是空按钮）。 */
export function venueIsOpen(venue: Venue, time: TimeOfDay["id"]): boolean {
  return venue.openHours.includes(time);
}

export function enterVenue(s: FreeRoamState, venueId: string): ActionResult {
  const venue = venueById(venueId);
  if (!venue) return fail(s, `场所 ${venueId} 不存在`);
  if (venue.cityId !== s.cityId) return fail(s, `${venue.name} 不在当前城市`);
  if (venue.type === "hidden" && !s.hiddenPlaces.includes(venue.id)) return fail(s, `${venue.name} 尚未发现`);
  if (!venueIsOpen(venue, s.timeOfDay)) return fail(s, `${venue.name} 在${TIMES_OF_DAY.find((t) => t.id === s.timeOfDay)?.label ?? s.timeOfDay}不开放（开放：${venue.openHours.join("/")}）`);
  if (s.energy < 1) return fail(s, "精力不足，先休息一下");
  const visited = s.visitedVenues.includes(venueId) ? s.visitedVenues : [...s.visitedVenues, venueId];
  let next: FreeRoamState = { ...s, venueId, energy: Math.max(0, s.energy - 1), visitedVenues: visited };
  const delta: NonNullable<ActionResult["unlockDelta"]> = {};
  const hiddenAchievement = venue.id === "rooftop_hidden" ? "hidden_rooftop" : `hidden_${venue.id}`;
  if (venue.type === "hidden" && !s.achievements.includes(hiddenAchievement)) {
    next = { ...next, achievements: [...next.achievements, hiddenAchievement] };
    delta.hiddenEvents = [`hidden_${venueId}`];
  }
  return ok(next, `进入 ${venue.name}（${venue.description}）`, delta);
}

/** 日夜推进：夜晚之后回到次日清晨并重置当日探索次数。 */
export function advanceTime(s: FreeRoamState): ActionResult {
  const idx = TIMES_OF_DAY.findIndex((t) => t.id === s.timeOfDay);
  const nextIdx = idx + 1;
  if (nextIdx < TIMES_OF_DAY.length) {
    const t = TIMES_OF_DAY[nextIdx];
    return ok({ ...s, timeOfDay: t.id }, `时间推进到${t.label}`);
  }
  const day = s.day + 1;
  return ok({ ...s, day, timeOfDay: "morning", energy: Math.min(MAX_ENERGY, s.energy + 6), exploreCountByDay: { ...s.exploreCountByDay, [day]: 0 }, venueId: null },
    `进入 Day ${day} 清晨，精力恢复`);
}

export function restAtVenue(s: FreeRoamState): ActionResult {
  if (!s.venueId) return fail(s, "需要先进入一个场所才能休息");
  return ok({ ...s, energy: Math.min(MAX_ENERGY, s.energy + 3) }, "休息，精力 +3");
}

/**
 * NPC 互动：真实记录对话。本城男主偶遇（npc.leadId）首次对话发一次
 * 好感 +2、切换同行者并发现本城隐藏场所，重复对话不刷数值。
 * 传入 unlock 时，未完成主线初遇的男主只作普通对话（不提前召唤）；
 * Davis 时代广场初遇由开场流程调用（不传 unlock），与书店偶遇共用一次。
 */
export function talkToNpc(s: FreeRoamState, npcId: string, unlock?: UnlockState): ActionResult {
  const npc = npcById(npcId);
  if (!npc) return fail(s, `NPC ${npcId} 不存在`);
  if (npc.cityId !== s.cityId) return fail(s, `${npc.name} 不在当前城市`);
  if (s.venueId !== npc.venueId) return fail(s, `需要先进入 ${venueById(npc.venueId)?.name ?? npc.venueId} 才能遇到 ${npc.name}`);
  const delta: NonNullable<ActionResult["unlockDelta"]> = {};
  const alreadyTalked = s.npcTalks.includes(npcId);
  let next: FreeRoamState = { ...s, npcTalks: alreadyTalked ? s.npcTalks : [...s.npcTalks, npcId] };
  let suffix = alreadyTalked ? "（已经聊过）" : "";
  if (npc.leadId) {
    const leadId = npc.leadId;
    const met = !unlock || hasMetLead(unlock, leadId);
    // 同一男主的多个偶遇 NPC（如 Davis 时代广场/书店）共用一次奖励。
    // 奖励标记独立于 npcTalks：初遇前先聊过，初遇后仍可领这一次。
    // 旧存档只有 Davis 偶遇 NPC，用 npcTalks 兼容其已领状态。
    const rewardGiven = s.achievements.includes(`lead_encounter_${leadId}`)
      || (leadId === "davis" && s.npcTalks.some((id) => npcById(id)?.leadId === "davis"));
    if (met && !rewardGiven) {
      const value = (next.affinity[leadId] ?? 0) + 2;
      next = { ...next, activeLeadId: leadId, affinity: { ...next.affinity, [leadId]: value },
        achievements: [...next.achievements, `lead_encounter_${leadId}`] };
      delta.affinity = { [leadId]: value };
      suffix = ` · ${npc.name} 好感度 ${value}`;
      const hidden = hiddenVenueForCity(s.cityId);
      if (hidden && !next.hiddenPlaces.includes(hidden.id)) {
        next = { ...next, hiddenPlaces: [...next.hiddenPlaces, hidden.id] };
        suffix += ` · 发现隐藏地点「${hidden.name}」`;
      }
    } else if (!met) {
      suffix = "（你们还没有正式认识，先完成他的初遇剧情）";
    }
  }
  return ok(next, `${npc.name}：「${npc.line}」${suffix}`, delta);
}

/** 拍照打卡：同一地点只记录一次，真实写入 photos。 */
export function takePhoto(s: FreeRoamState, subject: string): ActionResult {
  const key = `${s.cityId}:${s.venueId ?? "street"}:${subject}`;
  if (s.photos.includes(key)) return fail(s, "这里已经拍过同一张打卡照了");
  const delta: NonNullable<ActionResult["unlockDelta"]> = {};
  const next = { ...s, photos: [...s.photos, key] };
  delta.hiddenEvents = [`photo_${subject}`];
  return ok(next, `拍照打卡：${subject}（第 ${next.photos.length} 张）`, delta);
}

/** 快速旅行：仅允许已解锁城市（已探索过或持有对应印章）。 */
export function fastTravel(s: FreeRoamState, cityId: string, unlockedCityIds: readonly string[]): ActionResult {
  if (cityId === s.cityId) return fail(s, "已经在当前城市");
  if (s.funds < 15) return fail(s, "快速旅行需要 15 旅行资金");
  if (!unlockedCityIds.includes(cityId)) return fail(s, `城市 ${cityId} 尚未解锁`);
  return ok({ ...s, cityId, venueId: null, funds: s.funds - 15, energy: Math.max(0, s.energy - 2) }, `快速旅行前往 ${cityId}，花费 15`);
}

/** 确定性随机事件：同一 (city, day, venue, cursor) 一定得到同一事件，便于测试与复现。 */
export function deterministicEvent(s: FreeRoamState): RandomEvent {
  const pool = eventsForCity(s.cityId);
  const seed = `${s.cityId}|${s.day}|${s.venueId ?? "street"}|${s.eventCursor}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return pool[(h >>> 0) % pool.length];
}

export function triggerRandomEvent(s: FreeRoamState): ActionResult {
  // 事件池按当前城市取数（十城各有自己的池），不在异国触发别城事件。
  if (eventsForCity(s.cityId).length === 0) return fail(s, "当前城市没有可触发的随机事件");
  const ev = deterministicEvent(s);
  if (s.seenEvents.includes(ev.id)) {
    return fail({ ...s, eventCursor: s.eventCursor + 1 }, `随机事件「${ev.title}」已经触发过，继续寻找下一段空白`);
  }
  let next: FreeRoamState = { ...s, eventCursor: s.eventCursor + 1, seenEvents: [...s.seenEvents, ev.id] };
  const delta: NonNullable<ActionResult["unlockDelta"]> = {};
  if (ev.effect === "energy") {
    next = { ...next, energy: Math.min(MAX_ENERGY, next.energy + 2) };
  } else if (ev.effect === "stamp") {
    const stamp = ev.id === "lost_stamp" ? "遗落的印章册" : ev.reward;
    if (!next.stamps.includes(stamp)) { next = { ...next, stamps: [...next.stamps, stamp] }; delta.stamps = [stamp]; }
  } else if (ev.effect === "souvenir") {
    const keepsake = ev.id === "busker" ? "一段即兴演奏录音" : ev.reward;
    if (!next.souvenirs.includes(keepsake)) next = { ...next, souvenirs: [...next.souvenirs, keepsake] };
  } else if (ev.effect === "hidden") {
    const hidden = hiddenVenueForCity(s.cityId);
    if (hidden && !next.hiddenPlaces.includes(hidden.id)) {
      next = { ...next, hiddenPlaces: [...next.hiddenPlaces, hidden.id] };
      delta.hiddenEvents = [hidden.id === "rooftop_hidden" ? "hidden_rooftop" : `hidden_${hidden.id}`];
    }
  }
  return ok(next, `随机事件：${ev.title} — ${ev.text} 奖励：${ev.reward}`, delta);
}

/**
 * 探索历史地点：应用 index.html 的真实 choice.effects，受每日 2 次上限约束。
 * 返回地点文本与结果文本，供 UI 实际呈现（不是静态截图/空按钮）。
 */
export function explorePlace(s: FreeRoamState, placeIndex: number, choiceId: ExploreChoice["id"], unlock?: UnlockState): ActionResult & { place?: ExplorePlace; choice?: ExploreChoice } {
  const data = exploreDataForCity(s.cityId);
  if (!data) return fail(s, "当前城市没有探索地点");
  const used = s.exploreCountByDay[s.day] ?? 0;
  if (used >= MAX_EXPLORE_PER_DAY) return { ...fail(s, `今日自由探索已达上限 ${MAX_EXPLORE_PER_DAY} 次`), place: undefined, choice: undefined };
  const p = data.places[placeIndex];
  if (!p) return { ...fail(s, `探索地点 ${placeIndex} 不存在`), place: undefined, choice: undefined };
  const c = p.choices.find((x) => x.id === choiceId);
  if (!c) return { ...fail(s, `选项 ${choiceId} 不存在`), place: undefined, choice: undefined };
  // 偶遇以主线初遇为门槛：未登场角色不能被「熟悉的背影」提前召唤。
  // 无 unlock 证据时按未初遇处理，调用方须传入真实解锁状态。
  if (p.encounterId && c.id === "talk" && !(unlock && hasMetLead(unlock, p.encounterId))) {
    return { ...fail(s, "你们还没有正式认识，先完成他的初遇剧情"), place: p, choice: c };
  }
  if (s.energy < 2) return { ...fail(s, "精力不足，需要至少 2 点"), place: p, choice: c };

  let next: FreeRoamState = { ...s, energy: Math.max(0, s.energy - 2), exploreCountByDay: { ...s.exploreCountByDay, [s.day]: used + 1 } };
  const delta: NonNullable<ActionResult["unlockDelta"]> = {};
  // 历史 effects 中只有 E（精力）与 A（好感）有实际存储字段并在此生效；
  // S/I/T 无存储，界面文案也不再宣称它们提升（见 WorldAtlas 预览文案）。
  next = { ...next, energy: Math.min(MAX_ENERGY, next.energy + (c.effects.E ?? 0)) };
  if (!next.souvenirs.includes(p.keepsake)) next = { ...next, souvenirs: [...next.souvenirs, p.keepsake] };
  // 只有主动走近交谈才算偶遇：观察/休息不切换同行者、不加好感。
  if (p.encounterId && c.id === "talk") {
    const value = (next.affinity[p.encounterId] ?? 0) + (c.effects.A ?? 0);
    next = { ...next, activeLeadId: p.encounterId, affinity: { ...next.affinity, [p.encounterId]: value } };
    delta.affinity = { [p.encounterId]: value };
  }
  if (c.id === "observe" && !next.stamps.includes(`${data.city} · 观察`)) {
    next = { ...next, stamps: [...next.stamps, `${data.city} · 观察`] };
    delta.stamps = [`${data.city} · 观察`];
  }
  if (!next.achievements.includes(`explore_${data.key}_${placeIndex}`)) {
    next = { ...next, achievements: [...next.achievements, `explore_${data.key}_${placeIndex}`] };
  }
  delta.exploredCities = [next.cityId];
  delta.completedSides = [`explore_${data.key}_${placeIndex}`];
  return { ...ok(next, `${p.name} · ${c.preview}。${c.outcome}`, delta), place: p, choice: c };
}

/** 把自由探索产生的增量同步到章节解锁状态（系统之间的真实连接）。 */
export function syncUnlock(unlock: UnlockState, delta: ActionResult["unlockDelta"]): UnlockState {
  if (!delta) return unlock;
  const uniq = (a: readonly string[], b?: readonly string[]) => Array.from(new Set([...a, ...(b ?? [])]));
  const affinity = { ...unlock.affinity };
  if (delta.affinity) for (const [k, v] of Object.entries(delta.affinity)) affinity[k] = v;
  return {
    ...unlock,
    stamps: uniq(unlock.stamps, delta.stamps),
    exploredCities: uniq(unlock.exploredCities, delta.exploredCities),
    hiddenEvents: uniq(unlock.hiddenEvents, delta.hiddenEvents),
    soloChallenges: uniq(unlock.soloChallenges, delta.soloChallenges),
    completedSides: uniq(unlock.completedSides, delta.completedSides),
    affinity,
  };
}

export function validateFreeRoamState(input: unknown): { ok: boolean; state: FreeRoamState; reason: string } {
  const fresh = initialFreeRoamState();
  if (!input || typeof input !== "object") return { ok: false, state: fresh, reason: "非对象" };
  const v = input as Partial<FreeRoamState>;
  if (v.schemaVersion !== 1) return { ok: false, state: fresh, reason: "schemaVersion 不匹配" };
  if (typeof v.day !== "number" || !Number.isInteger(v.day) || v.day < 1) return { ok: false, state: fresh, reason: "day 非法" };
  const strArr = (x: unknown) => Array.isArray(x) && x.every((i) => typeof i === "string") ? (x as string[]) : [];
  const num = (x: unknown, d: number) => typeof x === "number" && Number.isFinite(x) ? x : d;
  const tod = TIMES_OF_DAY.find((t) => t.id === v.timeOfDay)?.id ?? "morning";
  const counts: Record<number, number> = {};
  if (v.exploreCountByDay && typeof v.exploreCountByDay === "object") {
    for (const [k, val] of Object.entries(v.exploreCountByDay)) if (typeof val === "number" && Number.isFinite(val)) counts[Number(k)] = val;
  }
  const affinity: Record<string, number> = {};
  if (v.affinity && typeof v.affinity === "object") for (const [k, val] of Object.entries(v.affinity)) if (typeof val === "number" && Number.isFinite(val)) affinity[k] = val;
  return {
    ok: true,
    state: {
      schemaVersion: 1, day: v.day, cityId: typeof v.cityId === "string" ? v.cityId : fresh.cityId,
      venueId: typeof v.venueId === "string" ? v.venueId : null, timeOfDay: tod,
      energy: Math.max(0, Math.min(MAX_ENERGY, num(v.energy, fresh.energy))), funds: Math.max(0, num(v.funds, fresh.funds)),
      stamps: strArr(v.stamps), souvenirs: strArr(v.souvenirs), photos: strArr(v.photos),
      hiddenPlaces: strArr(v.hiddenPlaces), visitedVenues: strArr(v.visitedVenues), npcTalks: strArr(v.npcTalks),
      exploreCountByDay: counts, eventCursor: Math.max(0, num(v.eventCursor, 0)), seenEvents: strArr(v.seenEvents), achievements: strArr(v.achievements),
      activeLeadId: typeof v.activeLeadId === "string" ? v.activeLeadId : null, affinity, log: strArr(v.log).slice(-60),
    },
    reason: "有效",
  };
}
