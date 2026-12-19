import { describe, expect, it } from "vitest";
import {
  BACKUP_PREFIX, LAST_BACKUP_KEY, SLOT_IDS, V3_LEGACY_KEY, V3_LEGACY_MIGRATED_KEY,
  backupAll, deleteSlot, initialGameData, restoreLastBackup, slotKey, upgradeSaves,
  writeSlot, type StorageLike,
} from "../src/v4/SaveSystem";

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();
  failOn: string | null = null;
  get length() { return this.values.size; }
  key(i: number) { return [...this.values.keys()][i] ?? null; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (this.failOn === key) throw new Error("QuotaExceededError");
    this.values.set(key, value);
  }
  removeItem(key: string) { this.values.delete(key); }
}

// 旧 30 天排期的真实进度：day 之前的早期场景全部完成（32 天迁移按最早未完成重算 currentDay）。
const OLD_EARLY_BY_DAY: Record<number, string> = {
  1: "nine_day1_davis_m", 2: "nine_day2_davis_c", 3: "nine_day3_noah_m", 4: "nine_day4_noah_c",
};
function legacy(day: number) {
  const { unlock, free } = initialGameData();
  const completedMain = Object.entries(OLD_EARLY_BY_DAY).filter(([d]) => Number(d) < day).map(([, id]) => id);
  return ` ${JSON.stringify({ unlock: { ...unlock, currentDay: day, completedMain }, free: { ...free, day } })}\n`;
}

const first = slotKey("slot-1");
const second = slotKey("slot-2");
const future = JSON.stringify({ schemaVersion: 99, data: { unknown: true } });

describe("V3 导入安全", () => {
  it("槽满时反复启动不备份，腾出空槽后只导入一次，保留新版与已有槽", () => {
    const s = new MemoryStorage();
    for (const id of SLOT_IDS) writeSlot(s, id, initialGameData(id), 1);
    s.setItem(first, future);
    s.setItem(V3_LEGACY_KEY, legacy(3));
    const before = new Map(s.values);
    for (const now of [2, 3]) expect(upgradeSaves(s, now).backupKey).toBeNull();
    expect(s.values).toEqual(before);

    deleteSlot(s, "slot-2");
    expect(upgradeSaves(s, 4).migrated).toBe(1);
    expect(upgradeSaves(s, 5).migrated).toBe(0);
    for (const [key, value] of before) if (key !== second) expect(s.getItem(key)).toBe(value);
  });

  it.each(["", "{", "{}", future])("忽略无效或无法读取的 legacy %j，不累积备份", (raw) => {
    const s = new MemoryStorage();
    s.setItem(V3_LEGACY_KEY, raw);
    for (const now of [1, 2]) expect(upgradeSaves(s, now).backupKey).toBeNull();
    expect(s.length).toBe(1);
    expect(s.getItem(V3_LEGACY_KEY)).toBe(raw);
  });

  it("删除已导入的槽后不复活，换新原文仍可导入", () => {
    const s = new MemoryStorage();
    s.setItem(V3_LEGACY_KEY, legacy(2));
    expect(upgradeSaves(s, 1).migrated).toBe(1);
    deleteSlot(s, "slot-1");
    expect(upgradeSaves(s, 2)).toMatchObject({ migrated: 0, backupKey: null, slots: [] });
    s.setItem(V3_LEGACY_KEY, legacy(5));
    // 旧 Day5（里约 Luca M 前）迁移后落在新 Day6
    expect(upgradeSaves(s, 3).slots.map(slot => slot.day)).toEqual([6]);
    expect(s.getItem(V3_LEGACY_KEY)).toBe(legacy(5));
  });

  it.each([BACKUP_PREFIX + "2", LAST_BACKUP_KEY, second, V3_LEGACY_MIGRATED_KEY])(
    "写入 %s 失败不留半份导入或孤立备份，恢复可写后只导入一次", (key) => {
      const s = new MemoryStorage();
      s.setItem(V3_LEGACY_KEY, legacy(1));
      upgradeSaves(s, 1);
      s.setItem(V3_LEGACY_KEY, legacy(2));
      const before = new Map(s.values);
      s.failOn = key;
      expect(upgradeSaves(s, 2).migrated).toBe(0);
      expect(s.values).toEqual(before);
      s.failOn = null;
      expect(upgradeSaves(s, 3).migrated).toBe(1);
      expect(upgradeSaves(s, 4).slots.map(slot => slot.day)).toEqual([2, 1]);
    },
  );
});

