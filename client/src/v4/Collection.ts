/**
 * 《世界心动护照》收集系统（第 5 批：图鉴 / 回忆 / 护照 / 结局收集 / 存档导出导入）
 *
 * 全部数据来自真实 GameData 与 codex，不伪造解锁状态：
 * - 图鉴：未初遇的人只显示城市与「旅途中相遇后解锁」，初遇后展示档案与关系。
 * - 回忆相册：关键选择、人物记忆、独行记忆、拍照打卡、纪念品、成就。
 * - 护照：十城逐城印章页（已盖/未盖按真实印章与探索城市判定）。
 * - 结局收集：跨存档保存在本机（whp-v4-ending-collection），结局结算时登记。
 * - 存档导出/导入：整包校验后才写入，导入前自动备份，损坏包整包拒绝不覆盖。
 */

import { getLore } from "../v3/codex/CharacterLore";
import { ENDING_IDS, NINE_LEADS, type EndingId } from "../v3/codex/NineLeads";
import { CITIES } from "../v3/codex/WorldAtlas";
import { hasMetLead } from "../v3/systems/ChapterUnlock";
import type { RelationStage } from "../v3/systems/Relationship";
import {
  SLOT_IDS, backupAll, migrateSave, slotKey, stampCount,
  type GameData, type StorageLike,
} from "./SaveSystem";

// ---------------------------- 图鉴 ----------------------------

export const STAGE_LABELS: Readonly<Record<RelationStage, string>> = {
  acquaintance: "初识",
  familiar: "熟悉",
  close: "亲近",
  romantic: "心动",
  locked: "已锁线",
  parted: "已告别",
};

export interface CodexEntry {
  id: string;
  met: boolean;
  localizedName: string;
  englishName: string;
  age: number;
  country: string;
  city: string;
  occupation: string;
  stage: RelationStage;
  stageLabel: string;
  affinity: number;
  trust: number;
  dates: number;
  memories: readonly string[];
  /** 初遇后才展示的档案文本（lore 为 new-design 补写，界面标注来源） */
  profile: {
    backstory: string;
    personality: string;
    speechStyle: string;
    habits: string;
    firstMeeting: string;
    dateScenario: string;
  } | null;
}

export function buildCodex(data: GameData): CodexEntry[] {
  return NINE_LEADS.map((lead) => {
    const met = hasMetLead(data.unlock, lead.id);
    const rel = data.rel.leads[lead.id];
    const lore = getLore(lead.id);
    return {
      id: lead.id,
      met,
      localizedName: lead.localizedName,
      englishName: lead.englishName,
      age: lead.age,
      country: lead.country,
      city: lead.city,
      occupation: lead.occupation,
      stage: rel?.stage ?? "acquaintance",
      stageLabel: STAGE_LABELS[rel?.stage ?? "acquaintance"],
      affinity: rel?.affinity ?? 0,
      trust: rel?.trust ?? 0,
      dates: rel?.dates ?? 0,
      memories: met ? [...(rel?.memories ?? [])] : [],
      profile: met && lore
        ? {
            backstory: lore.backstory,
            personality: lore.personality,
            speechStyle: lore.speechStyle,
            habits: lore.habits,
            firstMeeting: lore.firstMeeting,
            dateScenario: lore.dateScenario,
          }
        : null,
    };
  });
}

// ---------------------------- 回忆相册 ----------------------------

export interface MemoryAlbum {
  /** 关键选择（按人物分组，真实 pivotalChoices） */
  pivotal: readonly { leadId: string; leadName: string; choices: readonly string[] }[];
  /** 人物记忆（按人物分组） */
  leadMemories: readonly { leadId: string; leadName: string; memories: readonly string[] }[];
  soloMemories: readonly string[];
  photos: readonly string[];
  souvenirs: readonly string[];
  achievements: readonly string[];
  total: number;
}

export function buildMemoryAlbum(data: GameData): MemoryAlbum {
  const pivotal = NINE_LEADS
    .map((l) => ({ leadId: l.id, leadName: l.localizedName, choices: [...(data.rel.leads[l.id]?.pivotalChoices ?? [])] }))
    .filter((g) => g.choices.length > 0);
  const leadMemories = NINE_LEADS
    .map((l) => ({ leadId: l.id, leadName: l.localizedName, memories: [...(data.rel.leads[l.id]?.memories ?? [])] }))
    .filter((g) => g.memories.length > 0);
  const soloMemories = [...data.rel.soloMemories];
  const photos = [...data.free.photos];
  const souvenirs = [...data.free.souvenirs];
  const achievements = [...data.free.achievements];
  const total =
    pivotal.reduce((n, g) => n + g.choices.length, 0) +
    leadMemories.reduce((n, g) => n + g.memories.length, 0) +
    soloMemories.length + photos.length + souvenirs.length + achievements.length;
  return { pivotal, leadMemories, soloMemories, photos, souvenirs, achievements, total };
}

