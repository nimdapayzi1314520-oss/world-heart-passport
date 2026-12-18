/**
 * 30 天 → 32 天排期存档迁移（SAVE_SCHEMA_VERSION 2 → 3）。
 *
 * 旧排期事件 id 按下表映射到新排期，映射只在版本门控下跑一次
 * （新旧 id 有碰撞，如旧 nine_day20_conor_b → 新 nine_day22_conor_b，
 * 而新存档的 nine_day22_* 是汇合 B 场，不能二次映射）。
 * 新增 Day3 启程场 / Day20 Davis 汇合场对已越过该节点的旧存档补记完成，
 * 不把玩家拽回去重打；汇合段中途的存档不补记 Davis 场，留待 Day20 亲历。
 * currentDay 按新排期最早未完成必需场景重算；未锁线封顶 Day22，
 * 保证印章门槛（推进 Day22→23 时校验）不被迁移绕过；已结局直接 Day32。
 * memory_burn 已移除：旧存档 endingId 迁移为 ne 并保留 endingLocked，
 * flags 中剥离该旗标（此清理与版本无关、幂等）。
 */

import { EARLY_END_DAY, FINAL_DAY, LOCK_DAY, ROUTE_END_DAY, ROUTE_START_DAY } from "../codex/WorldAtlas";
import { buildDayScenes } from "./DayScene";

export interface ScheduleBundle {
  unlock?: unknown;
  free?: unknown;
  rel?: unknown;
}

type Rec = Record<string, unknown>;

const isRec = (x: unknown): x is Rec => !!x && typeof x === "object" && !Array.isArray(x);
const strArr = (x: unknown): string[] | null =>
  Array.isArray(x) && x.every((i) => typeof i === "string") ? (x as string[]) : null;
const uniq = (a: readonly string[]) => Array.from(new Set(a));

/** 旧主线事件 id → 新 id（未列出的 davis/minato/jaewon/elian/conor 早期 id 不变）。 */
const MAIN_ID_MAP: Readonly<Record<string, string>> = {
  nine_day3_noah_m: "nine_day4_noah_m",
  nine_day4_noah_c: "nine_day5_noah_c",
  nine_day5_luca_m: "nine_day6_luca_m",
  nine_day6_luca_c: "nine_day7_luca_c",
  nine_day14_alonso_m: "nine_day16_alonso_m",
  nine_day15_alonso_c: "nine_day17_alonso_c",
  nine_day16_mikkel_m: "nine_day18_mikkel_m",
  nine_day17_mikkel_c: "nine_day19_mikkel_c",
  nine_day18_noah_b: "nine_day20_noah_b",
  nine_day18_luca_b: "nine_day20_luca_b",
  nine_day19_minato_b: "nine_day21_minato_b",
  nine_day19_jaewon_b: "nine_day21_jaewon_b",
  nine_day19_elian_b: "nine_day21_elian_b",
  nine_day20_conor_b: "nine_day22_conor_b",
  nine_day20_mikkel_b: "nine_day22_mikkel_b",
  nine_day20_alonso_b: "nine_day22_alonso_b",
  nine_day21_lock: "nine_day23_lock",
  nine_day30_final: "nine_day32_final",
};

export function mapMainEventId(id: string): string {
  const mapped = MAIN_ID_MAP[id];
  if (mapped) return mapped;
  let m = /^nine_day21_([a-z]+)_d$/.exec(id);
  if (m) return `nine_day${LOCK_DAY}_${m[1]}_d`;
  m = /^nine_day(2[2-9])_(route|single)$/.exec(id);
  if (m) return `nine_day${Number(m[1]) + 2}_${m[2]}`;
  m = /^nine_day(2[2-9])_([a-z]+)_route$/.exec(id);
  if (m) return `nine_day${Number(m[1]) + 2}_${m[2]}_route`;
  m = /^v4_late_completed_(2[1-9]|30)$/.exec(id);
  if (m) return `v4_late_completed_${Number(m[1]) + 2}`;
  return id;
}

/** 旧排期「行程位置」→ 新排期天数（通用带天数 token / 探索次数键）。 */
const OLD_DAY_TO_NEW: Readonly<Record<number, number>> = {
  1: 1, 2: 2, 3: 4, 4: 5, 5: 6, 6: 7, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11,
  12: 12, 13: 13, 14: 14, 15: 15, 16: 18, 17: 19, 18: 20, 19: 21, 20: 22,
  21: 23, 22: 24, 23: 25, 24: 26, 25: 27, 26: 28, 27: 29, 28: 30, 29: 31, 30: 32,
};

