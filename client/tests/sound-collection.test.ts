/**
 * 第 5 批：声音设置持久化、十城环境音配置、图鉴/回忆/护照/结局收集、
 * 存档导出导入往返与损坏包拒绝。
 */
import { describe, expect, it } from "vitest";
import { CITIES } from "../src/v3/codex/WorldAtlas";
import {
  DEFAULT_SOUND_SETTINGS, TEXT_SPEED_MS, loadSoundSettings, loadTextSpeed,
  normalizeSoundSettings, normalizeTextSpeed, saveSoundSettings, saveTextSpeed,
} from "../src/v4/PlayerSettings";
import { CITY_AMBIENCE, DUCK_FACTOR, ambienceForCity, busGains } from "../src/v4/Sound";
import {
  buildCodex, buildEndingCollectionView, buildMemoryAlbum, buildPassportBook,
  exportSaveBundle, importSaveBundle, loadEndingCollection, recordEnding,
} from "../src/v4/Collection";
import {
  initialGameData, listSlots, slotKey, writeSlot, type GameData, type StorageLike,
} from "../src/v4/SaveSystem";

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
    key: (i) => [...map.keys()][i] ?? null,
    get length() { return map.size; },
  };
}

function progressedData(): GameData {
  const data = initialGameData("测试旅人");
  data.unlock = {
    ...data.unlock,
    currentDay: 5,
    completedMain: ["nine_day1_davis_m", "nine_day2_davis_c", "nine_day4_noah_m"],
    stamps: ["纽约 · 到访"],
    exploredCities: ["new_york", "vancouver"],
  };
  data.free = {
    ...data.free,
    cityId: "vancouver",
    stamps: ["纽约 · 到访", "温哥华 · 海堤"],
    photos: ["时代广场"],
    souvenirs: ["书店明信片"],
    achievements: ["第一次盖章"],
  };
  data.rel = {
    ...data.rel,
    soloMemories: ["独自看海"],
    leads: {
      ...data.rel.leads,
      davis: {
        ...data.rel.leads.davis,
        affinity: 16, trust: 22, stage: "familiar", dates: 1,
        memories: ["时代广场初遇"], pivotalChoices: ["同意被记录"],
      },
    },
  };
  return data;
}

