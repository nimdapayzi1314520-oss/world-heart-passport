/**
 * 《世界心动护照》V4.0 入口优先 · 存档系统
 *
 * 任务 5（存档系统）与任务 7（版本升级机制）的真实实现：
 * - 3 个手动槽 + 1 个自动存档槽，显示存档时间 / Day / 城市 / 路线
 * - 存档数据版本号 SAVE_SCHEMA_VERSION，启动时自动迁移旧存档
 * - 升级前备份全部存档，失败可回退
 * - 迁移不覆盖玩家已有剧情选择、角色关系数据与护照印章
 * - 异常退出后恢复最近一次有效存档；损坏存档不伪造进度
 *
 * 所有函数接受可注入的 StorageLike，便于在 Node/Vitest 下用内存存储测试。
 */

import { CITIES, FINAL_DAY } from "../v3/codex/WorldAtlas";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import {
  initialUnlockState, validateUnlockState, type UnlockState,
} from "../v3/systems/ChapterUnlock";
import {
  initialFreeRoamState, validateFreeRoamState, type FreeRoamState,
} from "../v3/systems/FreeRoam";
import {
  initialRelationshipState, relationshipContainerProblem, validateRelationshipState,
  type RelationshipState,
} from "../v3/systems/Relationship";
import { migrateScheduleBundle, stripMemoryBurn, type ScheduleBundle } from "../v3/systems/ScheduleMigration";
import { BUILD_CHANNEL, GAME_VERSION, SAVE_SCHEMA_VERSION } from "./Version";
import { normalizeAvatar, type AvatarDescriptor } from "../game/AvatarDescriptor";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

/** 开场流程进度（真实状态，不伪造已完成）。 */
export interface IntroProgress {
  step: number;
  completed: boolean;
  metLeadId: string | null;
  firstChoice: string | null;
  firstStamp: string | null;
}

export function initialIntroProgress(): IntroProgress {
  return { step: 0, completed: false, metLeadId: null, firstChoice: null, firstStamp: null };
}

export interface GameData {
  playerName: string;
  /** 旅行者外观（原版 AvatarDescriptor 合同）；旧档无此字段时读入为默认外观。 */
  avatar: AvatarDescriptor;
  unlock: UnlockState;
  free: FreeRoamState;
  rel: RelationshipState;
  intro: IntroProgress;
}

export interface SaveSlot {
  schemaVersion: number;
  gameVersion: string;
  channel: "development" | "release";
  id: string;
  label: string;
  createdAt: number;
  updatedAt: number;
  playerName: string;
  day: number;
  cityId: string;
  cityName: string;
  route: string;
  stamps: number;
  data: GameData;
}

export const SLOT_IDS = ["slot-1", "slot-2", "slot-3", "autosave"] as const;
export type SlotId = (typeof SLOT_IDS)[number];
export const SLOT_PREFIX = "whp-v4-save:";
export const V3_LEGACY_KEY = "whp-v3-playtest-save-v1";
/** Keeps legacy data for rollback while making its migration idempotent. */
export const V3_LEGACY_MIGRATED_KEY = "whp-v4-legacy-migrated";
export const BACKUP_PREFIX = "whp-v4-backup:";
/** 旧纽约独立线存档键（?mode=3d 基线）：统一路线下只归档/纪念导入，不再是平行进度。 */
export const NY_CAMPAIGN_KEY = "whp-campaign-v1";
export const NY_DAY1_KEY = "whp-day1-save-v2";
export const LEGACY_ARCHIVE_KEY = "whp-legacy-archive-v1";
export const LAST_BACKUP_KEY = "whp-v4-last-backup";

export function slotKey(id: string): string {
  return `${SLOT_PREFIX}${id}`;
}
export function slotLabel(id: string): string {
  return id === "autosave" ? "自动存档" : `存档 ${id.replace("slot-", "")}`;
}

/** Select Continue's source from the current storage snapshot only. */
export function selectRecentSlot(slots: readonly SaveSlot[]): SaveSlot | null {
  return slots[0] ?? null;
}

/**
 * 自动存档写入判定：刚创建档案或刚读入存档的那份数据不立即回写 autosave，
 * 避免新游戏一创建就覆盖已有自动存档、读档改写 autosave 时间。
 * 玩家做出第一个真实动作（数据对象变化）后恢复正常自动存档。
 */
