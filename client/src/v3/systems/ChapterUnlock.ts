/**
 * 多条件章节解锁引擎 —— V3.0 新设计（不是历史原有系统）
 *
 * 对应总指令第六节：不再采用唯一线性剧情解锁方式。
 * 支持：主线任务 / 指定支线 / 好感度 / 护照印章 / 城市探索 / 隐藏事件 / 独行挑战。
 * 关键剧情与必要伏笔必须保留（requiredForeshadowing），避免自由探索破坏故事连贯性。
 */

import { DAY_COUNT, EARLY_END_DAY, FINAL_DAY, LOCK_DAY, SPECIAL_SCENES, TIMELINE_PAIRS } from "../codex/WorldAtlas";

export type UnlockKind =
  | "main_quest"
  | "side_quest"
  | "affinity"
  | "stamps"
  | "city_explore"
  | "hidden_event"
  | "solo_challenge";

export interface UnlockCondition {
  kind: UnlockKind;
  /** main_quest: 事件 id；side_quest: 支线 id；affinity: 男主 id；其余为计数或标识 */
  target?: string;
  threshold?: number;
  label: string;
}

export interface ChapterDefinition {
  day: number;
  title: string;
  /** 必须已经发生的关键剧情 id，任何解锁路径都不能绕过 */
  requiredForeshadowing: readonly string[];
  /** mode=all 需全部满足；mode=any 满足其一即可 */
  mode: "all" | "any";
  conditions: readonly UnlockCondition[];
}

export interface UnlockState {
  schemaVersion: 1;
  currentDay: number;
  completedMain: readonly string[];
  completedSides: readonly string[];
  affinity: Readonly<Record<string, number>>;
  stamps: readonly string[];
  exploredCities: readonly string[];
  hiddenEvents: readonly string[];
  soloChallenges: readonly string[];
}

/** The lock decision is recorded after entering the lock day, never as its own entry gate. */
export const LOCK_EVENT_ID = `nine_day${LOCK_DAY}_lock`;

export interface ConditionResult {
  condition: UnlockCondition;
  satisfied: boolean;
  detail: string;
}

export interface ChapterEvaluation {
  day: number;
  unlocked: boolean;
  foreshadowingOk: boolean;
  missingForeshadowing: readonly string[];
  results: readonly ConditionResult[];
  satisfiedCount: number;
  requiredCount: number;
  reason: string;
}

export function initialUnlockState(): UnlockState {
  return {
    schemaVersion: 1,
    currentDay: 1,
    completedMain: [],
    completedSides: [],
    affinity: {},
    stamps: [],
    exploredCities: [],
    hiddenEvents: [],
    soloChallenges: [],
  };
}

/**
 * 主线事件 id 规则：nine_day{day}_{leadId}_{type.toLowerCase()}；
 * Day3 T / Day20 R 两场 new-design 用覆盖表 id（nine_day3_davis_departure /
 * nine_day20_davis_reunion）。
 */
export function mainEventId(day: number, leadId: string, type: string): string {
  return SPECIAL_SCENES[`${day}:${leadId}:${type}`]?.id ?? `nine_day${day}_${leadId}_${type.toLowerCase()}`;
}

/** 是否已完成与该角色的初遇（M）主线。支线/偶遇/约会都以此为登场门槛。 */
export function hasMetLead(unlock: UnlockState, leadId: string): boolean {
  return unlock.completedMain.some((id) => /^nine_day\d+_/.test(id) && id.endsWith(`_${leadId}_m`));
}

/**
 * 生成 32 天章节定义。
 * - Day1-22：主线条件来自 TIMELINE_PAIRS，并附加替代解锁路径（支线/印章/探索/隐藏事件/独行挑战）。
 * - Day23：锁线日，入场只要求印章门槛，锁线选择本身不作入场条件。
 * - Day24-31：路线日，条件随章节变化，允许好感度或支线推进。
 * - Day32：最终章，要求锁线后的伏笔。
 */
