/**
 * Codex 审核存档类问题回归（PR #9 审核）：
 * 高① 自动/默认写入不得覆盖不可读存档槽（未来版本 / 损坏 JSON / 校验失败），
 *     区分空槽与不可读槽，提供导出原文 / 隔离重置 / 显式 force 覆盖。
 * 高② localStorage 访问被禁（getter 抛 SecurityError）不得白屏，
 *     进入可读启动失败报告。
 * 1.  rel 已有关系版本下 leads 缺失/非对象/角色记录损坏拒绝迁移，保留原文；
 *     历史缺字段（记录内缺字段、缺单个角色键、legacy 无 rel）不误杀。
 * 2.  endingLocked/endingId 与天数不一致拒绝读入；free.day 以
 *     unlock.currentDay 为准同步；正常 Day32 结局档与锁线档不误杀。
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { acquireBrowserStorage, runBootChecks } from "../src/v4/BootChecks";
import { nextStoryDestination } from "../src/v4/CampaignItinerary";
import {
  buildSlot, exportUnreadableSlot, initialGameData, inspectSlot, listSlotInspections,
  migrateSave, quarantineSlot, readSlot, slotKey, upgradeSaves, validateGameData,
  writeSlot, type GameData, type StorageLike,
} from "../src/v4/SaveSystem";
import { advanceStory, storyPhase } from "../src/v4/StoryFlow";

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();
  get length() { return this.values.size; }
  key(i: number) { return [...this.values.keys()][i] ?? null; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const FUTURE_RAW = JSON.stringify({ schemaVersion: 4, data: { future: true } });
const CORRUPT_RAW = "{not-json!!";

function progressed(day: number, mutate?: (d: GameData) => GameData): GameData {
  const base = initialGameData("旅人");
  let data: GameData = {
    ...base,
    intro: { ...base.intro, step: 5, completed: true },
    unlock: { ...base.unlock, currentDay: day, stamps: ["纽约 · a", "温哥华 · b", "里约 · c", "东京 · d", "首尔 · e", "日内瓦 · f"] },
    free: { ...base.free, day },
  };
  if (mutate) data = mutate(data);
  return data;
}

function slotJson(data: GameData, schemaVersion = 3): string {
  const slot = buildSlot("slot-1", data, 1000);
  return JSON.stringify({ ...slot, schemaVersion });
}

describe("高① 不可读槽不得被默认/自动写入覆盖", () => {
  it("未来版本 autosave：writeSlot 默认拒绝且原文不变，显式 force 才覆盖", () => {
    const s = new MemoryStorage();
    s.setItem(slotKey("autosave"), FUTURE_RAW);
    const r = writeSlot(s, "autosave", initialGameData("新人"), 2000);
    expect(r.ok).toBe(false);
    expect(r.unreadable).toBe(true);
    expect(r.reason).toContain("不可读");
    expect(s.getItem(slotKey("autosave"))).toBe(FUTURE_RAW);

    const forced = writeSlot(s, "autosave", initialGameData("新人"), 3000, { forceOverwriteUnreadable: true });
    expect(forced.ok, forced.reason).toBe(true);
    expect(JSON.parse(s.getItem(slotKey("autosave"))!).schemaVersion).toBe(3);
  });

  it("损坏 JSON 手动槽：默认拒绝覆盖；隔离重置保留原文后可正常写入", () => {
    const s = new MemoryStorage();
    s.setItem(slotKey("slot-1"), CORRUPT_RAW);
    expect(writeSlot(s, "slot-1", initialGameData(), 2000).ok).toBe(false);
    expect(s.getItem(slotKey("slot-1"))).toBe(CORRUPT_RAW);

    const q = quarantineSlot(s, "slot-1", 2500);
    expect(q.ok, q.reason).toBe(true);
    expect(q.quarantineKey).toBeTruthy();
    expect(s.getItem(q.quarantineKey!)).toBe(CORRUPT_RAW);
    expect(s.getItem(slotKey("slot-1"))).toBeNull();
    expect(writeSlot(s, "slot-1", initialGameData(), 3000).ok).toBe(true);
  });

  it("校验失败（非未来版本）的槽同样视为不可读，不被覆盖", () => {
    const s = new MemoryStorage();
    const raw = slotJson(progressed(24, (d) => ({ ...d, rel: { ...d.rel, endingLocked: true, endingId: null } })));
    s.setItem(slotKey("autosave"), raw);
    const r = writeSlot(s, "autosave", initialGameData(), 2000);
    expect(r.ok).toBe(false);
    expect(s.getItem(slotKey("autosave"))).toBe(raw);
  });

  it("空槽可写、正常槽可覆盖（不误伤既有行为）", () => {
    const s = new MemoryStorage();
    expect(writeSlot(s, "slot-1", initialGameData("一"), 1000).ok).toBe(true);
    expect(writeSlot(s, "slot-1", initialGameData("二"), 2000).ok).toBe(true);
    expect(readSlot(s, "slot-1", 3000).slot?.data.playerName).toBe("二");
  });

  it("inspectSlot 区分空槽 / 可读 / 不可读，listSlotInspections 覆盖全部槽", () => {
    const s = new MemoryStorage();
    expect(inspectSlot(s, "slot-1").status).toBe("empty");
    writeSlot(s, "slot-2", initialGameData(), 1000);
    expect(inspectSlot(s, "slot-2").status).toBe("readable");
    s.setItem(slotKey("autosave"), FUTURE_RAW);
    const bad = inspectSlot(s, "autosave");
    expect(bad.status).toBe("unreadable");
    expect(bad.raw).toBe(FUTURE_RAW);
    expect(bad.reason).toContain("高于当前程序");
    expect(listSlotInspections(s).map((i) => [i.id, i.status])).toEqual([
      ["slot-1", "empty"], ["slot-2", "readable"], ["slot-3", "empty"], ["autosave", "unreadable"],
    ]);
    // readSlot 对空槽与不可读槽的语义不同
    expect(readSlot(s, "slot-1").unreadable).toBeFalsy();
    expect(readSlot(s, "autosave").unreadable).toBe(true);
  });

  it("导出原文：不可读槽返回逐字原文，可读/空槽明确拒绝", () => {
    const s = new MemoryStorage();
    s.setItem(slotKey("slot-3"), CORRUPT_RAW);
    const out = exportUnreadableSlot(s, "slot-3");
    expect(out.ok).toBe(true);
    expect(out.raw).toBe(CORRUPT_RAW);
    writeSlot(s, "slot-1", initialGameData(), 1000);
    expect(exportUnreadableSlot(s, "slot-1").ok).toBe(false);
    expect(exportUnreadableSlot(s, "slot-2").ok).toBe(false);
    // 隔离可读/空槽同样拒绝，避免误操作
    expect(quarantineSlot(s, "slot-1").ok).toBe(false);
    expect(quarantineSlot(s, "slot-2").ok).toBe(false);
  });

  it("启动升级路径不触碰未来版本 autosave 原文", () => {
    const s = new MemoryStorage();
    s.setItem(slotKey("autosave"), FUTURE_RAW);
    const report = upgradeSaves(s, 5000);
    expect(s.getItem(slotKey("autosave"))).toBe(FUTURE_RAW);
    expect(report.slots).toEqual([]);
  });
});

describe("高② 存储访问被禁不白屏", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("window.localStorage getter 抛 SecurityError 时返回可读错误而非抛异常", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new DOMException("Storage denied", "SecurityError");
      },
    });
    const r = acquireBrowserStorage();
    expect(r.storage).toBeNull();
    expect(r.error).toContain("存储");
  });

  it("存储可用时原样返回；无 window 时返回 null 与说明", () => {
    const fake = new MemoryStorage();
    vi.stubGlobal("window", { localStorage: fake });
    expect(acquireBrowserStorage().storage).toBe(fake);
    vi.unstubAllGlobals();
    const r = acquireBrowserStorage();
    expect(r.storage).toBeNull();
    expect(r.error).toBeTruthy();
  });

  it("runBootChecks 在存储读写抛错时返回失败报告而不是抛异常", async () => {
    const denied: StorageLike = {
      length: 0,
      key: () => null,
      getItem: () => { throw new DOMException("Storage denied", "SecurityError"); },
      setItem: () => { throw new DOMException("Storage denied", "SecurityError"); },
      removeItem: () => { throw new DOMException("Storage denied", "SecurityError"); },
    };
    const r = await runBootChecks(denied, () => {});
    expect(r.ok).toBe(false);
    expect(r.failedStep).toBe("检查浏览器存储可用性");
    expect(r.error).toBeTruthy();
  });
});

describe("1. 关系数据缺失/损坏拒绝迁移", () => {
  function withAffinity42(): Record<string, unknown> {
    const data = progressed(6, (d) => ({
      ...d,
      rel: { ...d.rel, leads: { ...d.rel.leads, davis: { ...d.rel.leads.davis, affinity: 42, trust: 30 } } },
    }));
    return JSON.parse(slotJson(data)) as Record<string, unknown>;
  }

  it("删 data.rel.leads（rel.schemaVersion=1）拒绝迁移，不再好感清零报成功", () => {
    const raw = withAffinity42();
    delete (raw.data as Record<string, unknown>).rel;
    // 与删整个 rel 一致地拒绝（既有行为锚点）
    expect(migrateSave(raw, "slot-1", 2000).ok).toBe(false);

    const raw2 = withAffinity42();
    delete ((raw2.data as Record<string, unknown>).rel as Record<string, unknown>).leads;
    const r = migrateSave(raw2, "slot-1", 2000);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("leads");
  });

  it.each([null, "x", 42, []])("leads 为 %j 时拒绝迁移", (leads) => {
    const raw = withAffinity42();
    ((raw.data as Record<string, unknown>).rel as Record<string, unknown>).leads = leads;
    expect(migrateSave(raw, "slot-1", 2000).ok).toBe(false);
  });

  it.each([null, "x", 42, []])("角色记录 leads.davis 为 %j 时拒绝迁移", (record) => {
    const raw = withAffinity42();
    const rel = (raw.data as Record<string, unknown>).rel as { leads: Record<string, unknown> };
    rel.leads.davis = record;
    const r = migrateSave(raw, "slot-1", 2000);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("davis");
  });

  it.each([
    ["affinity", "42"], ["trust", null], ["memories", "初遇"],
    ["positiveFlags", [1]], ["stage", "hacked"], ["dates", "2"],
  ])("角色记录字段 %s 损坏（%j）时拒绝迁移", (field, value) => {
    const raw = withAffinity42();
    const rel = (raw.data as Record<string, unknown>).rel as { leads: Record<string, Record<string, unknown>> };
    rel.leads.davis[field] = value;
    expect(migrateSave(raw, "slot-1", 2000).ok).toBe(false);
  });

  it("历史缺字段不误杀：记录内缺字段补默认、已有数值保留；缺单个角色键补空", () => {
    const raw = withAffinity42();
    const rel = (raw.data as Record<string, unknown>).rel as { leads: Record<string, unknown> };
    rel.leads.davis = { affinity: 42 };
    delete rel.leads.noah;
    const r = migrateSave(raw, "slot-1", 2000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.rel.leads.davis.affinity).toBe(42);
    expect(r.slot!.data.rel.leads.davis.trust).toBe(0);
    expect(r.slot!.data.rel.leads.noah.affinity).toBe(0);
  });

  it("legacy 无 rel 仍可导入；legacy 带 rel 但 leads 被删同样拒绝", () => {
    const base = progressed(1);
    const legacy = migrateSave({ unlock: base.unlock, free: base.free }, "slot-1", 2000);
    expect(legacy.ok, legacy.reason).toBe(true);
    const rel = JSON.parse(JSON.stringify(base.rel)) as Record<string, unknown>;
    delete rel.leads;
    expect(migrateSave({ unlock: base.unlock, free: base.free, rel }, "slot-1", 2000).ok).toBe(false);
  });

  it.each([
    ["flags", "nine_day23_done"], ["soloProgress", "3"], ["endingLocked", "true"],
    ["lockedLeadId", 42], ["endingId", 42], ["soloMemories", "独自看海"],
  ])("rel 顶层字段 %s 损坏（%j）时拒绝迁移，不静默清零", (field, value) => {
    const raw = withAffinity42();
    ((raw.data as Record<string, unknown>).rel as Record<string, unknown>)[field] = value;
    expect(migrateSave(raw, "slot-1", 2000).ok).toBe(false);
  });

  it("正常关系数据迁移后好感保留", () => {
    const r = migrateSave(withAffinity42(), "slot-1", 2000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.rel.leads.davis.affinity).toBe(42);
  });
});

describe("2. 结局/天数一致性与日历统一", () => {
  it("审核样本 Day24 + free.day=1 + endingLocked + endingId=null 拒绝读入", () => {
    const data = progressed(24, (d) => ({
      ...d, free: { ...d.free, day: 1 },
      rel: { ...d.rel, endingLocked: true, endingId: null },
    }));
    const r = migrateSave(JSON.parse(slotJson(data)), "slot-1", 2000);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("结局");
    expect(validateGameData(JSON.parse(JSON.stringify(data))).ok).toBe(false);
  });

  it("Day24 已结算结局（endingId 有值）同样与天数不一致，拒绝读入", () => {
    const data = progressed(24, (d) => ({ ...d, rel: { ...d.rel, endingLocked: true, endingId: "he" as const } }));
    expect(migrateSave(JSON.parse(slotJson(data)), "slot-1", 2000).ok).toBe(false);
  });

  it("Day32 endingLocked 但 endingId 缺失拒绝读入", () => {
    const data = progressed(32, (d) => ({ ...d, rel: { ...d.rel, endingLocked: true, endingId: null } }));
    const r = migrateSave(JSON.parse(slotJson(data)), "slot-1", 2000);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("结局");
  });

  it("正常 Day32 结局档与 Day32 待结算档不误杀", () => {
    const settled = progressed(32, (d) => ({
      ...d, free: { ...d.free, cityId: "singapore_city" },
      rel: { ...d.rel, lockedLeadId: "davis", endingLocked: true, endingId: "he" as const },
    }));
    const r1 = migrateSave(JSON.parse(slotJson(settled)), "slot-1", 2000);
    expect(r1.ok, r1.reason).toBe(true);
    expect(r1.slot!.data.rel.endingId).toBe("he");

    const pending = progressed(32, (d) => ({
      ...d, free: { ...d.free, cityId: "singapore_city" },
      rel: { ...d.rel, lockedLeadId: "davis" },
    }));
    const r2 = migrateSave(JSON.parse(slotJson(pending)), "slot-1", 2000);
    expect(r2.ok, r2.reason).toBe(true);
    expect(nextStoryDestination(r2.slot!.data)?.cityId).toBe("singapore_city");
  });

  it("锁线档不误杀：Day23 锁线与 Day24 路线段可读入且有目的地", () => {
    const lockDay = progressed(23, (d) => ({ ...d, rel: { ...d.rel, lockedLeadId: "davis" } }));
    const r1 = migrateSave(JSON.parse(slotJson(lockDay)), "slot-1", 2000);
    expect(r1.ok, r1.reason).toBe(true);
    expect(nextStoryDestination(r1.slot!.data)?.cityId).toBe("singapore_city");

    const route = progressed(24, (d) => ({ ...d, rel: { ...d.rel, lockedLeadId: "davis" } }));
    const r2 = migrateSave(JSON.parse(slotJson(route)), "slot-1", 2000);
    expect(r2.ok, r2.reason).toBe(true);
    expect(nextStoryDestination(r2.slot!.data)).not.toBeNull();
  });

  it("free.day 与 currentDay 不一致时以 currentDay 为准同步，不软锁", () => {
    const data = progressed(24, (d) => ({
      ...d, free: { ...d.free, day: 1 }, rel: { ...d.rel, lockedLeadId: "davis" },
    }));
    const r = migrateSave(JSON.parse(slotJson(data)), "slot-1", 2000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.unlock.currentDay).toBe(24);
    expect(r.slot!.data.free.day).toBe(24);
    expect(nextStoryDestination(r.slot!.data)).not.toBeNull();
  });

  it("未结算却带 endingId：清除未生效的结局 id 后可读入（可恢复路径）", () => {
    const data = progressed(24, (d) => ({
      ...d, rel: { ...d.rel, lockedLeadId: "davis", endingLocked: false, endingId: "he" as const },
    }));
    const r = migrateSave(JSON.parse(slotJson(data)), "slot-1", 2000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.rel.endingId).toBeNull();
    expect(r.slot!.data.rel.endingLocked).toBe(false);
  });

  it("运行时不一致状态推进给出明确原因而非软锁文案", () => {
    const stuck = progressed(24, (d) => ({ ...d, rel: { ...d.rel, endingLocked: true, endingId: null } }));
    const adv = advanceStory(stuck);
    expect(adv.ok).toBe(false);
    expect(adv.reason).toContain("结局已结算");
    expect(adv.reason).toContain("不一致");
    expect(nextStoryDestination(stuck)).toBeNull();

    const settled = progressed(32, (d) => ({ ...d, rel: { ...d.rel, endingLocked: true, endingId: "ne" as const } }));
    expect(advanceStory(settled).ok).toBe(false);
  });

  it("日历口径统一：storyPhase 与排期常量一致", () => {
    expect(storyPhase(1)).toBe("early");
    expect(storyPhase(22)).toBe("early");
    expect(storyPhase(23)).toBe("lock");
    expect(storyPhase(24)).toBe("route");
    expect(storyPhase(31)).toBe("route");
    expect(storyPhase(32)).toBe("final");
  });
});