export function shouldWriteAutosave(data: GameData, pendingSkip: GameData | null): boolean {
  return data !== pendingSkip;
}

export function initialGameData(playerName = "旅人", avatar?: AvatarDescriptor): GameData {
  return {
    playerName: playerName.trim() || "旅人",
    avatar: normalizeAvatar(avatar),
    unlock: initialUnlockState(),
    free: initialFreeRoamState(1),
    rel: initialRelationshipState(),
    intro: initialIntroProgress(),
  };
}

function strArray(x: unknown): string[] {
  return Array.isArray(x) && x.every((i) => typeof i === "string") ? (x as string[]) : [];
}

/** 结构化校验：任何字段损坏都拒绝，而不是伪造进度。 */
export function validateGameData(input: unknown): { ok: boolean; data: GameData; reason: string } {
  const fresh = initialGameData();
  if (!input || typeof input !== "object") return { ok: false, data: fresh, reason: "存档数据不是对象" };
  const v = input as Partial<GameData>;
  const u = validateUnlockState(v.unlock);
  const f = validateFreeRoamState(v.free);
  const r = validateRelationshipState(v.rel);
  if (!u.ok) return { ok: false, data: fresh, reason: `章节数据无效：${u.reason}` };
  if (!f.ok) return { ok: false, data: fresh, reason: `自由探索数据无效：${f.reason}` };
  if (!r.ok) return { ok: false, data: fresh, reason: `关系数据无效：${r.reason}` };
  // 已有关系版本下 leads 容器/角色记录损坏：拒绝而不是清零好感后报成功。
  // 历史缺字段（记录内缺字段、缺单个角色键）已由校验补默认，不在此误杀。
  const containerProblem = relationshipContainerProblem(v.rel);
  if (containerProblem) return { ok: false, data: fresh, reason: containerProblem };
  // 结局一致性：结局只在 Day32 结算。已结算却不在 Day32、或已结算却无
  // 结局 id 的存档读入后无法推进（目的地为空、推进被锁），明确拒绝读入
  // 并保留原文，而不是让玩家进游戏后软锁。
  const day = u.state.currentDay;
  if (r.state.endingLocked && day !== FINAL_DAY) {
    return { ok: false, data: fresh, reason: `结局已结算但当前为 Day ${day}，与 Day ${FINAL_DAY} 结局不一致，拒绝读入以免无法推进；原存档已保留` };
  }
  if (r.state.endingLocked && !r.state.endingId) {
    return { ok: false, data: fresh, reason: "结局已结算但缺少结局 id，拒绝读入以免无法推进；原存档已保留" };
  }
  // 未结算却带 endingId：该 id 尚未生效（结算时才写入），清除后如实读入，
  // 不丢任何已结算进度。
  const rel = !r.state.endingLocked && r.state.endingId
    ? { ...r.state, endingId: null }
    : r.state;
  // 日历以 unlock.currentDay 为准：free.day 只是自由探索的同日镜像，
  // 不一致时同步而不是拒绝，避免节日/探索计数按错误天数判定。
  const free = f.state.day === day ? f.state : { ...f.state, day };
  const rawIntro = (v.intro ?? {}) as Partial<IntroProgress>;
  const intro: IntroProgress = {
    step: typeof rawIntro.step === "number" && Number.isInteger(rawIntro.step) && rawIntro.step >= 0 ? rawIntro.step : 0,
    completed: rawIntro.completed === true,
    metLeadId: typeof rawIntro.metLeadId === "string" ? rawIntro.metLeadId : null,
    firstChoice: typeof rawIntro.firstChoice === "string" ? rawIntro.firstChoice : null,
    firstStamp: typeof rawIntro.firstStamp === "string" ? rawIntro.firstStamp : null,
  };
  // 已推进到 Day 2 以后却标记开场未完成，只可能是旧档字段损坏；
  // 按已完成开场读入，避免玩家被锁回开场面板（正常流程不开场完成无法推进天数）。
  if (!intro.completed && u.state.currentDay > 1) {
    intro.completed = true;
    intro.step = Math.max(intro.step, 5);
  }
  return {
    ok: true,
    data: {
      playerName: typeof v.playerName === "string" && v.playerName.trim() ? v.playerName : "旅人",
      // 旧档无 avatar 字段（或字段损坏）→ normalizeAvatar 给默认外观，
      // 不报错、不丢其他字段；新档的外观原样保留（非法值逐项回退）。
      avatar: normalizeAvatar(v.avatar),
      unlock: u.state, free, rel, intro,
    },
    reason: "有效",
  };
}