describe("声音设置", () => {
  it("默认低音量（环境/音乐克制），损坏值回退默认并钳制范围", () => {
    expect(DEFAULT_SOUND_SETTINGS.ambient).toBeLessThanOrEqual(20);
    expect(DEFAULT_SOUND_SETTINGS.music).toBeLessThanOrEqual(20);
    expect(normalizeSoundSettings(null)).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(normalizeSoundSettings({ ambient: 999, music: -5, sfx: "x", muted: 1 }))
      .toEqual({ ambient: 100, music: 0, sfx: DEFAULT_SOUND_SETTINGS.sfx, muted: false });
  });

  it("持久化往返，损坏 JSON 回退默认", () => {
    const storage = memoryStorage();
    expect(loadSoundSettings(storage)).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(saveSoundSettings(storage, { ambient: 30, music: 25, sfx: 55, muted: true })).toBe(true);
    expect(loadSoundSettings(storage)).toEqual({ ambient: 30, music: 25, sfx: 55, muted: true });
    storage.setItem("whp-v4-sound-settings", "{坏了");
    expect(loadSoundSettings(storage)).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it("总线增益：静音全零，对话压低环境/音乐不动音效", () => {
    const settings = { ambient: 50, music: 50, sfx: 50, muted: false };
    const normal = busGains(settings, false);
    const ducked = busGains(settings, true);
    expect(ducked.ambient).toBeCloseTo(normal.ambient * DUCK_FACTOR);
    expect(ducked.music).toBeCloseTo(normal.music * DUCK_FACTOR);
    expect(ducked.sfx).toBe(normal.sfx);
    expect(busGains({ ...settings, muted: true }, false)).toEqual({ ambient: 0, music: 0, sfx: 0 });
  });

  it("十城环境音齐全且与城市表一一对应、氛围各异", () => {
    expect(CITY_AMBIENCE.map((c) => c.cityId).sort()).toEqual(CITIES.map((c) => c.id).sort());
    expect(new Set(CITY_AMBIENCE.map((c) => c.label)).size).toBe(10);
    expect(new Set(CITY_AMBIENCE.map((c) => c.rootHz)).size).toBe(10);
    expect(ambienceForCity("不存在的城市").cityId).toBe("new_york");
  });

  it("文字速度持久化与非法值回退", () => {
    const storage = memoryStorage();
    expect(loadTextSpeed(storage)).toBe("fast");
    saveTextSpeed(storage, "slow");
    expect(loadTextSpeed(storage)).toBe("slow");
    expect(normalizeTextSpeed("turbo")).toBe("fast");
    expect(TEXT_SPEED_MS.instant).toBe(0);
    expect(TEXT_SPEED_MS.slow).toBeGreaterThan(TEXT_SPEED_MS.normal);
  });
});

describe("图鉴 / 回忆 / 护照", () => {
  it("图鉴：初遇解锁档案，未相遇不泄露档案与记忆", () => {
    const codex = buildCodex(progressedData());
    expect(codex).toHaveLength(9);
    const davis = codex.find((e) => e.id === "davis")!;
    expect(davis.met).toBe(true);
    expect(davis.profile?.personality).toBeTruthy();
    expect(davis.stageLabel).toBe("熟悉");
    expect(davis.memories).toContain("时代广场初遇");
    const luca = codex.find((e) => e.id === "luca")!;
    expect(luca.met).toBe(false);
    expect(luca.profile).toBeNull();
    expect(luca.memories).toEqual([]);
  });

  it("回忆相册汇总真实记录", () => {
    const album = buildMemoryAlbum(progressedData());
    expect(album.pivotal[0].choices).toContain("同意被记录");
    expect(album.leadMemories[0].memories).toContain("时代广场初遇");
    expect(album.soloMemories).toContain("独自看海");
    expect(album.photos).toContain("时代广场");
    expect(album.total).toBe(6);
    expect(buildMemoryAlbum(initialGameData()).total).toBe(0);
  });

  it("护照十城页：印章按城市归页，到访判定真实", () => {
    const book = buildPassportBook(progressedData());
    expect(book.pages).toHaveLength(10);
    expect(book.totalStamps).toBe(2);
    expect(book.pages.find((p) => p.cityId === "new_york")!.stamps).toContain("纽约 · 到访");
    expect(book.pages.find((p) => p.cityId === "vancouver")!.visited).toBe(true);
    expect(book.pages.find((p) => p.cityId === "tokyo")!.visited).toBe(false);
  });
});

describe("结局收集", () => {
  it("未结算不登记；结算登记且幂等；视图计数正确", () => {
    const storage = memoryStorage();
    const data = progressedData();
    expect(recordEnding(storage, data).added).toBe(false);
    data.rel = { ...data.rel, endingId: "he", endingLocked: true, lockedLeadId: "davis" };
    expect(recordEnding(storage, data, 1000).added).toBe(true);
    expect(recordEnding(storage, data, 2000).added).toBe(false);
    const view = buildEndingCollectionView(loadEndingCollection(storage));
    expect(view.unlockedCount).toBe(1);
    expect(view.total).toBe(4);
    expect(view.entries.find((e) => e.id === "he")!.records[0].leadId).toBe("davis");
    expect(view.entries.find((e) => e.id === "be")!.unlocked).toBe(false);
  });
});

describe("存档导出 / 导入", () => {
  it("导出→新存储导入往返，进度与结局收集保留", () => {
    const from = memoryStorage();
    const data = progressedData();
    // 结局只在 Day32 结算：已结算存档天数须为 32，否则校验拒绝（审核修复）。
    data.unlock = { ...data.unlock, currentDay: 32 };
    data.free = { ...data.free, day: 32 };
    data.rel = { ...data.rel, endingId: "single_he", endingLocked: true };
    expect(writeSlot(from, "slot-1", data, 1000).ok).toBe(true);
    recordEnding(from, data, 1000);
    const { text, slotCount } = exportSaveBundle(from, 2000);
    expect(slotCount).toBe(1);

    const to = memoryStorage();
    const r = importSaveBundle(to, text, 3000);
    expect(r.ok).toBe(true);
    expect(r.importedSlots).toBe(1);
    const slots = listSlots(to, 3000);
    expect(slots).toHaveLength(1);
    expect(slots[0].data.playerName).toBe("测试旅人");
    expect(slots[0].data.unlock.currentDay).toBe(32);
    expect(loadEndingCollection(to)).toHaveLength(1);
    // 导入前备份存在，可回退
    expect(to.getItem("whp-v4-last-backup")).toBeTruthy();
  });

  it("损坏包整包拒绝且现有存档不动", () => {
    const storage = memoryStorage();
    writeSlot(storage, "slot-1", progressedData(), 1000);
    const before = storage.getItem(slotKey("slot-1"));

    expect(importSaveBundle(storage, "不是JSON").ok).toBe(false);
    expect(importSaveBundle(storage, JSON.stringify({ kind: "别的", bundleVersion: 1, slots: {} })).ok).toBe(false);
    const corrupt = JSON.stringify({
      kind: "whp-save-bundle", bundleVersion: 1, exportedAt: 1,
      slots: { "slot-2": { schemaVersion: 99, data: {} } }, endingCollection: [],
    });
    const r = importSaveBundle(storage, corrupt, 2000);
    expect(r.ok).toBe(false);
    expect(storage.getItem(slotKey("slot-1"))).toBe(before);
    expect(storage.getItem(slotKey("slot-2"))).toBeNull();
  });

  it("空包与未知槽位拒绝", () => {
    const storage = memoryStorage();
    const empty = JSON.stringify({ kind: "whp-save-bundle", bundleVersion: 1, slots: {}, endingCollection: [] });
    expect(importSaveBundle(storage, empty).ok).toBe(false);
    const unknown = JSON.stringify({
      kind: "whp-save-bundle", bundleVersion: 1,
      slots: { "slot-99": {} }, endingCollection: [],
    });
    expect(importSaveBundle(storage, unknown).ok).toBe(false);
  });
});

describe("手机横屏 CSS", () => {
  it("含横屏断点、安全区、竖屏提示与触控目标", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("../src/v4/v4.css", import.meta.url), "utf8");
    expect(css).toContain("orientation: landscape");
    expect(css).toContain("env(safe-area-inset-top)");
    expect(css).toContain("env(safe-area-inset-left)");
    expect(css).toContain(".v4-rotate-hint");
    expect(css).toContain("min-height: 44px");
    // 主入口自带滚动容器（全局 body 被 3D 基线锁死 overflow:hidden）
    expect(css).toContain(".v4-game { height: 100dvh; overflow-y: auto;");
    // flex 列容器子元素不得被压缩（矮屏下 dock 压扁盖住开场按钮，收尾试玩实测）
    expect(css).toContain(".v4-game > * { flex-shrink: 0; }");
    const tour = readFileSync(new URL("../src/v4/world-tour.css", import.meta.url), "utf8");
    expect(tour).toContain("safe-area-inset-bottom");
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html).toContain("viewport-fit=cover");
  });
});