export function buildChapters(): readonly ChapterDefinition[] {
  const chapters: ChapterDefinition[] = [];
  for (let day = 1; day <= DAY_COUNT; day++) {
    const mainConditions: UnlockCondition[] = (TIMELINE_PAIRS[day] ?? []).map(([leadId, type]) => ({
      kind: "main_quest" as const,
      target: mainEventId(day, leadId, type),
      label: `完成今日主线 · ${leadId} ${type}`,
    }));

    if (day <= EARLY_END_DAY) {
      const alternatives: UnlockCondition[] = [
        { kind: "side_quest", target: `side_day${day}`, label: `完成 Day ${day} 指定支线` },
        { kind: "stamps", threshold: Math.max(1, Math.ceil(day / 3)), label: `收集 ${Math.max(1, Math.ceil(day / 3))} 枚护照印章` },
        { kind: "city_explore", threshold: Math.max(1, Math.ceil(day / 5)), label: `探索 ${Math.max(1, Math.ceil(day / 5))} 座城市` },
        { kind: "hidden_event", target: `hidden_day${day}`, label: "触发本章隐藏事件" },
        { kind: "solo_challenge", target: `solo_day${day}`, label: "完成本章独行旅行挑战" },
      ];
      // 主线是默认路径；替代路径为「满足任一」的多条件解锁。
      chapters.push({
        day,
        title: `Day ${day} · 九国旅程`,
        requiredForeshadowing: day > 1 ? [mainEventId(1, "davis", "M")] : [],
        mode: "any",
        conditions: [...mainConditions, ...alternatives],
      });
    } else if (day === LOCK_DAY) {
      chapters.push({
        day,
        title: `Day ${LOCK_DAY} · 锁线抉择`,
        // 锁线选择发生在锁线日场景内，因此不能把它本身作为入场条件；
        // 否则会形成“先进入才能选择、先选择才能进入”的循环。
        requiredForeshadowing: [],
        mode: "all",
        conditions: [
          { kind: "stamps", threshold: 6, label: "至少 6 枚护照印章" },
        ],
      });
    } else if (day < DAY_COUNT) {
      chapters.push({
        day,
        title: `Day ${day} · 锁线后路线`,
        requiredForeshadowing: [LOCK_EVENT_ID],
        mode: "any",
        conditions: [
          { kind: "affinity", target: "active", threshold: 55, label: "攻略对象好感度达到 55" },
          { kind: "side_quest", target: `route_side_day${day}`, label: "完成当日路线支线" },
          { kind: "hidden_event", target: `route_hidden_day${day}`, label: "触发路线隐藏事件" },
          { kind: "solo_challenge", target: `solo_route_day${day}`, label: "完成独行路线挑战" },
        ],
      });
    } else {
      chapters.push({
        day,
        title: `Day ${FINAL_DAY} · 最终章`,
        requiredForeshadowing: [LOCK_EVENT_ID],
        mode: "any",
        conditions: [
          { kind: "main_quest", target: `nine_day${FINAL_DAY}_final`, label: "完成最终选择" },
          { kind: "solo_challenge", target: "solo_final", label: "完成独行最终挑战" },
        ],
      });
    }
  }
  return chapters;
}

export const CHAPTERS: readonly ChapterDefinition[] = buildChapters();

/** Record the lock-day choice without duplicating an existing unlock event. */
export function recordLockChoice(s: UnlockState): UnlockState {
  return withCompletedMain(s, LOCK_EVENT_ID);
}

function evaluateCondition(c: UnlockCondition, s: UnlockState): ConditionResult {
  const aff = (id?: string) => (id === "active" ? Math.max(0, ...Object.values(s.affinity)) : (id ? (s.affinity[id] ?? 0) : Math.max(0, ...Object.values(s.affinity))));
  switch (c.kind) {
    case "main_quest":
      return { condition: c, satisfied: !!c.target && s.completedMain.includes(c.target), detail: `主线 ${c.target ?? "-"} ${s.completedMain.includes(c.target ?? "") ? "已完成" : "未完成"}` };
    case "side_quest":
      return { condition: c, satisfied: !!c.target && s.completedSides.includes(c.target), detail: `支线 ${c.target ?? "-"} ${s.completedSides.includes(c.target ?? "") ? "已完成" : "未完成"}` };
    case "affinity":
      return { condition: c, satisfied: aff(c.target) >= (c.threshold ?? 55), detail: `好感度 ${aff(c.target)} / ${c.threshold ?? 55}` };
    case "stamps": {
      // 按集合计数，与显示端（GameView）一致：同一印章重复写入不重复计数。
      const stampCount = new Set(s.stamps).size;
      return { condition: c, satisfied: stampCount >= (c.threshold ?? 1), detail: `印章 ${stampCount} / ${c.threshold ?? 1}` };
    }
    case "city_explore":
      return { condition: c, satisfied: s.exploredCities.length >= (c.threshold ?? 1), detail: `探索城市 ${s.exploredCities.length} / ${c.threshold ?? 1}` };
    case "hidden_event":
      return { condition: c, satisfied: !!c.target && s.hiddenEvents.includes(c.target), detail: `隐藏事件 ${c.target ?? "-"} ${s.hiddenEvents.includes(c.target ?? "") ? "已触发" : "未触发"}` };
    case "solo_challenge":
      return { condition: c, satisfied: !!c.target && s.soloChallenges.includes(c.target), detail: `独行挑战 ${c.target ?? "-"} ${s.soloChallenges.includes(c.target ?? "") ? "已完成" : "未完成"}` };
  }
}

