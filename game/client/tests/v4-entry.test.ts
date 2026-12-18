import { describe, expect, it } from "vitest";
import { runBootChecks, BOOT_STEP_LABELS } from "../client/src/v4/BootChecks";
import {
  SLOT_IDS, V3_LEGACY_KEY, deleteSlot, initialGameData, listSlots, migrateSave,
  readSlot, recoverLastValid, restoreLastBackup, slotSummary, upgradeSaves, validateGameData,
  writeSlot, type StorageLike,
} from "../client/src/v4/SaveSystem";
import {
  CHANGELOG, GAME_VERSION, KNOWN_ISSUES, MODULES, RELEASE_NOTES, SAVE_SCHEMA_VERSION,
  completedModules, pendingModules,
} from "../client/src/v4/Version";
import {
  applyIntroChoice, applyIntroInteraction, finishIntro, grantFirstStampByExploring,
  firstDayScene, introStepContent, INTRO_STEP_COUNT,
} from "../client/src/v4/Onboarding";
import { currentObjective, travelDate, weatherFor } from "../client/src/v4/GameView";
import { initialUnlockState, mainEventId } from "../client/src/v3/systems/ChapterUnlock";
import { initialFreeRoamState } from "../client/src/v3/systems/FreeRoam";
import { initialRelationshipState } from "../client/src/v3/systems/Relationship";

class MemStorage implements StorageLike {
  private m = new Map<string, string>();
  getItem(k: string): string | null { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string): void { this.m.set(k, v); }
  removeItem(k: string): void { this.m.delete(k); }
  key(i: number): string | null { return Array.from(this.m.keys())[i] ?? null; }
  get length(): number { return this.m.size; }
}

