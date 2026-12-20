/**
 * 恋爱养成与多结局引擎 —— V4.0
 *
 * 历史恢复部分（restored）：
 *   - 结局优先级 he → be → single_he → ne → 默认 ne（历史 memory_burn 不可达，已移除）
 *   - HE 门槛历史 A55/T65/C50/S45/I50（js/core/build-config.js）；gg 2026-12-18 下调为 A45/T55，见 HE_*_THRESHOLD
 *   - 每位男主的三枚正向核心旗标、三枚负向旗标、boundaryBrokenCount ≤ 0（nineNationsCharacters）
 *   - 锁线旗标 nine_day23_done / single_route、最终旗标 final_commit / final_part / final_self
 * V4.0 新设计部分（new-design，不冒充历史）：
 *   - 信任度 trust、关系阶段、人物记忆、约会反馈、独行好结局阈值
 */

import { NINE_LEADS, getLead, ENDING_PRIORITY, type EndingId } from "../codex/NineLeads";

export type RelationStage = "acquaintance" | "familiar" | "close" | "romantic" | "locked" | "parted";

export interface LeadRelation {
  affinity: number;
  trust: number;
  stage: RelationStage;
  memories: readonly string[];
  positiveFlags: readonly string[];
  negativeFlags: readonly string[];
  boundaryBrokenCount: number;
  dates: number;
  /** 关键选择是否已在后续剧情中生效（不是只改文字） */
  pivotalChoices: readonly string[];
}

export interface RelationshipState {
  schemaVersion: 1;
  leads: Readonly<Record<string, LeadRelation>>;
  lockedLeadId: string | null;
  flags: readonly string[];
  soloProgress: number;
  /** 独行路线的记忆（不挂在任何角色名下）；旧存档无此字段时按空数组读入。 */
  soloMemories: readonly string[];
  endingId: EndingId | null;
  endingLocked: boolean;
}

export interface RelationDelta {
  affinity?: number;
  trust?: number;
  positiveFlag?: string;
  negativeFlag?: string;
  memory?: string;
  boundaryBroken?: boolean;
  date?: boolean;
  pivotalChoice?: string;
  stage?: RelationStage;
}

function emptyRelation(): LeadRelation {
  return { affinity: 0, trust: 0, stage: "acquaintance", memories: [], positiveFlags: [], negativeFlags: [], boundaryBrokenCount: 0, dates: 0, pivotalChoices: [] };
}

export function initialRelationshipState(): RelationshipState {
  const leads: Record<string, LeadRelation> = {};
  for (const l of NINE_LEADS) leads[l.id] = emptyRelation();
  return { schemaVersion: 1, leads, lockedLeadId: null, flags: [], soloProgress: 0, soloMemories: [], endingId: null, endingLocked: false };
}

function uniq<T>(a: readonly T[], b?: readonly T[]): T[] { return Array.from(new Set([...a, ...(b ?? [])])); }

/** 应用一次真实的关系变化（数值、旗标、记忆、边界、关键选择）。 */
export function adjustRelation(s: RelationshipState, leadId: string, d: RelationDelta): RelationshipState {
  if (!getLead(leadId)) return s;
  const cur = s.leads[leadId] ?? emptyRelation();
  const next: LeadRelation = {
    affinity: cur.affinity + (d.affinity ?? 0),
    trust: cur.trust + (d.trust ?? 0),
    stage: d.stage ?? cur.stage,
    memories: uniq(cur.memories, d.memory ? [d.memory] : []),
    positiveFlags: uniq(cur.positiveFlags, d.positiveFlag ? [d.positiveFlag] : []),
    negativeFlags: uniq(cur.negativeFlags, d.negativeFlag ? [d.negativeFlag] : []),
    boundaryBrokenCount: cur.boundaryBrokenCount + (d.boundaryBroken ? 1 : 0),
    dates: cur.dates + (d.date ? 1 : 0),
    pivotalChoices: uniq(cur.pivotalChoices, d.pivotalChoice ? [d.pivotalChoice] : []),
  };
  return { ...s, leads: { ...s.leads, [leadId]: next } };
}

/**
 * Day23 锁线门槛（gg 2026-12-18 拍板降低，取代历史 A60/T55）：
 * 九人主线 M/C/B 全 positive 均为好感 16 / 信任 22，一次正式约会
 * 好感 +9~10 / 信任 +8~10。门槛 24/28 使认真走主线 + 1 次约会即可
 * 锁线并留余量（最差组合 25/30），主线 alone 或 distant 为主达不到。
 * 正向旗标、边界 0 等其他条件不变。
 */