export function cityName(cityId: string): string {
  return CITIES.find((c) => c.id === cityId)?.nameZh ?? cityId;
}

export function describeRoute(data: GameData): string {
  const lead = (id: string | null) => NINE_LEADS.find((l) => l.id === id)?.localizedName ?? id ?? "";
  if (data.rel.lockedLeadId) return `锁线 · ${lead(data.rel.lockedLeadId)}`;
  if (data.rel.soloProgress >= 5) return "独行路线";
  if (data.free.activeLeadId) return `与 ${lead(data.free.activeLeadId)} 同行`;
  return "自由旅行";
}

export function stampCount(data: GameData): number {
  return new Set([...data.free.stamps, ...data.unlock.stamps]).size;
}

export function buildSlot(id: string, data: GameData, now: number, previous?: SaveSlot): SaveSlot {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    gameVersion: GAME_VERSION,
    channel: BUILD_CHANNEL,
    id,
    label: slotLabel(id),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    playerName: data.playerName,
    day: data.unlock.currentDay,
    cityId: data.free.cityId,
    cityName: cityName(data.free.cityId),
    route: describeRoute(data),
    stamps: stampCount(data),
    data,
  };
}

export interface MigrationResult {
  ok: boolean;
  slot?: SaveSlot;
  upgradedFrom?: number;
  reason: string;
  /** 槽内有原文但当前程序读不了（未来版本/损坏/校验失败）；空槽不算不可读。 */
  unreadable?: boolean;
}

/**
 * 存档迁移：
 * - v3 legacy（无 schemaVersion 的 {unlock, free, rel}）→ 当前版本
 * - schemaVersion 1/2 → 当前版本（补齐 playerName / intro，保留全部已有可能字段；
 *   v3 起为 32 天排期，旧版事件 id 在校验前按 ScheduleMigration 映射，只跑一次）
 * - 已是当前版本 → 原样返回并校验（仅做 memory_burn 幂等清理）
 * - 更高版本 / 无法识别 → 拒绝，绝不猜测或伪造
 */