/** 节日 token 按新节日表改期（纽约冬夜市集 Day25→Day2 等）。 */
const FESTIVAL_DAY_MAP: Readonly<Record<number, number>> = { 5: 6, 10: 10, 15: 16, 20: 22, 25: 2, 30: 32 };

/** 约会 token 按角色早期窗口映射（Alonso 旧 Day14/15 与 Conor 同日，必须分开）。 */
function mapDateDay(day: number, leadId: string): number {
  const windows: Record<string, Record<number, number>> = {
    noah: { 3: 4, 4: 5 }, luca: { 5: 6, 6: 7 },
    alonso: { 14: 16, 15: 17 }, mikkel: { 16: 18, 17: 19 },
  };
  return windows[leadId]?.[day] ?? OLD_DAY_TO_NEW[day] ?? day;
}

/** 通用带天数 token 映射（completedSides / hiddenEvents / soloChallenges / flags / pivotal）。 */
export function mapDayToken(token: string): string {
  let m = /^festival_day(\d+)$/.exec(token);
  if (m) return `festival_day${FESTIVAL_DAY_MAP[Number(m[1])] ?? Number(m[1])}`;
  m = /^(date_dungeon_day|date_day)(\d+)_([a-z]+)$/.exec(token);
  if (m) return `${m[1]}${mapDateDay(Number(m[2]), m[3])}_${m[3]}`;
  m = /^(route_side_day|route_hidden_day|solo_route_day)(2[2-9])$/.exec(token);
  if (m) return `${m[1]}${Number(m[2]) + 2}`;
  m = /^(nine_route_day_|route_clear_|route_pause_)(2[2-9])$/.exec(token);
  if (m) return `${m[1]}${Number(m[2]) + 2}`;
  if (token === "nine_day21_done") return "nine_day23_done";
  m = /^(side_day|hidden_day|solo_day|encounter_day)(\d+)$/.exec(token);
  if (m) return `${m[1]}${OLD_DAY_TO_NEW[Number(m[2])] ?? Number(m[2])}`;
  return token;
}

function mapTokens(x: unknown): unknown {
  const arr = strArr(x);
  return arr ? uniq(arr.map(mapDayToken)) : x;
}

/** 记忆文本里的天数：只改可确证的路线日 / 告别日 / 约会日，其余原样保留。 */
function mapMemory(memory: string, leadId: string): string {
  let m = /^Day (2[2-9]) · /.exec(memory);
  if (m) return `Day ${Number(m[1]) + 2} · ${memory.slice(m[0].length)}`;
  if (/^Day 30 · /.test(memory) && memory.includes("好好告别")) {
    return `Day ${FINAL_DAY} · ${memory.slice("Day 30 · ".length)}`;
  }
  m = /^Day (\d+) · 约会手记/.exec(memory);
  if (m) return `Day ${mapDateDay(Number(m[1]), leadId)} · ${memory.slice(m[0].length - "约会手记".length)}`;
  return memory;
}

/** memory_burn 清理（幂等，与版本无关）：endingId→ne 保留 endingLocked，剥离旗标。 */
export function stripMemoryBurn(bundle: ScheduleBundle): ScheduleBundle {
  if (!isRec(bundle.rel)) return bundle;
  const rel = { ...bundle.rel };
  const flags = strArr(rel.flags);
  if (flags) rel.flags = flags.filter((f) => f !== "memory_burn");
  if (rel.endingId === "memory_burn") rel.endingId = "ne";
  return { ...bundle, rel };
}

export interface ScheduleMigrationResult {
  ok: boolean;
  bundle: ScheduleBundle;
  reason: string;
}

/**
 * 把一份旧排期（30 天）存档束映射到 32 天排期。调用方必须用存档版本号
 * 门控（只对旧版本调用），本函数不做版本判断。不修改入参。
 */
