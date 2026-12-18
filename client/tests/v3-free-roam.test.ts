import { describe, expect, it } from "vitest";
import {
  MAX_EXPLORE_PER_DAY, advanceTime, deterministicEvent, enterVenue, explorePlace,
  fastTravel, initialFreeRoamState, restAtVenue, syncUnlock, takePhoto,
  talkToNpc, triggerRandomEvent, validateFreeRoamState, venueIsOpen,
} from "../client/src/v3/systems/FreeRoam";
import { NEW_YORK_VENUES } from "../client/src/v3/codex/WorldAtlas";
import { initialUnlockState, evaluateChapter } from "../client/src/v3/systems/ChapterUnlock";
import { PLAYABLE_COUNT, SIDE_ACTIVITIES, TEMPLATE_COUNT, runSideActivity } from "../client/src/v3/systems/SideActivities";
import { adjustRelation, initialRelationshipState } from "../client/src/v3/systems/Relationship";

describe("纽约半开放世界样板引擎", () => {
  it("场所营业时段是真实约束，夜间咖啡店不可进入", () => {
    const cafe = NEW_YORK_VENUES.find((v) => v.id === "riverside_cafe")!;
    expect(venueIsOpen(cafe, "afternoon")).toBe(true);
    expect(venueIsOpen(cafe, "night")).toBe(false);
    const night = { ...initialFreeRoamState(), timeOfDay: "night" as const };
    expect(enterVenue(night, "riverside_cafe").ok).toBe(false);
    expect(enterVenue(initialFreeRoamState(), "riverside_cafe").ok).toBe(true);
  });

  it("隐藏地点未发现时不可进入，发现后可进入并触发隐藏成就", () => {
    let s = initialFreeRoamState();
    expect(enterVenue(s, "rooftop_hidden").ok).toBe(false);
    s = { ...s, hiddenPlaces: ["rooftop_hidden"], timeOfDay: "night" };
    const r = enterVenue(s, "rooftop_hidden");
    expect(r.ok).toBe(true);
    expect(r.state.achievements).toContain("hidden_rooftop");
    expect(r.unlockDelta?.hiddenEvents).toContain("hidden_rooftop_hidden");
  });

  it("日夜推进四段循环，夜晚之后进入次日清晨并恢复精力", () => {
    let s = initialFreeRoamState();
    const seen: string[] = [s.timeOfDay];
    for (let i = 0; i < 4; i++) { s = advanceTime(s).state; seen.push(s.timeOfDay); }
    expect(seen).toEqual(["morning", "afternoon", "evening", "night", "morning"]);
    expect(s.day).toBe(2);
    expect(s.exploreCountByDay[2]).toBe(0);
  });

  it("NPC 互动需在同一场所，Davis 偶遇增加好感度并发现隐藏地点", () => {
    let s = enterVenue({ ...initialFreeRoamState(), timeOfDay: "afternoon" }, "dumbo_bookstore").state;
    expect(talkToNpc(s, "caretaker").ok).toBe(false);
    const r = talkToNpc(s, "davis_encounter");
    expect(r.ok).toBe(true);
    expect(r.state.affinity.davis).toBe(2);
    expect(r.state.hiddenPlaces).toContain("rooftop_hidden");
    expect(r.unlockDelta?.affinity).toEqual({ davis: 2 });
  });

  it("拍照打卡不重复记录", () => {
    const a = takePhoto(initialFreeRoamState(), "高架公园");
    expect(a.ok).toBe(true);
    expect(takePhoto(a.state, "高架公园").ok).toBe(false);
  });

  it("快速旅行检查资金与城市解锁状态", () => {
    const s = initialFreeRoamState();
    expect(fastTravel(s, "tokyo", ["tokyo"]).state.funds).toBe(105);
    expect(fastTravel(s, "tokyo", []).ok).toBe(false);
    expect(fastTravel({ ...s, funds: 5 }, "tokyo", ["tokyo"]).ok).toBe(false);
  });

  it("随机事件确定性可复现，且事件池不会重复发放", () => {
    const s = initialFreeRoamState();
    expect(deterministicEvent(s).id).toBe(deterministicEvent(s).id);
    let cur = s;
    const triggered: string[] = [];
    for (let i = 0; i < 12; i++) {
      const ev = deterministicEvent(cur);
      const r = triggerRandomEvent(cur);
      cur = r.state;
      if (r.ok) triggered.push(ev.id);
    }
    expect(triggered.length).toBeGreaterThan(0);
    expect(triggered.length).toBeLessThanOrEqual(5);
    expect(new Set(triggered).size).toBe(triggered.length);
  });

  it("探索使用历史地点与真实选项效果，每日上限 2 次", () => {
    let s = initialFreeRoamState();
    const r1 = explorePlace(s, 0, "observe");
    expect(r1.ok).toBe(true);
    expect(r1.place?.name).toBe("高架公园旧轨道");
    expect(r1.state.souvenirs).toContain("铁轨间的一片黄叶");
    expect(r1.state.stamps).toContain("纽约 · 观察");
    const metDavis = { ...initialUnlockState(), completedMain: ["nine_day1_davis_m"] };
    const r2 = explorePlace(r1.state, 1, "talk", metDavis);
    expect(r2.ok).toBe(true);
    expect(r2.state.affinity.davis).toBe(1);
    const r3 = explorePlace(r2.state, 2, "rest");
    expect(r3.ok).toBe(false);
    expect(r3.message).toContain(`上限 ${MAX_EXPLORE_PER_DAY} 次`);
    expect(r3.state.exploreCountByDay[1]).toBe(2);
  });

  it("休息恢复精力且需要先进入场所", () => {
    expect(restAtVenue(initialFreeRoamState()).ok).toBe(false);
    const s = enterVenue(initialFreeRoamState(), "heartline_hotel").state;
    expect(restAtVenue(s).state.energy).toBeGreaterThan(s.energy);
  });

  it("自由探索增量可同步到章节解锁状态并真正解锁 Day 2", () => {
    let unlock = initialUnlockState();
    let free = initialFreeRoamState();
    // Day1 主线伏笔（历史 Day1 完成事件由 CampaignBridge 桥接，这里显式给出）
    unlock = { ...unlock, completedMain: ["nine_day1_davis_m"] };
    const r = explorePlace(free, 0, "observe");
    free = r.state;
    unlock = syncUnlock(unlock, r.unlockDelta);
    expect(unlock.stamps).toContain("纽约 · 观察");
    expect(unlock.exploredCities).toContain("new_york");
    expect(evaluateChapter(2, unlock).unlocked).toBe(true);
  });

  it("存档校验：损坏数据回退，不伪造状态", () => {
    expect(validateFreeRoamState(null).ok).toBe(false);
    expect(validateFreeRoamState({ schemaVersion: 9 }).ok).toBe(false);
    const good = validateFreeRoamState({ schemaVersion: 1, day: 4, energy: 999, timeOfDay: "bogus", stamps: ["a", 3] });
    expect(good.ok).toBe(true);
    expect(good.state.energy).toBe(20);
    expect(good.state.timeOfDay).toBe("morning");
    expect(good.state.stamps).toEqual([]);
  });
});