// ---------------------------- 护照印章页 ----------------------------

export interface PassportPage {
  cityId: string;
  cityNameZh: string;
  cityNameEn: string;
  /** 该城相关印章（印章文案含城市名或已探索该城） */
  stamps: readonly string[];
  visited: boolean;
}

export interface PassportBook {
  pages: PassportPage[];
  totalStamps: number;
  visitedCities: number;
  allStamps: readonly string[];
}

export function buildPassportBook(data: GameData): PassportBook {
  const allStamps = Array.from(new Set([...data.free.stamps, ...data.unlock.stamps]));
  const explored = new Set(data.unlock.exploredCities);
  const pages = CITIES.map((city) => {
    const stamps = allStamps.filter((s) => s.includes(city.nameZh));
    return {
      cityId: city.id,
      cityNameZh: city.nameZh,
      cityNameEn: city.nameEn,
      stamps,
      visited: explored.has(city.id) || stamps.length > 0 || data.free.cityId === city.id,
    };
  });
  return {
    pages,
    totalStamps: stampCount(data),
    visitedCities: pages.filter((p) => p.visited).length,
    allStamps,
  };
}

// ---------------------------- 结局收集（跨存档） ----------------------------

export const ENDING_COLLECTION_KEY = "whp-v4-ending-collection";

export interface EndingCatalogEntry {
  id: EndingId;
  name: string;
  hint: string;
}

export const ENDING_CATALOG: readonly EndingCatalogEntry[] = [
  { id: "he", name: "同行", hint: "锁线后认真走完路线段，确认排他并在最后一天选择共同继续。" },
  { id: "ne", name: "普通旅行结局", hint: "走完三十二天，关系停在尚未明确的位置。" },
  { id: "be", name: "离别", hint: "最后一天选择就此别过，或关键负向积累压过关系。" },
  { id: "single_he", name: "独行好结局", hint: "不进入排他关系，完整走完属于自己的旅程（独行进度达标）。" },
];

export interface EndingRecord {
  id: EndingId;
  /** 与谁达成（独行/普通可为空） */
  leadId: string | null;
  playerName: string;
  at: number;
}

export function loadEndingCollection(storage: StorageLike | null): EndingRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(ENDING_COLLECTION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r): r is EndingRecord => {
      if (!r || typeof r !== "object") return false;
      const v = r as Partial<EndingRecord>;
      return typeof v.id === "string" && (ENDING_IDS as readonly string[]).includes(v.id)
        && typeof v.at === "number";
    }).map((r) => ({
      id: r.id,
      leadId: typeof r.leadId === "string" ? r.leadId : null,
      playerName: typeof r.playerName === "string" ? r.playerName : "旅人",
      at: r.at,
    }));
  } catch {
    return [];
  }
}

/**
 * 结局结算时登记收集（幂等：同一结局+同一角色只记首次）。
 * 返回是否新增。存档内 ending 未结算时不登记。
 */
export function recordEnding(
  storage: StorageLike | null,
  data: GameData,
  now = Date.now(),
): { added: boolean; collection: EndingRecord[] } {
  const collection = loadEndingCollection(storage);
  if (!storage || !data.rel.endingLocked || !data.rel.endingId) {
    return { added: false, collection };
  }
  const leadId = data.rel.lockedLeadId;
  if (collection.some((r) => r.id === data.rel.endingId && r.leadId === leadId)) {
    return { added: false, collection };
  }
  const next = [...collection, { id: data.rel.endingId, leadId, playerName: data.playerName, at: now }];
  try {
    storage.setItem(ENDING_COLLECTION_KEY, JSON.stringify(next));
  } catch {
    return { added: false, collection };
  }
  return { added: true, collection: next };
}

export interface EndingCollectionView {
  entries: readonly (EndingCatalogEntry & { records: readonly EndingRecord[]; unlocked: boolean })[];
  unlockedCount: number;
  total: number;
}

export function buildEndingCollectionView(collection: readonly EndingRecord[]): EndingCollectionView {
  const entries = ENDING_CATALOG.map((entry) => {
    const records = collection.filter((r) => r.id === entry.id);
    return { ...entry, records, unlocked: records.length > 0 };
  });
  return { entries, unlockedCount: entries.filter((e) => e.unlocked).length, total: ENDING_CATALOG.length };
}

// ---------------------------- 存档导出 / 导入 ----------------------------

export const SAVE_BUNDLE_KIND = "whp-save-bundle";
export const SAVE_BUNDLE_MAX_BYTES = 2_000_000;