export function migrateScheduleBundle(input: ScheduleBundle): ScheduleMigrationResult {
  const bundle: ScheduleBundle = JSON.parse(JSON.stringify(input ?? {})) as ScheduleBundle;
  const unlock = isRec(bundle.unlock) ? bundle.unlock : null;
  if (!unlock) return { ok: true, bundle, reason: "无章节数据，留待校验拒绝" };
  const oldDay = unlock.currentDay;
  if (typeof oldDay !== "number" || !Number.isInteger(oldDay) || oldDay < 1 || oldDay > 30) {
    return { ok: false, bundle: input, reason: `旧存档 currentDay 非法（${String(oldDay)}），拒绝迁移以免伪造进度` };
  }
  const free = isRec(bundle.free) ? bundle.free : null;
  const rel = isRec(bundle.rel) ? bundle.rel : null;

  const completedRaw = strArr(unlock.completedMain) ?? [];
  const completed = new Set(completedRaw.map(mapMainEventId));
  unlock.completedSides = mapTokens(unlock.completedSides);
  unlock.hiddenEvents = mapTokens(unlock.hiddenEvents);
  unlock.soloChallenges = mapTokens(unlock.soloChallenges);

  let flags: string[] = [];
  let lockedLeadId: string | null = null;
  let endingLocked = false;
  let soloProgress = 0;
  const pivotalByLead = new Map<string, string[]>();
  if (rel) {
    flags = uniq((strArr(rel.flags) ?? []).map(mapDayToken));
    rel.flags = flags;
    lockedLeadId = typeof rel.lockedLeadId === "string" ? rel.lockedLeadId : null;
    endingLocked = rel.endingLocked === true;
    soloProgress = typeof rel.soloProgress === "number" && Number.isFinite(rel.soloProgress) ? rel.soloProgress : 0;
    if (isRec(rel.leads)) {
      for (const [leadId, rawLead] of Object.entries(rel.leads)) {
        if (!isRec(rawLead)) continue;
        const pivotal = uniq((strArr(rawLead.pivotalChoices) ?? []).map(mapDayToken));
        rawLead.pivotalChoices = pivotal;
        pivotalByLead.set(leadId, pivotal);
        const memories = strArr(rawLead.memories);
        if (memories) rawLead.memories = uniq(memories.map((mem) => mapMemory(mem, leadId)));
      }
    }
  }

  const lockedOrSingle = !!lockedLeadId || flags.includes("single_route")
    || flags.includes("nine_day23_done") || completed.has(`nine_day${LOCK_DAY}_lock`);

  // 新场景补记：已越过节点者不回头重打；汇合段中途不补记 Davis 场。
  if (oldDay >= 3 || completed.has("nine_day4_noah_m") || completed.has("nine_day6_luca_m")) {
    completed.add("nine_day3_davis_departure");
  }
  // 已锁线/已结局，或旧存档已到锁线日（oldDay>=21，已越过汇合段）补记；
  // 汇合段中途（旧 Day18-20）不补记，留待新 Day20 亲历。
  if (lockedOrSingle || endingLocked || oldDay >= 21) completed.add("nine_day20_davis_reunion");
  unlock.completedMain = Array.from(completed);

  // currentDay 重算：最早未完成必需场景；未锁线封顶 Day22 防绕印章门槛。
  let currentDay: number;
  if (endingLocked) {
    currentDay = FINAL_DAY;
  } else {
    let earliest: number | null = null;
    for (let day = 1; day <= EARLY_END_DAY; day++) {
      if (buildDayScenes(day).some((scene) => !completed.has(scene.id))) { earliest = day; break; }
    }
    if (earliest !== null) {
      currentDay = earliest;
    } else if (!lockedOrSingle) {
      currentDay = EARLY_END_DAY;
    } else if (lockedLeadId && !completed.has(`nine_day${LOCK_DAY}_${lockedLeadId}_d`)
      && !(pivotalByLead.get(lockedLeadId) ?? []).some((c) => c === "d_clear" || c === "d_steady")) {
      currentDay = LOCK_DAY;
    } else {
      const soloDoneCount = flags.includes("single_route")
        ? Math.max(0, Math.min(ROUTE_END_DAY - ROUTE_START_DAY + 1, soloProgress - 1)) : 0;
      currentDay = FINAL_DAY;
      for (let day = ROUTE_START_DAY; day <= ROUTE_END_DAY; day++) {
        const done = completed.has(`v4_late_completed_${day}`)
          || flags.includes(`nine_route_day_${day}`)
          || completed.has(`nine_day${day}_single`)
          || (lockedLeadId !== null && completed.has(`nine_day${day}_${lockedLeadId}_route`))
          || day - ROUTE_START_DAY < soloDoneCount;
        if (!done) { currentDay = day; break; }
      }
    }
  }
  unlock.currentDay = currentDay;

  if (free) {
    free.day = currentDay;
    if (isRec(free.exploreCountByDay)) {
      const counts: Record<string, number> = {};
      for (const [key, value] of Object.entries(free.exploreCountByDay)) {
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        const mapped = OLD_DAY_TO_NEW[Number(key)] ?? Number(key);
        // 旧 Day6/7 同落新 Day7：取较大值，不因迁移额外锁死当日探索。
        counts[String(mapped)] = Math.max(counts[String(mapped)] ?? 0, value);
      }
      free.exploreCountByDay = counts;
    }
  }

  return { ok: true, bundle: stripMemoryBurn(bundle), reason: `已按 32 天排期映射（Day ${oldDay} → Day ${currentDay}）` };
}