describe("12 类支线玩法", () => {
  it("恰好 12 类，V4.0 后全部为有真实逻辑的可玩项", () => {
    expect(SIDE_ACTIVITIES).toHaveLength(12);
    expect(PLAYABLE_COUNT).toBe(12);
    expect(TEMPLATE_COUNT).toBe(0);
    expect(SIDE_ACTIVITIES.every((a) => a.status === "playable")).toBe(true);
  });

  it("约会副本有真实资金/精力/好感度/纪念品变更", () => {
    const met = { ...initialUnlockState(), completedMain: ["nine_day1_davis_m"] };
    const r = runSideActivity("date_dungeon", initialFreeRoamState(), met, { leadId: "davis", placeIndex: 0 });
    expect(r.ok).toBe(true);
    expect(r.freeRoam.affinity.davis).toBe(6);
    expect(r.freeRoam.funds).toBe(100);
    expect(r.freeRoam.souvenirs).toContain("DUMBO 独立书店 · 约会纪念");
    expect(r.unlock.completedSides).toContain("date_davis_0");
  });

  it("兼职、健身、美食、寻宝、独行挑战都有真实前置条件与结果", () => {
    let fr = initialFreeRoamState();
    let un = initialUnlockState();
    const job = runSideActivity("part_time_job", fr, un);
    expect(job.ok).toBe(true);
    expect(job.freeRoam.funds).toBe(155);
    fr = job.freeRoam; un = job.unlock;
    const food = runSideActivity("food_exploration", fr, un, { subject: "午夜餐车咖啡" });
    expect(food.ok).toBe(true);
    expect(food.freeRoam.souvenirs).toContain("午夜餐车咖啡 · 味道笔记");
    const solo = runSideActivity("travel_challenge", food.freeRoam, food.unlock);
    expect(solo.ok).toBe(false); // 前置：至少一次拍照打卡
    const photo = takePhoto(solo.freeRoam, "街角");
    const solo2 = runSideActivity("travel_challenge", photo.state, solo.unlock);
    expect(solo2.ok).toBe(true);
    expect(solo2.unlock.soloChallenges).toContain("solo_day1");
  });
});