describe("V4.0 入口优先 · 启动检查", () => {
  it("五步真实检查全部通过并报告版本与存档版本", async () => {
    const s = new MemStorage();
    const labels: string[] = [];
    const r = await runBootChecks(s, (_p, l) => labels.push(l));
    expect(r.ok).toBe(true);
    expect(r.progress).toBe(100);
    expect(r.completed).toEqual([...BOOT_STEP_LABELS]);
    expect(r.error).toBeNull();
    expect(r.version).toBe(GAME_VERSION);
    expect(r.saveSchemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(new Set(labels).size).toBe(BOOT_STEP_LABELS.length);
    expect(labels[labels.length - 1]).toBe(BOOT_STEP_LABELS[BOOT_STEP_LABELS.length - 1]);
  });

  it("存储不可写时返回具体失败步骤与原因，不伪造加载成功", async () => {
    const s = new MemStorage();
    s.setItem = () => { throw new Error("QuotaExceededError"); };
    const r = await runBootChecks(s, () => {});
    expect(r.ok).toBe(false);
    expect(r.failedStep).toBe(BOOT_STEP_LABELS[0]);
    expect(r.error).toContain("QuotaExceededError");
    expect(r.progress).toBe(0);
  });
});

describe("V4.0 入口优先 · 多存档槽", () => {
  it("三个手动槽与自动槽可写入、列举、摘要、删除", () => {
    const s = new MemStorage();
    const d = initialGameData("小满");
    d.unlock = { ...d.unlock, currentDay: 3 };
    d.free = { ...d.free, day: 3, stamps: ["纽约 · 戴维斯"] };
    expect(writeSlot(s, "slot-1", d, 1000).ok).toBe(true);
    expect(writeSlot(s, "slot-2", d, 2000).ok).toBe(true);
    expect(writeSlot(s, "autosave", d, 3000).ok).toBe(true);
    const slots = listSlots(s);
    expect(slots.length).toBe(3);
    expect(slots[0].id).toBe("autosave");
    expect(slots[0].playerName).toBe("小满");
    expect(slots[0].day).toBe(3);
    expect(slots[0].stamps).toBe(1);
    expect(slotSummary(slots[0])).toContain("Day 3");
    expect(slotSummary(slots[0])).toContain("纽约");
    expect(deleteSlot(s, "slot-1")).toBe(true);
    expect(deleteSlot(s, "slot-1")).toBe(false);
    expect(listSlots(s).length).toBe(2);
  });

  it("损坏存档与更高版本存档一律拒绝，不伪造进度", () => {
    const s = new MemStorage();
    s.setItem("whp-v4-save:slot-1", "{not json");
    expect(readSlot(s, "slot-1").ok).toBe(false);
    expect(migrateSave({ schemaVersion: 99, data: initialGameData() }, "slot-1", 1).ok).toBe(false);
    expect(migrateSave({ schemaVersion: 99, data: initialGameData() }, "slot-1", 1).reason).toContain("高于当前程序");
    expect(validateGameData({ unlock: { schemaVersion: 9 } }).ok).toBe(false);
    expect(writeSlot(s, "slot-2", { ...initialGameData(), unlock: {} as never }, 1).ok).toBe(false);
  });

  it("异常退出后恢复最近一次有效存档（自动存档优先于旧手动槽）", () => {
    const s = new MemStorage();
    const d = initialGameData();
    writeSlot(s, "slot-1", d, 1000);
    writeSlot(s, "autosave", { ...d, unlock: { ...d.unlock, currentDay: 7 } }, 5000);
    const rec = recoverLastValid(s);
    expect(rec?.id).toBe("autosave");
    expect(rec?.day).toBe(7);
  });
});

describe("V4.0 入口优先 · 版本升级与回退", () => {
  const legacy = JSON.stringify({
    unlock: { ...initialUnlockState(), currentDay: 6, completedMain: [mainEventId(1, "davis", "M")], stamps: ["纽约 · 戴维斯"] },
    free: { ...initialFreeRoamState(6), day: 6, stamps: ["纽约 · 戴维斯"], affinity: { davis: 12 } },
    rel: initialRelationshipState(),
  });

  it("v3 legacy 存档自动迁移，原有剧情选择/角色数值/护照完整保留", () => {
    const s = new MemStorage();
    s.setItem(V3_LEGACY_KEY, legacy);
    const r = upgradeSaves(s, 1000);
    expect(r.attempted).toBe(true);
    expect(r.migrated).toBe(1);
    expect(r.backupKey).toBeTruthy();
    expect(r.slots.length).toBe(1);
    const slot = r.slots[0];
    expect(slot.id).toBe("slot-1");
    expect(slot.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(slot.day).toBe(6);
    expect(slot.data.unlock.completedMain).toEqual([mainEventId(1, "davis", "M")]);
    expect(slot.data.unlock.stamps).toContain("纽约 · 戴维斯");
    expect(slot.data.free.affinity.davis).toBe(12);
    expect(slot.data.playerName).toBe("旅人");
    expect(slot.data.intro.completed).toBe(false);
    expect(s.getItem(V3_LEGACY_KEY)).toBe(legacy);
  });

  it("升级前备份存在，回退后恢复到升级前状态且不残留新槽", () => {
    const s = new MemStorage();
    s.setItem(V3_LEGACY_KEY, legacy);
    const r = upgradeSaves(s, 1000);
    expect(r.backupKey).toBeTruthy();
    writeSlot(s, "slot-2", initialGameData("后来"), 2000);
    expect(listSlots(s).length).toBe(2);
    const back = restoreLastBackup(s);
    expect(back.ok).toBe(true);
    expect(listSlots(s).length).toBe(0);
    expect(s.getItem(V3_LEGACY_KEY)).toBe(legacy);
    expect(s.getItem("whp-v4-save:slot-2")).toBeNull();
  });

  it("已有存档槽不会被旧存档迁移覆盖", () => {
    const s = new MemStorage();
    writeSlot(s, "slot-1", initialGameData("已有玩家"), 500);
    s.setItem(V3_LEGACY_KEY, legacy);
    const r = upgradeSaves(s, 1000);
    expect(r.migrated).toBe(1);
    expect(r.slots.find((x) => x.id === "slot-1")?.playerName).toBe("已有玩家");
    expect(r.slots.find((x) => x.id === "slot-2")?.playerName).toBe("旅人");
  });
});

describe("V4.0 入口优先 · 新游戏流程与试玩闭环", () => {
  it("五步开场：互动真实提升好感度，选择真实写入主线与印章，结束后进入主界面", () => {
    let d = initialGameData("阿岚");
    expect(introStepContent(0, d).source).toBe("new-design");
    expect(introStepContent(1, d).paragraphs.join("")).toContain("纪录片导演");
    d = { ...d, intro: { ...d.intro, step: 2 } };

    const interact = applyIntroInteraction(d);
    expect(interact.ok).toBe(true);
    d = interact.data;
    expect(d.free.timeOfDay).toBe("afternoon");
    expect(d.free.venueId).toBe("dumbo_bookstore");
    expect(d.free.npcTalks).toContain("davis_encounter");
    expect(d.free.affinity.davis).toBe(2);
    expect(d.free.hiddenPlaces).toContain("rooftop_hidden");
    expect(d.intro.metLeadId).toBe("davis");
    expect(d.intro.step).toBe(3);

    const scene = firstDayScene();
    expect(scene.choices.length).toBe(3);
    const choice = applyIntroChoice(d, 0);
    expect(choice.ok).toBe(true);
    expect(choice.stamp).toBeTruthy();
    d = choice.data;
    expect(d.intro.step).toBe(4);
    expect(d.intro.firstStamp).toBe(choice.stamp);
    expect(d.unlock.completedMain).toContain(scene.id);
    expect(d.unlock.stamps).toContain(choice.stamp!);
    expect(d.free.affinity.davis).toBeGreaterThan(2);
    expect(choice.lines.length).toBeGreaterThan(0);
    expect(currentObjective(d).title).toContain("开场");

    d = finishIntro(d);
    expect(d.intro.completed).toBe(true);
    expect(d.intro.step).toBe(INTRO_STEP_COUNT);
    expect(currentObjective(d).title).toContain("推进到下一天");
  });

  it("选择保持距离不会伪造印章，但真实探索仍可获得第一枚印章", () => {
    let d = initialGameData();
    d = { ...d, intro: { ...d.intro, step: 2 } };
    d = applyIntroInteraction(d).data;
    const distant = applyIntroChoice(d, 2);
    expect(distant.ok).toBe(true);
    expect(distant.stamp).toBeNull();
    d = distant.data;
    expect(d.free.stamps.length).toBe(0);
    const explored = grantFirstStampByExploring(d);
    expect(explored.ok).toBe(true);
    expect(explored.stamp).toBe("纽约 · 观察");
    expect(explored.data.unlock.stamps).toContain("纽约 · 观察");
  });

  it("开场数据能写入存档、读回后进度不丢失", () => {
    const s = new MemStorage();
    let d = initialGameData("测试旅人");
    d = { ...d, intro: { ...d.intro, step: 2 } };
    d = applyIntroInteraction(d).data;
    d = applyIntroChoice(d, 1).data;
    d = finishIntro(d);
    expect(writeSlot(s, "autosave", d, 9000).ok).toBe(true);
    const r = readSlot(s, "autosave");
    expect(r.ok).toBe(true);
    expect(r.slot?.data.intro.completed).toBe(true);
    expect(r.slot?.data.free.affinity.davis).toBe(d.free.affinity.davis);
    expect(r.slot?.data.unlock.completedMain).toEqual(d.unlock.completedMain);
    expect(r.slot?.stamps).toBeGreaterThan(0);
    expect(recoverLastValid(s)?.playerName).toBe("测试旅人");
  });
});

describe("V4.0 入口优先 · 展示层与开发者面板数据", () => {
  it("日期与天气为确定性函数，不随调用变化", () => {
    expect(travelDate(1)).toContain("2026");
    expect(travelDate(30)).not.toBe(travelDate(1));
    expect(travelDate(1)).toBe(travelDate(1));
    const a = weatherFor(3, "new_york", "morning");
    expect(a.label).toBe(weatherFor(3, "new_york", "morning").label);
    expect(a.source).toBe("new-design");
  });

  it("当前任务由引擎状态实时生成，未完成时指向 Day 1 开场", () => {
    const d = initialGameData();
    expect(currentObjective(d).title).toContain("Day 1 开场");
    const done = { ...d, unlock: { ...d.unlock, completedMain: [mainEventId(1, "davis", "M")] }, intro: { ...d.intro, completed: true } };
    expect(currentObjective(done).title).toContain("推进到下一天");
  });

  it("开发者面板包含版本、更新内容、已完成/待开发模块与已知问题", () => {
    expect(GAME_VERSION.length).toBeGreaterThan(0);
    expect(SAVE_SCHEMA_VERSION).toBeGreaterThanOrEqual(2);
    expect(RELEASE_NOTES.length).toBeGreaterThan(0);
    expect(CHANGELOG[CHANGELOG.length - 1].version).toBe(GAME_VERSION);
    expect(KNOWN_ISSUES.length).toBeGreaterThan(0);
    expect(completedModules().length + pendingModules().length).toBe(MODULES.length);
    for (const id of ["boot", "menu", "onboarding", "hud", "saves", "loop", "migration", "devpanel"]) {
      expect(MODULES.find((m) => m.id === id)?.status).toBe("done");
    }
    expect(MODULES.find((m) => m.id === "formal-art")?.status).toBe("pending");
    expect(SLOT_IDS.length).toBe(4);
  });
});

describe("存档安全回归", () => {
  it("重复启动不再复制旧档、新建备份或覆盖最近进度", () => {
    const storage = new MemStorage();
    const legacy = JSON.stringify(initialGameData("旧旅人"));
    storage.setItem(V3_LEGACY_KEY, legacy);
    expect(upgradeSaves(storage, 1).migrated).toBe(1);
    expect(writeSlot(storage, "autosave", initialGameData("新旅人"), 2).ok).toBe(true);
    const before = storage.length;
    expect(upgradeSaves(storage, 3).attempted).toBe(false);
    expect(upgradeSaves(storage, 4).attempted).toBe(false);
    expect(storage.length).toBe(before);
    expect(storage.getItem(V3_LEGACY_KEY)).toBe(legacy);
    expect(listSlots(storage).map((slot) => slot.playerName)).toEqual(["新旅人", "旧旅人"]);
  });

  it("schema 1 的时间戳在迁移后保留", () => {
    const storage = new MemStorage();
    const key = "whp-v4-save:slot-1";
    storage.setItem(key, JSON.stringify({ schemaVersion: 1, createdAt: 3, updatedAt: 5, data: initialGameData() }));
    expect(upgradeSaves(storage, 500).migrated).toBe(1);
    expect(readSlot(storage, "slot-1").slot).toMatchObject({ createdAt: 3, updatedAt: 5 });
  });

  it("拒绝不合法的备份条目，不更改现有存档", () => {
    const storage = new MemStorage();
    writeSlot(storage, "slot-1", initialGameData("保留"));
    storage.setItem("whp-v4-last-backup", "whp-v4-backup:123");
    storage.setItem("whp-v4-backup:123", JSON.stringify({ entries: [["其他设置", "{}"]] }));
    expect(restoreLastBackup(storage).ok).toBe(false);
    expect(readSlot(storage, "slot-1").slot?.playerName).toBe("保留");
    expect(storage.getItem("其他设置")).toBeNull();
  });

  it("恢复写入中途失败时回滚改动，不丢掉当前槽", () => {
    const storage = new MemStorage();
    const backup = new MemStorage();
    writeSlot(backup, "slot-1", initialGameData("较旧一"));
    writeSlot(backup, "slot-2", initialGameData("较旧二"));
    writeSlot(storage, "slot-1", initialGameData("现在一"));
    writeSlot(storage, "slot-2", initialGameData("现在二"));
    const keys = ["whp-v4-save:slot-1", "whp-v4-save:slot-2"] as const;
    storage.setItem("whp-v4-last-backup", "whp-v4-backup:124");
    storage.setItem("whp-v4-backup:124", JSON.stringify({ entries: keys.map((k) => [k, backup.getItem(k)]) }));
    const set = storage.setItem.bind(storage);
    storage.setItem = (k, v) => {
      if (k === keys[1]) throw new Error("QuotaExceededError");
      set(k, v);
    };
    expect(restoreLastBackup(storage).ok).toBe(false);
    expect(readSlot(storage, "slot-1").slot?.playerName).toBe("现在一");
    expect(readSlot(storage, "slot-2").slot?.playerName).toBe("现在二");
    expect(storage.getItem("whp-v4-pre-restore-recovery")).not.toBeNull();
  });
});