export const LOCK_AFFINITY_THRESHOLD = 24;
export const LOCK_TRUST_THRESHOLD = 28;

/** 锁线门槛与当前差距的界面文案（选择处明示，玩家知道还差多少、约会可补）。 */
export function lockRequirementSummary(s: RelationshipState, leadId: string): string {
  const lead = getLead(leadId);
  if (!lead) return "角色不存在";
  const r = s.leads[leadId] ?? emptyRelation();
  const base = `好感 ${r.affinity}/${LOCK_AFFINITY_THRESHOLD} · 信任 ${r.trust}/${LOCK_TRUST_THRESHOLD}`;
  const gaps: string[] = [];
  if (r.affinity < LOCK_AFFINITY_THRESHOLD) gaps.push(`好感还差 ${LOCK_AFFINITY_THRESHOLD - r.affinity}`);
  if (r.trust < LOCK_TRUST_THRESHOLD) gaps.push(`信任还差 ${LOCK_TRUST_THRESHOLD - r.trust}`);
  if (!lead.keyFlags.positive.some((f) => r.positiveFlags.includes(f))) gaps.push("缺少正向核心旗标（主线认真回应可得）");
  if (r.boundaryBrokenCount > 0) gaps.push("存在越界记录");
  return gaps.length === 0 ? `${base} · 已满足锁线条件` : `${base} · ${gaps.join("、")}，约会可提升好感与信任`;
}

export function canLockRoute(s: RelationshipState, leadId: string): { ok: boolean; reason: string } {
  const lead = getLead(leadId);
  if (!lead) return { ok: false, reason: "角色不存在" };
  if (s.lockedLeadId) return { ok: false, reason: "已经锁定路线" };
  const r = s.leads[leadId] ?? emptyRelation();
  const hasPositive = lead.keyFlags.positive.some((f) => r.positiveFlags.includes(f));
  if (r.affinity < LOCK_AFFINITY_THRESHOLD) return { ok: false, reason: `好感度 ${r.affinity} / ${LOCK_AFFINITY_THRESHOLD}，还差 ${LOCK_AFFINITY_THRESHOLD - r.affinity}（约会可提升）` };
  if (r.trust < LOCK_TRUST_THRESHOLD) return { ok: false, reason: `信任度 ${r.trust} / ${LOCK_TRUST_THRESHOLD}，还差 ${LOCK_TRUST_THRESHOLD - r.trust}（约会可提升）` };
  if (!hasPositive) return { ok: false, reason: "缺少至少一枚正向核心旗标" };
  if (r.boundaryBrokenCount > 0) return { ok: false, reason: "存在越界记录，不能锁线" };
  return { ok: true, reason: "满足锁线条件" };
}

export function lockRoute(s: RelationshipState, leadId: string): RelationshipState {
  const check = canLockRoute(s, leadId);
  if (!check.ok) return s;
  return {
    ...s,
    lockedLeadId: leadId,
    flags: uniq(s.flags, ["nine_day23_done"]),
    leads: { ...s.leads, [leadId]: { ...(s.leads[leadId] ?? emptyRelation()), stage: "locked", pivotalChoices: uniq(s.leads[leadId]?.pivotalChoices ?? [], ["lock_route"]) } },
  };
}

export function chooseSingleRoute(s: RelationshipState): RelationshipState {
  return { ...s, lockedLeadId: null, flags: uniq(s.flags, ["nine_day23_done", "single_route"]) };
}

export function addFlag(s: RelationshipState, flag: string): RelationshipState {
  return { ...s, flags: uniq(s.flags, [flag]) };
}

/** 是否已明确确认排他关系（Day29 直接确认，或 Day31 补确认）。 */
export function hasExclusivityConfirmed(s: RelationshipState, leadId: string): boolean {
  const r = s.leads[leadId] ?? emptyRelation();
  return s.flags.includes("exclusivity_confirmed") || r.pivotalChoices.includes("exclusivity_confirmed");
}

/**
 * 排他确认是否仍处于暂缓（gg 2026-12-18 拍板，new-design）：
 * Day29 暂缓后 Day31 还有一次补确认机会；补确认后暂缓状态清除，
 * 不再阻断 HE。两次都不确认则保持暂缓，HE 不可达。
 */
export function isExclusivityPaused(s: RelationshipState, leadId: string): boolean {
  const r = s.leads[leadId] ?? emptyRelation();
  const paused = s.flags.includes("exclusivity_paused") || r.pivotalChoices.includes("exclusivity_paused");
  return paused && !hasExclusivityConfirmed(s, leadId);
}

