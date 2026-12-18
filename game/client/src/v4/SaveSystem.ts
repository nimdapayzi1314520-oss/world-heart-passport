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

import { CITIES } from "../v3/codex/WorldAtlas";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import {
  initialUnlockState, validateUnlockState, type UnlockState,
} from "../v3/systems/ChapterUnlock";
import {
  initialFreeRoamState, validateFreeRoamState, type FreeRoamState,
} from "../v3/systems/FreeRoam";
import {
  initialRelationshipState, validateRelationshipState, type RelationshipState,
} from "../v3/systems/Relationship";
import { BUILD_CHANNEL, GAME_VERSION, SAVE_SCHEMA_VERSION } from "./Version";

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
export const BACKUP_PREFIX = "whp-v4-backup:";
export const LAST_BACKUP_KEY = "whp-v4-last-backup";
const LEGACY_IMPORTED_KEY = "whp-v4-legacy-imported";
const PRE_RESTORE_KEY = "whp-v4-pre-restore-recovery";

export function slotKey(id: string): string {
  return `${SLOT_PREFIX}${id}`;
}
export function slotLabel(id: string): string {
  return id === "autosave" ? "自动存档" : `存档 ${id.replace("slot-", "")}`;
}

export function initialGameData(playerName = "旅人"): GameData {
  return {
    playerName: playerName.trim() || "旅人",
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
  const rawIntro = (v.intro ?? {}) as Partial<IntroProgress>;
  const intro: IntroProgress = {
    step: typeof rawIntro.step === "number" && Number.isInteger(rawIntro.step) && rawIntro.step >= 0 ? rawIntro.step : 0,
    completed: rawIntro.completed === true,
    metLeadId: typeof rawIntro.metLeadId === "string" ? rawIntro.metLeadId : null,
    firstChoice: typeof rawIntro.firstChoice === "string" ? rawIntro.firstChoice : null,
    firstStamp: typeof rawIntro.firstStamp === "string" ? rawIntro.firstStamp : null,
  };
  return {
    ok: true,
    data: {
      playerName: typeof v.playerName === "string" && v.playerName.trim() ? v.playerName : "旅人",
      unlock: u.state, free: f.state, rel: r.state, intro,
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
}

/**
 * 存档迁移：
 * - v3 legacy（无 schemaVersion 的 {unlock, free, rel}）→ 当前版本
 * - schemaVersion 1 → 当前版本（补齐 playerName / intro，保留全部已有可能字段）
 * - 已是当前版本 → 原样返回并校验
 * - 更高版本 / 无法识别 → 拒绝，绝不猜测或伪造
 */
export function migrateSave(raw: unknown, id: string, now: number): MigrationResult {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "存档不是对象" };
  const v = raw as Record<string, unknown>;
  const version = typeof v.schemaVersion === "number" ? v.schemaVersion : 0;
  if (version > SAVE_SCHEMA_VERSION) {
    return { ok: false, reason: `存档版本 ${version} 高于当前程序 ${SAVE_SCHEMA_VERSION}，拒绝加载以免破坏数据` };
  }
  const source = (v.data && typeof v.data === "object" ? v.data : v) as Record<string, unknown>;
  // 兼容 v3 legacy：关系字段可能缺失，用初始关系而不是伪造进度
  const dataInput = {
    playerName: typeof source.playerName === "string" ? source.playerName : "旅人",
    unlock: source.unlock,
    free: source.free,
    rel: source.rel ?? initialRelationshipState(),
    intro: source.intro ?? initialIntroProgress(),
  };
  const checked = validateGameData(dataInput);
  if (!checked.ok) return { ok: false, reason: checked.reason };
  const slot = buildSlot(id, checked.data, now);
  const finiteTime = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0;
  const preserved = {
    ...slot,
    createdAt: finiteTime(v.createdAt) ? v.createdAt : now,
    updatedAt: finiteTime(v.updatedAt) ? v.updatedAt : now,
  };
  return {
    ok: true,
    slot: preserved,
    upgradedFrom: version === SAVE_SCHEMA_VERSION ? undefined : version,
    reason: version === SAVE_SCHEMA_VERSION ? "存档无需迁移" : `已从存档版本 ${version || "v3 legacy"} 升级到 ${SAVE_SCHEMA_VERSION}，原有选择/角色/护照均保留`,
  };
}

export function readSlot(storage: StorageLike, id: string, now = Date.now()): MigrationResult {
  const raw = storage.getItem(slotKey(id));
  if (!raw) return { ok: false, reason: "存档槽为空" };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return { ok: false, reason: "存档 JSON 损坏" }; }
  return migrateSave(parsed, id, now);
}

export function listSlots(storage: StorageLike, now = Date.now()): readonly SaveSlot[] {
  const out: SaveSlot[] = [];
  for (const id of SLOT_IDS) {
    const r = readSlot(storage, id, now);
    if (r.ok && r.slot) out.push(r.slot);
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function writeSlot(storage: StorageLike, id: string, data: GameData, now = Date.now()): MigrationResult {
  const checked = validateGameData(data);
  if (!checked.ok) return { ok: false, reason: `拒绝写入无效存档：${checked.reason}` };
  const prev = readSlot(storage, id, now);
  const slot = buildSlot(id, checked.data, now, prev.ok ? prev.slot : undefined);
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

interface BackupBundle { createdAt: number; reason: string; entries: readonly (readonly [string, string])[] }

function storageKeys(storage: StorageLike): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k) keys.push(k);
  }
  return keys;
}

/** 升级前备份全部存档（含 v3 legacy 原始键），并记住最后一个备份键。 */
export function backupAll(storage: StorageLike, reason: string, now = Date.now()): { ok: boolean; key: string; count: number; message: string } {
  const key = `${BACKUP_PREFIX}${now}`;
  const entries: [string, string][] = [];
  for (const k of storageKeys(storage)) {
    if (!k.startsWith(SLOT_PREFIX) && k !== V3_LEGACY_KEY) continue;
    const value = storage.getItem(k);
    if (value !== null) entries.push([k, value]);
  }
  const bundle: BackupBundle = { createdAt: now, reason, entries };
  try {
    storage.setItem(key, JSON.stringify(bundle));
    storage.setItem(LAST_BACKUP_KEY, key);
    return { ok: true, key, count: entries.length, message: `已备份 ${entries.length} 份存档` };
  } catch {
    return { ok: false, key, count: 0, message: "备份失败（存储不可用），已中止升级以免丢失数据" };
  }
}

function isManagedSaveKey(key: string): boolean {
  return key === V3_LEGACY_KEY || SLOT_IDS.some((id) => slotKey(id) === key);
}

/** Validate before writing and retain the pre-restore state before changing any slot. */
export function restoreLastBackup(storage: StorageLike): { ok: boolean; restored: number; reason: string } {
  const fail = (reason: string) => ({ ok: false, restored: 0, reason });
  const key = storage.getItem(LAST_BACKUP_KEY);
  if (!key || !key.startsWith(BACKUP_PREFIX)) return fail("没有可用的升级前备份");
  const raw = storage.getItem(key);
  if (!raw) return fail("备份内容丢失，无法回退");
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return fail("备份内容损坏，无法回退"); }
  const entries = (parsed as Partial<BackupBundle> | null)?.entries;
  if (!Array.isArray(entries) || entries.length === 0) return fail("备份内没有可恢复的存档");
  const target = new Map<string, string>();
  for (const entry of entries) {
    if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" ||
        typeof entry[1] !== "string" || !isManagedSaveKey(entry[0]) || target.has(entry[0])) {
      return fail("备份结构无效，原存档未改动");
    }
    const [k, value] = entry;
    try {
      const id = k === V3_LEGACY_KEY ? "slot-1" : k.slice(SLOT_PREFIX.length);
      if (!migrateSave(JSON.parse(value), id, Date.now()).ok) return fail("备份存档无效，原存档未改动");
    } catch { return fail("备份存档无效，原存档未改动"); }
    target.set(k, value);
  }
  const prior = new Map<string, string>();
  for (const k of storageKeys(storage).filter(isManagedSaveKey)) {
    const value = storage.getItem(k);
    if (value !== null) prior.set(k, value);
  }
  try {
    storage.setItem(PRE_RESTORE_KEY, JSON.stringify({ createdAt: Date.now(), reason: "回退前保护", entries: Array.from(prior.entries()) }));
  } catch { return fail("无法保护当前存档，已取消回退"); }
  const touched: string[] = [];
  try {
    for (const [k, value] of Array.from(target.entries())) {
      if (prior.get(k) === value) continue;
      storage.setItem(k, value);
      touched.push(k);
    }
    for (const k of Array.from(prior.keys())) {
      if (k === V3_LEGACY_KEY || target.has(k)) continue;
      storage.removeItem(k);
      touched.push(k);
    }
  } catch {
    let recovered = true;
    for (const k of touched.reverse()) {
      try {
        const value = prior.get(k);
        if (value === undefined) storage.removeItem(k);
        else storage.setItem(k, value);
      } catch { recovered = false; }
    }
    return fail(recovered ? "回退失败，当前存档未改动" : "回退中断，回退前存档已保留在恢复副本中");
  }
  return { ok: true, restored: target.size, reason: `已回退 ${target.size} 份存档到升级前状态` };
}