export function migrateSave(raw: unknown, id: string, now: number): MigrationResult {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "存档不是对象" };
  const v = raw as Record<string, unknown>;
  const version = v.schemaVersion === undefined ? 0 : v.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 0) {
    return { ok: false, reason: "存档版本无效" };
  }
  if (version > SAVE_SCHEMA_VERSION) {
    return { ok: false, reason: `存档版本 ${version} 高于当前程序 ${SAVE_SCHEMA_VERSION}，拒绝加载以免破坏数据` };
  }
  const source = (v.data && typeof v.data === "object" ? v.data : v) as Record<string, unknown>;
  // V3 试玩台已按新排期写回的 legacy 束带 scheduleVersion=3：不得二次映射。
  const legacySchedule = version === 0 && typeof source.scheduleVersion === "number" ? source.scheduleVersion : null;
  if (legacySchedule !== null && legacySchedule > SAVE_SCHEMA_VERSION) {
    return { ok: false, reason: `存档排期版本 ${legacySchedule} 高于当前程序 ${SAVE_SCHEMA_VERSION}，拒绝加载以免破坏数据` };
  }
  const needsScheduleMigration = version < SAVE_SCHEMA_VERSION && legacySchedule !== SAVE_SCHEMA_VERSION;
  // v4 存档（schemaVersion>=1）缺 rel 意味着好感/旗标已丢失：明确拒绝迁移并
  // 保留原存档，不用初始关系静默顶替后报告成功。v3 legacy（无版本号）的
  // 旧格式本就没有 rel 字段，初始化空关系是如实迁移，没有数据可丢。
  if ((!source.rel || typeof source.rel !== "object") && version >= 1) {
    return { ok: false, reason: "旧存档缺少关系数据（rel），拒绝迁移以免丢失好感与旗标；原存档已保留" };
  }
  // rel 存在且已是关系版本时，leads 容器/角色记录损坏与删整个 rel 同等
  // 对待：拒绝迁移、保留原文。legacy 无 rel 时上面已放行（空关系如实导入）。
  const containerProblem = relationshipContainerProblem(source.rel);
  if (containerProblem) return { ok: false, reason: containerProblem };
  // 32 天排期映射在校验前完成（版本门控只跑一次）；memory_burn 清理幂等。
  let bundle: ScheduleBundle = { unlock: source.unlock, free: source.free, rel: source.rel };
  if (needsScheduleMigration) {
    const migrated = migrateScheduleBundle(bundle);
    if (!migrated.ok) return { ok: false, reason: migrated.reason };
    bundle = migrated.bundle;
  }
  bundle = stripMemoryBurn(bundle);
  // 旧版无 intro 字段：已有主线进度说明开场早已完成，按已完成读入，
  // 不把中后期存档锁回开场面板；无任何进度才从开场第一步开始。
  let intro = source.intro;
  if (!intro || typeof intro !== "object") {
    const unlockRaw = (bundle.unlock ?? {}) as Partial<UnlockState>;
    const hasProgress = (typeof unlockRaw.currentDay === "number" && unlockRaw.currentDay > 1)
      || (Array.isArray(unlockRaw.completedMain) && unlockRaw.completedMain.length > 0);
    intro = hasProgress
      ? { step: 5, completed: true, metLeadId: null, firstChoice: null, firstStamp: null }
      : initialIntroProgress();
  }
  const dataInput = {
    playerName: typeof source.playerName === "string" ? source.playerName : "旅人",
    avatar: source.avatar,
    unlock: bundle.unlock,
    free: bundle.free,
    rel: bundle.rel ?? initialRelationshipState(),
    intro,
  };
  const checked = validateGameData(dataInput);
  if (!checked.ok) return { ok: false, reason: checked.reason };
  const previous = version > 0 && typeof v.createdAt === "number" ? (v as unknown as SaveSlot) : undefined;
  const slot = buildSlot(id, checked.data, now, previous);
  // 读取/列举存档不得改写存档时间：只有显式写入才更新 updatedAt。
  const preserved = previous && typeof previous.updatedAt === "number" && typeof previous.createdAt === "number"
    ? { ...slot, createdAt: previous.createdAt, updatedAt: previous.updatedAt }
    : slot;
  return {
    ok: true,
    slot: preserved,
    upgradedFrom: version === SAVE_SCHEMA_VERSION ? undefined : version,
    reason: version === SAVE_SCHEMA_VERSION ? "存档无需迁移" : `已从存档版本 ${version || "v3 legacy"} 升级到 ${SAVE_SCHEMA_VERSION}，原有选择/角色/护照均保留`,
  };
}

/**
 * 存档槽状态：空槽与不可读槽必须区分。不可读槽（未来版本 / 损坏 JSON /
 * 校验失败）内有玩家原文，自动写入与默认手动写入都不得覆盖它；只能经
 * 导出原文、隔离重置，或显式 force 确认后覆盖。
 */
export type SlotStatus = "empty" | "readable" | "unreadable";
export interface SlotInspection {
  id: string;
  status: SlotStatus;
  /** 槽内原文；空槽为 null。 */
  raw: string | null;
  reason: string;
  slot?: SaveSlot;
}

/** 不可读原文隔离区键前缀：隔离重置时原文逐字保存在这里，不删除。 */
export const QUARANTINE_PREFIX = "whp-v4-quarantine:";

export function inspectSlot(storage: StorageLike, id: string, now = Date.now()): SlotInspection {
  let raw: string | null;
  try {
    raw = storage.getItem(slotKey(id));
  } catch {
    return { id, status: "unreadable", raw: null, reason: "浏览器存储访问被拒绝，无法读取存档槽" };
  }
  if (raw === null) return { id, status: "empty", raw: null, reason: "存档槽为空" };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch {
    return { id, status: "unreadable", raw, reason: "存档 JSON 损坏" };
  }
  const r = migrateSave(parsed, id, now);
  if (!r.ok || !r.slot) return { id, status: "unreadable", raw, reason: r.reason };
  return { id, status: "readable", raw, reason: r.reason, slot: r.slot };
}

export function listSlotInspections(storage: StorageLike, now = Date.now()): readonly SlotInspection[] {
  return SLOT_IDS.map((id) => inspectSlot(storage, id, now));
}