export interface SaveBundle {
  kind: typeof SAVE_BUNDLE_KIND;
  bundleVersion: 1;
  exportedAt: number;
  /** 槽位 id → 原始存档对象（导入时逐槽 migrateSave 校验） */
  slots: Record<string, unknown>;
  endingCollection: EndingRecord[];
}

/** 导出全部槽位 + 结局收集为 JSON 文本。无存档时仍可导出空包并如实说明。 */
export function exportSaveBundle(storage: StorageLike, now = Date.now()): { text: string; slotCount: number } {
  const slots: Record<string, unknown> = {};
  for (const id of SLOT_IDS) {
    const raw = storage.getItem(slotKey(id));
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      // 只导出能通过当前校验/迁移的槽，损坏槽不带出。
      if (migrateSave(parsed, id, now).ok) slots[id] = parsed;
    } catch { /* 损坏槽跳过 */ }
  }
  const bundle: SaveBundle = {
    kind: SAVE_BUNDLE_KIND,
    bundleVersion: 1,
    exportedAt: now,
    slots,
    endingCollection: loadEndingCollection(storage),
  };
  return { text: JSON.stringify(bundle, null, 2), slotCount: Object.keys(slots).length };
}

export interface ImportResult {
  ok: boolean;
  importedSlots: number;
  reason: string;
}

/**
 * 导入存档包：先整包校验（任一槽损坏/版本过高则整包拒绝、现有存档不动），
 * 校验通过后先备份现有存档，再写入各槽并合并结局收集。
 */
export function importSaveBundle(storage: StorageLike, text: string, now = Date.now()): ImportResult {
  const fail = (reason: string): ImportResult => ({ ok: false, importedSlots: 0, reason });
  if (typeof text !== "string" || !text.trim()) return fail("导入内容为空");
  if (text.length > SAVE_BUNDLE_MAX_BYTES) return fail("导入内容过大，已拒绝");
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return fail("不是有效的 JSON，已拒绝导入，现有存档未改动"); }
  if (!parsed || typeof parsed !== "object") return fail("存档包结构无效");
  const bundle = parsed as Partial<SaveBundle>;
  if (bundle.kind !== SAVE_BUNDLE_KIND || bundle.bundleVersion !== 1) {
    return fail("不是《世界心动护照》存档包（kind/bundleVersion 不匹配）");
  }
  if (!bundle.slots || typeof bundle.slots !== "object" || Array.isArray(bundle.slots)) {
    return fail("存档包缺少 slots");
  }
  const entries = Object.entries(bundle.slots);
  if (entries.length === 0) return fail("存档包里没有任何槽位");
  // 整包预校验：全部通过才允许写入。
  const validated: [string, string][] = [];
  for (const [id, raw] of entries) {
    if (!(SLOT_IDS as readonly string[]).includes(id)) return fail(`存档包含未知槽位 ${id}，整包拒绝`);
    const r = migrateSave(raw, id, now);
    if (!r.ok || !r.slot) return fail(`槽位 ${id} 校验失败（${r.reason}），整包拒绝，现有存档未改动`);
    validated.push([slotKey(id), JSON.stringify(r.slot)]);
  }
  const backup = backupAll(storage, "导入存档包前自动备份", now);
  if (!backup.ok) return fail(`导入前备份失败（${backup.message}），已中止导入`);
  try {
    for (const [key, value] of validated) storage.setItem(key, value);
  } catch {
    return fail("写入时存储不可用；导入前备份已保留，可在设置中回退");
  }
  // 合并结局收集（去重，不覆盖已有记录）。
  if (Array.isArray(bundle.endingCollection)) {
    const existing = loadEndingCollection(storage);
    const merged = [...existing];
    for (const rec of bundle.endingCollection) {
      if (!rec || typeof rec !== "object") continue;
      const v = rec as Partial<EndingRecord>;
      if (typeof v.id !== "string" || !(ENDING_IDS as readonly string[]).includes(v.id)) continue;
      const leadId = typeof v.leadId === "string" ? v.leadId : null;
      if (merged.some((r) => r.id === v.id && r.leadId === leadId)) continue;
      merged.push({
        id: v.id as EndingId,
        leadId,
        playerName: typeof v.playerName === "string" ? v.playerName : "旅人",
        at: typeof v.at === "number" ? v.at : now,
      });
    }
    try { storage.setItem(ENDING_COLLECTION_KEY, JSON.stringify(merged)); } catch { /* 收集合并失败不影响存档导入 */ }
  }
  return {
    ok: true,
    importedSlots: validated.length,
    reason: `已导入 ${validated.length} 个存档槽（导入前已自动备份，可在设置中回退）`,
  };
}