export interface UpgradeReport {
  attempted: boolean;
  migrated: number;
  backupKey: string | null;
  recovered: SaveSlot | null;
  reason: string;
  slots: readonly SaveSlot[];
}

/**
 * 启动时执行的新版本升级：先备份，再迁移旧存档。
 * - v3 legacy 键迁移到第一个空槽，绝不覆盖已有槽
 * - 已是旧 schemaVersion 的 v4 槽就地升级（保留 createdAt 与全部已有可能字段）
 * - 任何一步失败都不删除原始数据
 */
export function upgradeSaves(storage: StorageLike, now = Date.now()): UpgradeReport {
  const legacy = storage.getItem(V3_LEGACY_KEY);
  const existing = listSlots(storage, now);
  const outOfDate = storageKeys(storage)
    .filter((k) => k.startsWith(SLOT_PREFIX))
    .filter((k) => {
      try {
        const parsed = JSON.parse(storage.getItem(k) ?? "{}") as { schemaVersion?: number };
        return typeof parsed.schemaVersion === "number" && parsed.schemaVersion < SAVE_SCHEMA_VERSION;
      } catch { return false; }
    });
  const emptyId = SLOT_IDS.find((id) => storage.getItem(slotKey(id)) === null);
  const importLegacy = !!legacy && !!emptyId && storage.getItem(LEGACY_IMPORTED_KEY) !== "yes";
  if (!importLegacy && outOfDate.length === 0) {
    return {
      attempted: false, migrated: 0, backupKey: null,
      recovered: recoverLastValid(storage, now), reason: "没有需要迁移的旧存档",
      slots: existing,
    };
  }
  const backup = backupAll(storage, `升级到 ${GAME_VERSION} / 存档 v${SAVE_SCHEMA_VERSION}`, now);
  if (!backup.ok) {
    return {
      attempted: true, migrated: 0, backupKey: null,
      recovered: recoverLastValid(storage, now), reason: backup.message,
      slots: existing,
    };
  }
  let migrated = 0;
  for (const k of outOfDate) {
    const id = k.slice(SLOT_PREFIX.length);
    const r = readSlot(storage, id, now);
    if (r.ok && r.slot) {
      try { storage.setItem(k, JSON.stringify(r.slot)); migrated++; } catch { /* 保留原始数据 */ }
    }
  }
  if (importLegacy && emptyId && legacy) {
    let parsed: unknown;
    try { parsed = JSON.parse(legacy); } catch { parsed = null; }
    const r = migrateSave(parsed, emptyId, now);
    if (r.ok && r.slot) {
      try {
        storage.setItem(LEGACY_IMPORTED_KEY, "yes");
        try {
          storage.setItem(slotKey(emptyId), JSON.stringify(r.slot));
          migrated++;
        } catch { storage.removeItem(LEGACY_IMPORTED_KEY); }
      } catch { /* legacy remains untouched */ }
    }
  }
  return {
    attempted: true, migrated, backupKey: backup.key,
    recovered: recoverLastValid(storage, now),
    reason: migrated > 0
      ? `升级前已备份 ${backup.count} 份存档；成功迁移 ${migrated} 份，原有剧情选择、角色数据与护照未改动`
      : `升级前已备份 ${backup.count} 份存档；没有可写入的空槽或旧存档无效，原数据保持不变`,
    slots: listSlots(storage, now),
  };
}

export function formatSlotTime(ts: number): string {
  try { return new Date(ts).toLocaleString("zh-CN", { hour12: false }); } catch { return String(ts); }
}

export function slotSummary(slot: SaveSlot): string {
  return `${slot.label} · ${formatSlotTime(slot.updatedAt)} · Day ${slot.day} · ${slot.cityName} · ${slot.route} · 印章 ${slot.stamps}`;
}