/** 导出不可读槽原文（逐字），供玩家备份/反馈；可读或空槽明确拒绝。 */
export function exportUnreadableSlot(
  storage: StorageLike, id: string, now = Date.now(),
): { ok: boolean; raw?: string; reason: string } {
  const inspection = inspectSlot(storage, id, now);
  if (inspection.status !== "unreadable" || inspection.raw === null) {
    return { ok: false, reason: inspection.status === "empty" ? "该存档槽为空，没有可导出的原文" : "该存档槽可正常读取，请用存档导出功能" };
  }
  return { ok: true, raw: inspection.raw, reason: `已导出${slotLabel(id)}不可读原文（${inspection.reason}）` };
}

/**
 * 隔离并重置不可读槽：先把原文逐字复制到隔离区，成功后才清空槽位，
 * 之后自动/手动写入可正常使用该槽。复制失败时原槽原文保持不变。
 */
export function quarantineSlot(
  storage: StorageLike, id: string, now = Date.now(),
): { ok: boolean; quarantineKey?: string; reason: string } {
  const inspection = inspectSlot(storage, id, now);
  if (inspection.status !== "unreadable" || inspection.raw === null) {
    return { ok: false, reason: inspection.status === "empty" ? "该存档槽为空，无需隔离重置" : "该存档槽可正常读取，无需隔离重置" };
  }
  let quarantineKey = `${QUARANTINE_PREFIX}${id}:${now}`;
  try {
    for (let n = 2; storage.getItem(quarantineKey) !== null; n++) {
      quarantineKey = `${QUARANTINE_PREFIX}${id}:${now}-${n}`;
    }
    storage.setItem(quarantineKey, inspection.raw);
    if (storage.getItem(quarantineKey) !== inspection.raw) {
      return { ok: false, reason: "隔离复制校验失败，原存档原文保持不变" };
    }
    storage.removeItem(slotKey(id));
  } catch {
    return { ok: false, reason: "浏览器存储不可用，隔离重置未完成，原存档原文保持不变" };
  }
  return { ok: true, quarantineKey, reason: `${slotLabel(id)}原文已隔离保存（${quarantineKey}），槽位已重置可重新使用` };
}

export function readSlot(storage: StorageLike, id: string, now = Date.now()): MigrationResult {
  const inspection = inspectSlot(storage, id, now);
  if (inspection.status === "empty") return { ok: false, reason: "存档槽为空" };
  if (inspection.status === "unreadable") return { ok: false, reason: inspection.reason, unreadable: true };
  return { ok: true, slot: inspection.slot, reason: inspection.reason };
}