describe("升级备份与回退", () => {
  it("回退恢复原有或缺失的迁移标记，可再次导入对应的 V3 原文", () => {
    const s = new MemoryStorage();
    for (const day of [1, 2]) {
      const prior = s.getItem(V3_LEGACY_MIGRATED_KEY);
      s.setItem(V3_LEGACY_KEY, legacy(day));
      expect(upgradeSaves(s, day * 10).migrated).toBe(1);
      expect(restoreLastBackup(s).ok).toBe(true);
      expect(s.getItem(V3_LEGACY_MIGRATED_KEY)).toBe(prior);
      expect(s.getItem(V3_LEGACY_KEY)).toBe(legacy(day));
      expect(upgradeSaves(s, day * 10 + 1).migrated).toBe(1);
      expect(upgradeSaves(s, day * 10 + 2).slots).toHaveLength(day);
    }
  });

  it("旧格式备份不带标记，回退后允许重新导入", () => {
    const s = new MemoryStorage();
    s.setItem(V3_LEGACY_KEY, legacy(1));
    const key = upgradeSaves(s, 1).backupKey!;
    s.setItem(key, JSON.stringify({ createdAt: 1, reason: "升级", entries: [[V3_LEGACY_KEY, legacy(1)]] }));
    expect(restoreLastBackup(s).ok).toBe(true);
    expect(upgradeSaves(s, 2).migrated).toBe(1);
  });

  it("回退保留新版槽及同前缀的其他键", () => {
    const s = new MemoryStorage();
    s.setItem(first, future);
    s.setItem(V3_LEGACY_KEY, legacy(2));
    s.setItem(slotKey("other"), "备份前");
    upgradeSaves(s, 1);
    s.setItem(slotKey("other"), "备份后");
    expect(restoreLastBackup(s).ok).toBe(true);
    expect(s.getItem(first)).toBe(future);
    expect(s.getItem(second)).toBeNull();
    expect(s.getItem(slotKey("other"))).toBe("备份后");
  });

  it("第二个槽写失败时恢复先前写入，保住玩家当前的所有槽与标记", () => {
    const s = new MemoryStorage();
    for (const id of ["slot-1", "slot-2"]) writeSlot(s, id, initialGameData("旧"), 1);
    backupAll(s, "升级", 2);
    for (const id of SLOT_IDS) writeSlot(s, id, initialGameData("现有"), 3);
    s.setItem(V3_LEGACY_MIGRATED_KEY, legacy(3));
    const before = new Map(s.values);
    s.failOn = second;
    expect(restoreLastBackup(s)).toMatchObject({ ok: false, restored: 0 });
    expect(s.values).toEqual(before);
  });

  it.each([
    ["空备份", []],
    ["条目缺字段", [[first]]],
    ["非数组条目", [null]],
    ["非字符串内容", [[first, 12]]],
    ["损坏 JSON", [[first, "{"]]],
    ["无效进度", [[V3_LEGACY_KEY, "{}"]]],
    ["重复键", [[first, legacy(1)], [first, legacy(2)]]],
    ["无关键", [[V3_LEGACY_KEY, legacy(1)], ["settings", "覆盖"]]],
    ["未定义的槽", [[slotKey("other"), legacy(1)]]],
  ])("拒绝%s，保留当前玩家数据", (_, entries) => {
    const s = new MemoryStorage();
    writeSlot(s, "autosave", initialGameData("当前"), 1);
    s.setItem("settings", "原值");
    const key = BACKUP_PREFIX + "2";
    s.setItem(LAST_BACKUP_KEY, key);
    s.setItem(key, JSON.stringify({ createdAt: 2, reason: "升级", entries }));
    const before = new Map(s.values);
    expect(restoreLastBackup(s)).toMatchObject({ ok: false, restored: 0 });
    expect(s.values).toEqual(before);
  });
});