/** 写入排他确认并清除暂缓状态（Day29 确认与 Day31 补确认共用）。 */
export function confirmExclusivity(s: RelationshipState, leadId: string): RelationshipState {
  const cur = s.leads[leadId] ?? emptyRelation();
  return {
    ...s,
    flags: uniq(s.flags.filter((f) => f !== "exclusivity_paused"), ["exclusivity_confirmed"]),
    leads: {
      ...s.leads,
      [leadId]: {
        ...cur,
        pivotalChoices: uniq(cur.pivotalChoices.filter((c) => c !== "exclusivity_paused"), ["exclusivity_confirmed"]),
      },
    },
  };
}

/** 独行进度（用于 single_he 判定，独行是完整路线而非残缺路线）。记忆写入 soloMemories 落盘。 */
export function advanceSolo(s: RelationshipState, memory?: string): RelationshipState {
  return {
    ...s,
    soloProgress: s.soloProgress + 1,
    soloMemories: memory ? uniq(s.soloMemories ?? [], [memory]) : (s.soloMemories ?? []),
  };
}

export interface EndingResult {
  id: EndingId;
  name: string;
  description: string;
  characterId: string | null;
  reason: string;
}

const ENDING_META: Record<EndingId, { name: string; description: string }> = {
  he: { name: "同行", description: "数值、核心正向旗标和边界都成立。结局由判定器给出，不写在剧情选项上。" },
  be: { name: "离别", description: "这段关系已经结束：可能是主动选择就此别过，也可能是关键负向旗标或越界记录压过了关系。" },
  ne: { name: "普通旅行结局", description: "旅程完成，关系停在尚未明确的位置。" },
  single_he: { name: "独行好结局", description: "不进入排他关系，也完整走完属于自己的旅程。" },
};

/**
 * HE 数值门槛（gg 2026-12-18 拍板下调，取代历史 A55/T65）：
 * 稳妥路径模拟——主线全 steady（好感 10/信任 16）+ 2 次约会 + D 事件 steady
 * + 路线段 7 clear/1 pause = 好感 51/信任 63；旧门槛 55/65 使该路径数值上
 * 不可达（全 positive + 1 次约会也只有 55/64）。新门槛 45/55 使认真路径
 * （含多次 steady、约会 ≤2 次）可达且留余量，pause-到底（好感约 41）仍达不到。
 * 三枚正向核心旗标、边界 0、排他已确认等其他条件不变；steady 已与 positive
 * 一样获得正向核心旗标（见 StoryFlow.recordEarlyRelationship）。
 */
export const HE_AFFINITY_THRESHOLD = 45;
export const HE_TRUST_THRESHOLD = 55;

/**
 * 独行好结局阈值（new-design）：独行进度达到 5 段才 single_he。
 * gg 2026-12-18 拍板：锁线后 Day32 选 final_self 允许改独行、但要
 * 好好告别再走，结局按独行完整度判定，不再由 final_self 直接送
 * single_he；未达到阈值判普通旅行结局 ne（复用现有 id，不新增
 * single_ne），不判 BE——好好告别与 final_part 就此别过区分开。
 */
export const SINGLE_HE_PROGRESS_THRESHOLD = 5;

/**
 * 结局判定：严格沿用历史优先级。
 * HE 需：锁线角色 + affinity≥45 + trust≥55 + 三枚正向核心旗标 + boundary=0
 * + 排他已确认（Day29 确认或 Day31 补确认，暂缓未补确认不算）+ 无 final_part + final_commit。
 */