export function evaluateChapter(day: number, s: UnlockState): ChapterEvaluation {
  const chapter = CHAPTERS.find((c) => c.day === day);
  if (!chapter) return { day, unlocked: false, foreshadowingOk: false, missingForeshadowing: [], results: [], satisfiedCount: 0, requiredCount: 0, reason: "章节不存在" };
  const missingForeshadowing = chapter.requiredForeshadowing.filter((id) => !s.completedMain.includes(id));
  const foreshadowingOk = missingForeshadowing.length === 0;
  const results = chapter.conditions.map((c) => evaluateCondition(c, s));
  const needed = chapter.mode === "all" ? results.length : 1;
  const satisfiedCount = results.filter((r) => r.satisfied).length;
  const conditionsMet = chapter.mode === "all" ? satisfiedCount === results.length : satisfiedCount >= 1;
  const unlocked = foreshadowingOk && conditionsMet;
  const reason = !foreshadowingOk
    ? `关键伏笔未完成：${missingForeshadowing.join(", ")}`
    : conditionsMet ? "解锁条件已满足" : `条件未满足（需 ${needed} 项，已满足 ${satisfiedCount} 项）`;
  return { day, unlocked, foreshadowingOk, missingForeshadowing, results, satisfiedCount, requiredCount: needed, reason };
}

/** 推进到下一天：只接受顺序推进，且目标章节必须已解锁。 */
export function advanceChapter(s: UnlockState): { ok: boolean; state: UnlockState; reason: string } {
  if (s.currentDay >= DAY_COUNT) return { ok: false, state: s, reason: `已到达 Day ${DAY_COUNT}` };
  const next = s.currentDay + 1;
  const ev = evaluateChapter(next, s);
  if (!ev.unlocked) return { ok: false, state: s, reason: `Day ${next} 未解锁：${ev.reason}` };
  return { ok: true, state: { ...s, currentDay: next }, reason: `推进至 Day ${next}` };
}

/** 结构化存档校验，损坏时回退到初始状态而不是伪造进度。 */
export function validateUnlockState(input: unknown): { ok: boolean; state: UnlockState; reason: string } {
  if (!input || typeof input !== "object") return { ok: false, state: initialUnlockState(), reason: "非对象" };
  const v = input as Partial<UnlockState>;
  if (v.schemaVersion !== 1) return { ok: false, state: initialUnlockState(), reason: "schemaVersion 不匹配" };
  if (typeof v.currentDay !== "number" || !Number.isInteger(v.currentDay) || v.currentDay < 1 || v.currentDay > DAY_COUNT) {
    return { ok: false, state: initialUnlockState(), reason: "currentDay 非法" };
  }
  const arr = (x: unknown): string[] => Array.isArray(x) && x.every((i) => typeof i === "string") ? (x as string[]) : [];
  const affinity: Record<string, number> = {};
  if (v.affinity && typeof v.affinity === "object") {
    for (const [k, val] of Object.entries(v.affinity)) if (typeof val === "number" && Number.isFinite(val)) affinity[k] = val;
  }
  return {
    ok: true,
    state: {
      schemaVersion: 1, currentDay: v.currentDay,
      completedMain: arr(v.completedMain), completedSides: arr(v.completedSides),
      affinity, stamps: arr(v.stamps), exploredCities: arr(v.exploredCities),
      hiddenEvents: arr(v.hiddenEvents), soloChallenges: arr(v.soloChallenges),
    },
    reason: "有效",
  };
}

export function withCompletedMain(s: UnlockState, id: string): UnlockState {
  return s.completedMain.includes(id) ? s : { ...s, completedMain: [...s.completedMain, id] };
}