describe("V4.0 支线模板补完（节日 / 隐藏恋爱 / 特殊相遇）", () => {
  it("节日活动：按 Day 开放、消耗资金精力、真实写入纪念品与印章且不重复", () => {
    const fr = { ...initialFreeRoamState(), day: 6, cityId: "rio" };
    const r = runSideActivity("festival", fr, initialUnlockState());
    expect(r.ok).toBe(true);
    expect(r.freeRoam.funds).toBe(100);
    expect(r.freeRoam.energy).toBeLessThan(fr.energy);
    expect(r.freeRoam.souvenirs).toContain("里约街头色彩节 · 限定纪念");
    expect(r.freeRoam.stamps).toContain("里约热内卢 · 里约街头色彩节");
    expect(r.unlock.completedSides).toContain("festival_day6");
    expect(runSideActivity("festival", r.freeRoam, r.unlock).ok).toBe(false);
    expect(runSideActivity("festival", initialFreeRoamState(), initialUnlockState()).ok).toBe(false); // Day1 无节日
  });

  it("隐藏恋爱剧情：好感/旗标/隐藏地点全部满足才触发，且写入记忆与约会计数", () => {
    let rel = initialRelationshipState();
    const fr0 = { ...initialFreeRoamState(), activeLeadId: "davis" };
    expect(runSideActivity("hidden_romance", fr0, initialUnlockState(), {}, rel).ok).toBe(false);
    rel = adjustRelation(rel, "davis", { affinity: 45, trust: 30, positiveFlag: "truth_over_comfort" });
    rel = adjustRelation(rel, "davis", { positiveFlag: "honest_cut" });
    const fr = { ...fr0, hiddenPlaces: ["rooftop_hidden"] };
    const met = { ...initialUnlockState(), completedMain: ["nine_day1_davis_m"] };
    const r = runSideActivity("hidden_romance", fr, met, {}, rel);
    expect(r.ok).toBe(true);
    expect(r.rel.leads.davis.affinity).toBe(53);
    expect(r.rel.leads.davis.dates).toBe(1);
    expect(r.rel.leads.davis.memories.some((m) => m.includes("隐藏恋爱剧情"))).toBe(true);
    expect(r.rel.leads.davis.positiveFlags).toEqual(["truth_over_comfort", "honest_cut"]); // 隐藏剧情不补发第三枚旗标
    expect(r.unlock.hiddenEvents).toContain("hidden_romance_davis");
    expect(runSideActivity("hidden_romance", r.freeRoam, r.unlock, {}, r.rel).ok).toBe(false); // 已发生，不重复
  });

  it("特殊相遇：需 3 处探索，确定性选择未锁线男主，同日不重复", () => {
    const ach = ["explore_davis_0", "explore_davis_1", "explore_davis_2"];
    const fr = { ...initialFreeRoamState(), achievements: ach };
    expect(runSideActivity("special_encounter", { ...fr, achievements: ach.slice(0, 2) }, initialUnlockState()).ok).toBe(false);
    const met = { ...initialUnlockState(), completedMain: ["nine_day1_davis_m"] };
    const r = runSideActivity("special_encounter", fr, met, {}, initialRelationshipState());
    expect(r.ok).toBe(true);
    expect(r.message).toContain("好感度 +4");
    expect(r.unlock.hiddenEvents).toContain("encounter_day1");
    const again = runSideActivity("special_encounter", r.freeRoam, r.unlock, {}, r.rel);
    expect(again.ok).toBe(false);
    // 同输入同结果（确定性）
    const again2 = runSideActivity("special_encounter", fr, met, {}, initialRelationshipState());
    expect(again2.message).toBe(r.message);
  });
});