export function resolveEnding(s: RelationshipState): EndingResult {
  const single = s.flags.includes("single_route") || s.flags.includes("final_self");
  const charId = s.lockedLeadId;
  const r = charId ? (s.leads[charId] ?? emptyRelation()) : emptyRelation();
  const lead = charId ? getLead(charId) : undefined;
  const flags = s.flags;
  // 锁线后好好告别再独行（gg 2026-12-18，new-design 文案）：结算页说明
  // 明示告别，对方有存在感，不是消失；判定仍按独行完整度（见下）。
  const farewell = !!charId && !!lead && flags.includes("final_self");
  const base = (id: EndingId, reason: string): EndingResult => ({
    id,
    name: ENDING_META[id].name,
    description: farewell && id === "single_he"
      ? `与 ${lead!.name} 当面好好告别，带着这段同行的记忆，完整走完属于自己的旅程。`
      : farewell && id === "ne"
        ? `与 ${lead!.name} 当面好好告别后独自返程；独行完整度尚未达到独行好结局，旅程以普通旅行结局收束。`
        : ENDING_META[id].description,
    characterId: charId,
    reason,
  });

  // 已结算结局优先于任何后续旗标变化（V4.0 新设计守卫）：结局写入后不再被新旗标改写。
  if (s.endingLocked) {
    return base(s.endingId ?? "ne", farewell
      ? `与 ${lead!.name} 好好告别后独自返程；独行进度 ${s.soloProgress} / ${SINGLE_HE_PROGRESS_THRESHOLD}${s.soloProgress >= SINGLE_HE_PROGRESS_THRESHOLD ? "，独行路线完整" : "，未达到独行好结局阈值"}；结局已结算`
      : "结局已结算，不再接受后续旗标改写");
  }

  const hasAllPositive = !!lead && lead.keyFlags.positive.every((f) => r.positiveFlags.includes(f));
  const hasNegative = !!lead && lead.keyFlags.negative.filter((f) => r.negativeFlags.includes(f)).length >= 3;
  const confirmed = !!charId && hasExclusivityConfirmed(s, charId);
  const paused = !!charId && isExclusivityPaused(s, charId);

  if (charId && lead && !single) {
    if (flags.includes("final_commit") && r.affinity >= HE_AFFINITY_THRESHOLD && r.trust >= HE_TRUST_THRESHOLD && hasAllPositive && r.boundaryBrokenCount === 0 && !flags.includes("final_part") && confirmed && !paused) {
      return base("he", `affinity ${r.affinity}/${HE_AFFINITY_THRESHOLD} · trust ${r.trust}/${HE_TRUST_THRESHOLD} · 三枚正向旗标 · 边界 0 · 排他已确认 · final_commit`);
    }
    if (hasNegative || r.boundaryBrokenCount >= 2 || flags.includes("final_part")) {
      return base("be", `负向旗标 ${r.negativeFlags.length}/3 · 越界 ${r.boundaryBrokenCount} · final_part=${flags.includes("final_part")}`);
    }
  }
  // 独行结算按完整度判（gg 2026-12-18）：final_self 本身不再直送
  // single_he；锁线后改独行与 Day23 起独行线共用同一阈值。
  if (single && s.soloProgress >= SINGLE_HE_PROGRESS_THRESHOLD) {
    return base("single_he", `${farewell ? `与 ${lead!.name} 好好告别后独自返程；` : ""}独行进度 ${s.soloProgress} / ${SINGLE_HE_PROGRESS_THRESHOLD}，独行路线完整`);
  }
  if (single) return base("ne", `${farewell ? `与 ${lead!.name} 好好告别后独自返程；` : ""}独行进度 ${s.soloProgress} / ${SINGLE_HE_PROGRESS_THRESHOLD}，未达到独行好结局阈值`);
  return base("ne", "未满足角色 HE / BE 条件");
}

export function finalizeEnding(s: RelationshipState): RelationshipState {
  const result = resolveEnding(s);
  return { ...s, endingId: result.id, endingLocked: true };
}

const RELATION_STAGES: readonly RelationStage[] = ["acquaintance", "familiar", "close", "romantic", "locked", "parted"];

/**
 * 已有关系版本（schemaVersion=1）的容器严格校验：区分历史缺字段与损坏。
 * - leads 容器缺失 / 非对象（含数组）→ 损坏（好感与旗标已丢失，拒绝迁移）；
 * - 既有角色记录非对象，或记录内已有字段类型损坏 → 损坏；
 * - 记录内缺字段、缺单个角色键 → 历史缺字段，由 validateRelationshipState 补默认，不误杀。
 * 返回损坏原因；无损坏（含 rel 本身不是已有关系版本，交由既有校验拒绝）返回 null。
 */