export function listSlots(storage: StorageLike, now = Date.now()): readonly SaveSlot[] {
  const out: SaveSlot[] = [];
  for (const id of SLOT_IDS) {
    const r = readSlot(storage, id, now);
    if (r.ok && r.slot) out.push(r.slot);
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export interface WriteSlotOptions {
  /**
   * 显式确认覆盖不可读槽原文。自动存档与默认手动保存绝不传此项；
   * 只有玩家在界面明确确认（或先隔离重置）后才允许覆盖。
   */
  forceOverwriteUnreadable?: boolean;
}

export function writeSlot(
  storage: StorageLike, id: string, data: GameData, now = Date.now(), options: WriteSlotOptions = {},
): MigrationResult {
  const checked = validateGameData(data);
  if (!checked.ok) return { ok: false, reason: `拒绝写入无效存档：${checked.reason}` };
  const existing = inspectSlot(storage, id, now);
  if (existing.status === "unreadable" && !options.forceOverwriteUnreadable) {
    return {
      ok: false, unreadable: true,
      reason: `${slotLabel(id)}是不可读存档（${existing.reason}），原文已保留、未被覆盖；请先导出原文或隔离重置，确认后才能覆盖`,
    };
  }
  const slot = buildSlot(id, checked.data, now, existing.status === "readable" ? existing.slot : undefined);
  try {
    storage.setItem(slotKey(id), JSON.stringify(slot));
    return { ok: true, slot, reason: `${slot.label} 已保存` };
  } catch {
    return { ok: false, reason: "浏览器存储不可用（可能已满或被禁用），未伪造保存成功" };
  }
}

export function deleteSlot(storage: StorageLike, id: string): boolean {
  if (storage.getItem(slotKey(id)) === null) return false;
  storage.removeItem(slotKey(id));
  return true;
}

/** 异常退出后恢复最近一次有效存档（不区分手动/自动，取最新有效槽）。 */
export function recoverLastValid(storage: StorageLike, now = Date.now()): SaveSlot | null {
  return listSlots(storage, now)[0] ?? null;
}

const SLOT_KEYS = SLOT_IDS.map(slotKey);
const SAVE_KEYS = [...SLOT_KEYS, V3_LEGACY_KEY, NY_CAMPAIGN_KEY, NY_DAY1_KEY, LEGACY_ARCHIVE_KEY];
interface BackupBundle {
  createdAt: number;
  reason: string;
  entries: [string, string][];
  legacyMarker?: string | null; // 旧备份没有该字段，按尚未导入处理
}

function parseRecord(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

type Change = [string, string | null];

/** Storage 只保证单键写入。按相反顺序撤销已完成的写入，恢复原始字符串。 */
function applyChanges(storage: StorageLike, changes: Change[]): string | null {
  const undo: Change[] = [];
  function write(key: string, value: string | null) {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  }
  try {
    for (const [key, value] of changes) {
      const prior = storage.getItem(key);
      if (prior === value) continue;
      write(key, value);
      undo.push([key, prior]);
    }
    return null;
  } catch {
    let failed = false;
    for (const [key, prior] of undo.reverse()) {
      try { write(key, prior); } catch { failed = true; }
    }
    return failed ? "存储不可用，未能完整撤销写入，请检查存档" : "存储写入失败，原存档保持不变";
  }
}

function saveWithBackup(storage: StorageLike, reason: string, now: number, changes: Change[]) {
  const key = `${BACKUP_PREFIX}${now}`;
  const entries: [string, string][] = [];
  for (const k of SAVE_KEYS) {
    const value = storage.getItem(k);
    if (value !== null) entries.push([k, value]);
  }
  const bundle: BackupBundle = { createdAt: now, reason, entries, legacyMarker: storage.getItem(V3_LEGACY_MIGRATED_KEY) };
  const error = applyChanges(storage, [[key, JSON.stringify(bundle)], [LAST_BACKUP_KEY, key], ...changes]);
  return error
    ? { ok: false, key, count: 0, message: error }
    : { ok: true, key, count: entries.length, message: `已备份 ${entries.length} 份存档` };
}

export function backupAll(storage: StorageLike, reason: string, now = Date.now()) {
  return saveWithBackup(storage, reason, now, []);
}

/** 校验整份快照后再写入。保留不属于本版本的键，最后才清理多余的槽。 */
export function restoreLastBackup(storage: StorageLike): { ok: boolean; restored: number; reason: string } {
  const fail = (reason: string) => ({ ok: false, restored: 0, reason });
  const key = storage.getItem(LAST_BACKUP_KEY);
  if (!key?.startsWith(BACKUP_PREFIX)) return fail("没有可用的升级前备份");
  const bundle = parseRecord(storage.getItem(key));
  if (!bundle || typeof bundle.createdAt !== "number" || !Number.isFinite(bundle.createdAt) ||
      key !== BACKUP_PREFIX + bundle.createdAt || typeof bundle.reason !== "string" ||
      !Array.isArray(bundle.entries) || !bundle.entries.length || bundle.entries.length > SAVE_KEYS.length) {
    return fail("备份结构无效");
  }
  const marker = bundle.legacyMarker ?? null;
  if (marker !== null && (typeof marker !== "string" || !migrateSave(parseRecord(marker), "slot-1", bundle.createdAt).ok)) {
    return fail("备份迁移标记无效");
  }
  const saved = new Map<string, string>();
  for (const entry of bundle.entries) {
    if (!Array.isArray(entry) || entry.length !== 2) return fail("备份条目无效");
    const [k, value] = entry;
    if (!SAVE_KEYS.includes(k) || saved.has(k) || typeof value !== "string") return fail("备份键或内容无效");
    const parsed = parseRecord(value);
    const current = storage.getItem(k);
    if (k === V3_LEGACY_KEY && current !== null && current !== value) return fail("V3 原存档已更改，已中止回退");
    if (!SLOT_KEYS.includes(k) && k !== V3_LEGACY_KEY) {
      // 纽约旧档/归档键：原文快照，回退时原样恢复，不做统一存档校验。
      saved.set(k, value);
      continue;
    }
    const id = k === V3_LEGACY_KEY ? "slot-1" : k.slice(SLOT_PREFIX.length);
    if (k !== V3_LEGACY_KEY && parsed?.id !== undefined && parsed.id !== id) return fail("备份槽位不匹配");
    const newer = typeof parsed?.schemaVersion === "number" && parsed.schemaVersion > SAVE_SCHEMA_VERSION;
    if (newer ? current !== value : !migrateSave(parsed, id, bundle.createdAt).ok) {
      return fail("备份存档损坏或版本不兼容");
    }
    saved.set(k, value);
  }
  const changes: Change[] = Array.from(saved);
  changes.push([V3_LEGACY_MIGRATED_KEY, marker]);
  for (const k of SLOT_KEYS) {
    const current = storage.getItem(k);
    const version = parseRecord(current)?.schemaVersion;
    if (typeof version === "number" && version > SAVE_SCHEMA_VERSION && current !== saved.get(k)) {
      return fail("回退会覆盖新版存档，已中止");
    }
    if (!saved.has(k)) changes.push([k, null]);
  }
  const error = applyChanges(storage, changes);
  return error ? fail(error) : { ok: true, restored: saved.size, reason: `已回退 ${saved.size} 份存档到升级前状态` };
}

export interface UpgradeReport {
  attempted: boolean;
  migrated: number;
  backupKey: string | null;
  recovered: SaveSlot | null;
  reason: string;
  slots: readonly SaveSlot[];
}


/** 旧纽约存档 -> 统一存档纪念导入：只带名字、已初遇事实与纪念物，零数值零旗标。 */
export function nyLegacyImportData(entries: readonly (readonly [string, string])[]): GameData | null {
  let name = "";
  let legacyAvatar: unknown;
  let met = false;
  let completedDay1 = false;
  let parsedAny = false;
  for (const [k, raw] of entries) {
    const rec = parseRecord(raw);
    if (!rec) continue;
    parsedAny = true;
    if (k === NY_DAY1_KEY) {
      if (typeof rec.playerName === "string" && rec.playerName.trim() && rec.playerName.trim() !== "旅行者") name = rec.playerName.trim();
      // 旧纽约 Day 1 档带原版 avatar 描述符：纪念导入时一并带过来（normalize 兜底）。
      if (rec.avatar && typeof rec.avatar === "object") legacyAvatar = rec.avatar;
      const d1 = rec.day1 && typeof rec.day1 === "object" ? rec.day1 as Record<string, unknown> : {};
      met = met || d1.met_davis_day1 === true || d1.davisFirstEncounter === true;
      completedDay1 = completedDay1 || d1.completed === true || rec.stage === "complete";
    }
    if (k === NY_CAMPAIGN_KEY) {
      const days = Array.isArray(rec.completedDays) ? rec.completedDays : [];
      completedDay1 = completedDay1 || days.includes(1);
      met = met || completedDay1;
    }
  }
  if (!parsedAny) return null;
  const data = initialGameData(name || "旅人", normalizeAvatar(legacyAvatar));
  if (met || completedDay1) {
    data.intro = { step: 5, completed: true, metLeadId: "davis", firstChoice: null, firstStamp: null };
  }
  data.free = { ...data.free, souvenirs: [...data.free.souvenirs, "纽约旧行程纪念"],
    log: [...data.free.log, "旧纽约行程已归档，纪念物收进护照；统一路线从 Day 1 主线继续。"] };
  const davis = data.rel.leads.davis;
  if (davis) {
    data.rel = { ...data.rel, leads: { ...data.rel.leads, davis: { ...davis,
      memories: [...davis.memories, "（旧纽约行程纪念：你们曾在时代广场初遇。）"] } } };
  }
  return validateGameData(data).ok ? validateGameData(data).data : null;
}

/**
 * 启动时执行的新版本升级：先备份，再迁移旧存档。
 * - v3 legacy 键迁移到第一个空槽，绝不覆盖已有槽
 * - 已是旧 schemaVersion 的 v4 槽就地升级（保留 createdAt 与全部已有可能字段）
 * - 任何一步失败都不删除原始数据
 */
export function upgradeSaves(storage: StorageLike, now = Date.now()): UpgradeReport {
  const legacy = storage.getItem(V3_LEGACY_KEY);
  const changes: Change[] = [];
  let migrated = 0;
  let reason = "没有需要迁移的旧存档";
  if (legacy !== null && storage.getItem(V3_LEGACY_MIGRATED_KEY) !== legacy) {
    const empty = SLOT_IDS.filter(id => id !== "autosave").find(id => storage.getItem(slotKey(id)) === null);
    const result = empty && migrateSave(parseRecord(legacy), empty, now);
    if (empty && result?.slot) {
      changes.push([slotKey(empty), JSON.stringify(result.slot)], [V3_LEGACY_MIGRATED_KEY, legacy]);
      migrated++;
    } else {
      reason = empty ? "旧存档无效，保留原文" : "没有空槽，暂不导入旧存档";
    }
  }
  // 旧纽约独立线（campaign/day1）：原文归档永不删除；尚无统一存档时生成
  // 一份纪念导入（名字/已初遇/纪念物），不伪造统一路线选择、数值或印章门槛进度。
  const nyEntries: [string, string][] = [];
  for (const k of [NY_CAMPAIGN_KEY, NY_DAY1_KEY]) {
    const v = storage.getItem(k);
    if (v !== null) nyEntries.push([k, v]);
  }
  if (nyEntries.length) {
    const archiveRaw = storage.getItem(LEGACY_ARCHIVE_KEY);
    const archive = parseRecord(archiveRaw);
    const archived = archive && typeof archive.entries === "object" && archive.entries !== null
      ? archive.entries as Record<string, unknown> : {};
    const alreadyArchived = nyEntries.every(([k, v]) => archived[k] === v);
    if (!alreadyArchived) {
      const entries = { ...archived };
      for (const [k, v] of nyEntries) entries[k] = v;
      changes.push([LEGACY_ARCHIVE_KEY, JSON.stringify({
        version: 1, archivedAt: now, entries,
        note: "旧纽约独立线存档原文归档；统一路线进度只存 whp-v4-save 多槽，原键保留不删。",
      })]);
      const hasUnified = SLOT_IDS.some(id => storage.getItem(slotKey(id)) !== null) || changes.some(([k]) => k.startsWith(SLOT_PREFIX));
      if (!hasUnified) {
        const data = nyLegacyImportData(nyEntries);
        if (data) {
          changes.push([slotKey("slot-1"), JSON.stringify(buildSlot("slot-1", data, now))]);
          migrated++;
          reason = "已把旧纽约行程归档并导入统一存档（纪念导入，不伪造选择与数值）";
        } else {
          reason = "旧纽约存档已归档原文，未能解析出可导入内容";
        }
      } else {
        reason = "旧纽约存档已归档原文，统一存档已有进度，未合并以免覆盖";
      }
    }
  }
  for (const id of SLOT_IDS) {
    const key = slotKey(id);
    const parsed = parseRecord(storage.getItem(key));
    if (typeof parsed?.schemaVersion !== "number" || parsed.schemaVersion >= SAVE_SCHEMA_VERSION) continue;
    const result = migrateSave(parsed, id, now);
    if (result.slot) {
      changes.push([key, JSON.stringify(result.slot)]);
      migrated++;
    }
  }

  const attempted = changes.length > 0;
  let backupKey: string | null = null;
  if (attempted) {
    const backup = saveWithBackup(storage, `升级到 ${GAME_VERSION} / 存档 v${SAVE_SCHEMA_VERSION}`, now, changes);
    if (backup.ok) {
      backupKey = backup.key;
      reason = `升级前已备份 ${backup.count} 份存档；成功迁移 ${migrated} 份，原有剧情选择、角色数据与护照未改动`;
    } else {
      migrated = 0;
      reason = backup.message;
    }
  }
  const slots = listSlots(storage, now);
  return { attempted, migrated, backupKey, recovered: selectRecentSlot(slots), reason, slots };
}

export function formatSlotTime(ts: number): string {
  try { return new Date(ts).toLocaleString("zh-CN", { hour12: false }); } catch { return String(ts); }
}

export function slotSummary(slot: SaveSlot): string {
  return `${slot.label} · ${formatSlotTime(slot.updatedAt)} · Day ${slot.day} · ${slot.cityName} · ${slot.route} · 印章 ${slot.stamps}`;
}