export function relationshipContainerProblem(input: unknown): string | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const v = input as Partial<RelationshipState>;
  if (v.schemaVersion !== 1) return null;
  const leads = (v as { leads?: unknown }).leads;
  if (!leads || typeof leads !== "object" || Array.isArray(leads)) {
    return "关系数据 leads 容器缺失或损坏，拒绝迁移以免好感与旗标被清零；原存档已保留";
  }
  // 顶层既有字段类型损坏同样拒绝（缺字段是历史兼容，补默认不误杀）：
  // flags 含锁线/结局旗标，静默清空与删 leads 同等丢数据。
  const top = v as Record<string, unknown>;
  for (const field of ["flags", "soloMemories"] as const) {
    const value = top[field];
    if (value !== undefined && (!Array.isArray(value) || !value.every((i) => typeof i === "string"))) {
      return `关系数据字段 ${field} 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留`;
    }
  }
  if (top.soloProgress !== undefined && (typeof top.soloProgress !== "number" || !Number.isFinite(top.soloProgress))) {
    return "关系数据字段 soloProgress 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留";
  }
  if (top.endingLocked !== undefined && typeof top.endingLocked !== "boolean") {
    return "关系数据字段 endingLocked 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留";
  }
  for (const field of ["lockedLeadId", "endingId"] as const) {
    if (top[field] !== undefined && top[field] !== null && typeof top[field] !== "string") {
      return `关系数据字段 ${field} 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留`;
    }
  }
  const numericFields = ["affinity", "trust", "boundaryBrokenCount", "dates"] as const;
  const stringArrayFields = ["memories", "positiveFlags", "negativeFlags", "pivotalChoices"] as const;
  for (const lead of NINE_LEADS) {
    const raw = (leads as Record<string, unknown>)[lead.id];
    if (raw === undefined) continue; // 缺单个角色键：历史缺字段，补空记录
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return `关系数据角色记录 leads.${lead.id} 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留`;
    }
    const record = raw as Record<string, unknown>;
    for (const field of numericFields) {
      if (record[field] !== undefined && (typeof record[field] !== "number" || !Number.isFinite(record[field]))) {
        return `关系数据角色记录 leads.${lead.id}.${field} 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留`;
      }
    }
    for (const field of stringArrayFields) {
      const value = record[field];
      if (value !== undefined && (!Array.isArray(value) || !value.every((i) => typeof i === "string"))) {
        return `关系数据角色记录 leads.${lead.id}.${field} 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留`;
      }
    }
    if (record.stage !== undefined && !RELATION_STAGES.includes(record.stage as RelationStage)) {
      return `关系数据角色记录 leads.${lead.id}.stage 损坏，拒绝迁移以免好感与旗标被清零；原存档已保留`;
    }
  }
  return null;
}

export function validateRelationshipState(input: unknown): { ok: boolean; state: RelationshipState; reason: string } {
  const fresh = initialRelationshipState();
  if (!input || typeof input !== "object") return { ok: false, state: fresh, reason: "非对象" };
  const v = input as Partial<RelationshipState>;
  if (v.schemaVersion !== 1) return { ok: false, state: fresh, reason: "schemaVersion 不匹配" };
  const num = (x: unknown) => typeof x === "number" && Number.isFinite(x) ? x : 0;
  const strArr = (x: unknown) => Array.isArray(x) && x.every((i) => typeof i === "string") ? (x as string[]) : [];
  const leads: Record<string, LeadRelation> = {};
  for (const l of NINE_LEADS) {
    const raw = (v.leads as Record<string, Partial<LeadRelation>> | undefined)?.[l.id];
    const stages: RelationStage[] = ["acquaintance", "familiar", "close", "romantic", "locked", "parted"];
    leads[l.id] = raw ? {
      affinity: num(raw.affinity), trust: num(raw.trust),
      stage: stages.includes(raw.stage as RelationStage) ? (raw.stage as RelationStage) : "acquaintance",
      memories: strArr(raw.memories), positiveFlags: strArr(raw.positiveFlags), negativeFlags: strArr(raw.negativeFlags),
      boundaryBrokenCount: Math.max(0, num(raw.boundaryBrokenCount)), dates: Math.max(0, num(raw.dates)), pivotalChoices: strArr(raw.pivotalChoices),
    } : emptyRelation();
  }
  const endings: EndingId[] = [...ENDING_PRIORITY];
  const endingId = v.endingId && endings.includes(v.endingId) ? v.endingId : null;
  const locked = typeof v.lockedLeadId === "string" && getLead(v.lockedLeadId) ? v.lockedLeadId : null;
  return {
    ok: true,
    state: { schemaVersion: 1, leads, lockedLeadId: locked, flags: strArr(v.flags), soloProgress: Math.max(0, num(v.soloProgress)), soloMemories: strArr(v.soloMemories), endingId, endingLocked: v.endingLocked === true },
    reason: "有效",
  };
}

export const RELATIONSHIP_SOURCE = {
  restored: ["结局优先级与四类结局 id（memory_burn 不可达已移除）", "三枚正向/负向核心旗标", "boundaryBrokenCount", "final_commit / final_part / final_self", "nine_day23_done / single_route"],
  "new-design": ["信任度 trust", "关系阶段细化", "人物记忆", "约会计数", "独行好结局 5 段阈值", "锁线门槛的 trust 映射", "gg 2026-12-18 下调锁线/HE 门槛、steady 获得正向核心旗标、final_part 文案改明示就此别过（判定不变）、Day29 排他暂缓后 Day31 一次补确认机会（新增 UI 文案为 new-design）、锁线后 final_self 好好告别再独行且按独行完整度判定（告别文案为 new-design）"],
} as const;
