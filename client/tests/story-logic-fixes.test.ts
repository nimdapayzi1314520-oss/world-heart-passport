/**
 * 2026-12-18 第一批逻辑错误修复的回归测试（审核表 P-05/P-08/P-09/P-11/P-12 + Day7 远程通话）。
 * 每条用例对应一个修复前会发生的错误行为。
 */
import { describe, expect, it } from "vitest";
import { initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";
import { applyDayChoice, buildDayScenes } from "../client/src/v3/systems/DayScene";
import { dateSpotFor, dateView } from "../client/src/v3/systems/Dates";
import {
  enterVenue, explorePlace, initialFreeRoamState, talkToNpc, triggerRandomEvent,
} from "../client/src/v3/systems/FreeRoam";
import { applyLateChoice, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import {
  advanceSolo, chooseSingleRoute, initialRelationshipState, validateRelationshipState,
} from "../client/src/v3/systems/Relationship";
import { runSideActivity } from "../client/src/v3/systems/SideActivities";
import { chooseItineraryScene, nextStoryDestination, travelToNextStory } from "../client/src/v4/CampaignItinerary";
import {
  initialGameData, migrateSave, shouldWriteAutosave, validateGameData,
} from "../client/src/v4/SaveSystem";
import { getLead } from "../client/src/v3/codex/NineLeads";
import { getLore } from "../client/src/v3/codex/CharacterLore";

const met = (...ids: string[]) => ({
  ...initialUnlockState(),
  completedMain: ids.map((id) => `nine_day1_${id}_m`),
});

describe("P-05 支线/偶遇的城市与初遇校验", () => {
  it("探索偶遇：未初遇不能走近交谈，观察/休息不切换同行者", () => {
    const s = initialFreeRoamState(); // 纽约，地点 1 是 DUMBO 书店（Davis 偶遇点）
    const talk = explorePlace(s, 1, "talk", initialUnlockState());
    expect(talk.ok).toBe(false);
    expect(talk.state.exploreCountByDay[1] ?? 0).toBe(0); // 不消耗探索次数
    const observe = explorePlace(s, 1, "observe", met("davis"));
    expect(observe.ok).toBe(true);
    expect(observe.state.activeLeadId).toBeNull();
    expect(observe.state.affinity.davis).toBeUndefined();
    const rest = explorePlace(s, 1, "rest", met("davis"));
    expect(rest.state.activeLeadId).toBeNull();
    const metTalk = explorePlace(s, 1, "talk", met("davis"));
    expect(metTalk.ok).toBe(true);
    expect(metTalk.state.activeLeadId).toBe("davis");
    expect(metTalk.state.affinity.davis).toBe(1);
  });

  it("Davis 书店偶遇只发一次好感，重复对话不刷数值；异国不能对话", () => {
    const s = enterVenue({ ...initialFreeRoamState(), timeOfDay: "afternoon" }, "dumbo_bookstore").state;
    const first = talkToNpc(s, "davis_encounter");
    expect(first.state.affinity.davis).toBe(2);
    const again = talkToNpc(first.state, "davis_encounter");
    expect(again.ok).toBe(true);
    expect(again.state.affinity.davis).toBe(2);
    expect(again.unlockDelta?.affinity).toBeUndefined();
    const abroad = talkToNpc({ ...s, cityId: "tokyo" }, "davis_encounter");
    expect(abroad.ok).toBe(false);
  });

  it("随机事件按当前城市取池，不串城（第4批十城各有事件池）", () => {
    const tokyo = triggerRandomEvent({ ...initialFreeRoamState(), cityId: "tokyo" });
    expect(tokyo.ok).toBe(true);
    expect(tokyo.state.seenEvents[0]).toMatch(/^tokyo_/);
    const ny = triggerRandomEvent(initialFreeRoamState());
    expect(ny.ok).toBe(true);
    expect(ny.state.seenEvents[0]).not.toMatch(/^tokyo_/);
  });

  it("约会副本：未初遇/异国/同日重复都被拒绝", () => {
    const ny = initialFreeRoamState();
    expect(runSideActivity("date_dungeon", ny, initialUnlockState(), { leadId: "davis" }).ok).toBe(false);
    expect(runSideActivity("date_dungeon", { ...ny, cityId: "tokyo" }, met("davis"), { leadId: "davis" }).ok).toBe(false);
    const ok = runSideActivity("date_dungeon", ny, met("davis"), { leadId: "davis" });
    expect(ok.ok).toBe(true);
    expect(runSideActivity("date_dungeon", ok.freeRoam, ok.unlock, { leadId: "davis" }).ok).toBe(false);
  });

  it("寻宝按当前城市取数，不按同行者读错城市", () => {
    const tokyo = { ...initialFreeRoamState(), cityId: "tokyo", activeLeadId: "davis" };
    const r = runSideActivity("city_treasure", tokyo, initialUnlockState(), { placeIndex: 0 });
    expect(r.ok).toBe(true);
    expect(r.freeRoam.souvenirs).toContain("一张咖啡计时纸"); // 东京旧式喫茶店，而非纽约纪念品
    expect(r.unlock.completedSides).toContain("treasure_minato_0");
  });

  it("节日不能异国参加；同行好感只给已初遇且在场的人", () => {
    const day5ny = { ...initialFreeRoamState(), day: 6 }; // 里约节，人却在纽约
    expect(runSideActivity("festival", day5ny, met("luca")).ok).toBe(false);
    const day5rioDavis = { ...initialFreeRoamState(), day: 6, cityId: "rio", activeLeadId: "davis" };
    const r = runSideActivity("festival", day5rioDavis, met("davis", "luca"), {}, initialRelationshipState());
    expect(r.ok).toBe(true);
    expect(r.rel.leads.davis.affinity).toBe(0); // Davis 不在里约，不加分
    const day5rioLuca = { ...day5rioDavis, activeLeadId: "luca" };
    const r2 = runSideActivity("festival", day5rioLuca, met("luca"), {}, initialRelationshipState());
    expect(r2.rel.leads.luca.affinity).toBe(3);
  });

  it("特殊相遇：未登场/异国角色不能提前出现，且不复用初遇文案", () => {
    const ach = ["explore_davis_0", "explore_davis_1", "explore_davis_2"];
    const ny = { ...initialFreeRoamState(), achievements: ach };
    expect(runSideActivity("special_encounter", ny, initialUnlockState()).ok).toBe(false);
    expect(runSideActivity("special_encounter", { ...ny, cityId: "tokyo" }, met("davis")).ok).toBe(false);
    const r = runSideActivity("special_encounter", ny, met("davis"), {}, initialRelationshipState());
    expect(r.ok).toBe(true);
    expect(r.freeRoam.log.join("\n")).not.toContain(getLead("davis")!.themes.M);
  });
});

describe("Day7 Davis 远程通话脱离行程", () => {
  it("场景标记远程且地点不再写纽约", () => {
    const scene = buildDayScenes(7).find((x) => x.leadId === "davis")!;
    expect(scene.remote).toBe(true);
    expect(scene.location).toBe("远程通话");
  });

  it("人在里约即可完成，不被行程强制回纽约", () => {
    const base = initialGameData("旅人");
    const data = {
      ...base,
      intro: { ...base.intro, step: 5, completed: true },
      unlock: { ...base.unlock, currentDay: 7, completedMain: ["nine_day7_luca_c"] }, // 下午 Luca C 已完成，夜里 Davis 远程
      free: { ...base.free, day: 7, cityId: "rio" },
    };
    const dest = nextStoryDestination(data);
    expect(dest?.remote).toBe(true);
    expect(dest?.cityId).toBe("rio");
    const travel = travelToNextStory(data);
    expect(travel.ok).toBe(true);
    expect(travel.data.free.cityId).toBe("rio");
    const chosen = chooseItineraryScene(data, dest!.sceneId, 0);
    expect(chosen.ok, chosen.message).toBe(true);
    expect(chosen.data.free.cityId).toBe("rio");
    expect(chosen.data.unlock.completedMain).toContain("nine_day7_davis_b");
  });
});

describe("P-12 存档：不覆盖自动存档、迁移缺字段明确处理", () => {
  it("刚创建/读入的数据不回写 autosave，之后的数据正常写", () => {
    const fresh = initialGameData("新人");
    expect(shouldWriteAutosave(fresh, fresh)).toBe(false);
    expect(shouldWriteAutosave({ ...fresh }, fresh)).toBe(true);
    expect(shouldWriteAutosave(fresh, null)).toBe(true);
  });

  it("迁移缺 rel 明确拒绝，不静默补空", () => {
    const d = initialGameData("旅人") as unknown as Record<string, unknown>;
    const { rel: _rel, ...noRel } = d;
    const r = migrateSave({ schemaVersion: 1, data: noRel }, "slot-1", 1000);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("rel");
    // v3 legacy 旧格式本就没有 rel 字段，仍可如实导入（空关系，无数据可丢）。
    const legacy = migrateSave({ unlock: noRel.unlock, free: noRel.free }, "slot-1", 1000);
    expect(legacy.ok, legacy.reason).toBe(true);
    expect(legacy.slot?.data.rel.soloProgress).toBe(0);
  });

  it("迁移缺 intro：有进度按已完成开场读入，无进度从开场开始", () => {
    const base = initialGameData("旅人");
    const progressed = {
      ...base,
      unlock: { ...base.unlock, currentDay: 6, completedMain: ["nine_day1_davis_m"] },
    } as unknown as Record<string, unknown>;
    const { intro: _i1, ...noIntroProgressed } = progressed;
    const r1 = migrateSave({ schemaVersion: 1, data: noIntroProgressed }, "slot-1", 1000);
    expect(r1.ok, r1.reason).toBe(true);
    expect(r1.slot?.data.intro.completed).toBe(true);

    const { intro: _i2, ...noIntroFresh } = base as unknown as Record<string, unknown>;
    const r2 = migrateSave({ schemaVersion: 1, data: noIntroFresh }, "slot-1", 1000);
    expect(r2.ok, r2.reason).toBe(true);
    expect(r2.slot?.data.intro.completed).toBe(false);
  });

  it("已推进天数但 intro 未完成的存档按已完成开场读入，不软锁", () => {
    const base = initialGameData("旅人");
    const damaged = { ...base, unlock: { ...base.unlock, currentDay: 10 } };
    const checked = validateGameData(JSON.parse(JSON.stringify(damaged)));
    expect(checked.ok).toBe(true);
    expect(checked.data.intro.completed).toBe(true);
  });
});

describe("P-08 独行记忆落盘", () => {
  it("advanceSolo 把记忆写入 soloMemories 并可经存档校验往返", () => {
    let rel = chooseSingleRoute(initialRelationshipState());
    rel = advanceSolo(rel, "独自保留旅行路线");
    rel = advanceSolo(rel, "独行 · 重新整理旅行计划");
    expect(rel.soloProgress).toBe(2);
    expect(rel.soloMemories).toEqual(["独自保留旅行路线", "独行 · 重新整理旅行计划"]);
    const roundTrip = validateRelationshipState(JSON.parse(JSON.stringify(rel)));
    expect(roundTrip.ok).toBe(true);
    expect(roundTrip.state.soloMemories).toEqual(rel.soloMemories);
  });

  it("旧存档没有 soloMemories 字段时按空数组读入", () => {
    const old = JSON.parse(JSON.stringify(initialRelationshipState())) as Record<string, unknown>;
    delete old.soloMemories;
    const checked = validateRelationshipState(old);
    expect(checked.ok).toBe(true);
    expect(checked.state.soloMemories).toEqual([]);
  });
});

describe("P-09 界面数值与实际存储对齐", () => {
  it("主线选择只报告实际落盘的好感/信任/精力，不报 A/T/C/S", () => {
    const scene = buildDayScenes(1)[0];
    const positive = applyDayChoice(scene, 0, initialUnlockState(), initialFreeRoamState());
    expect(positive.effectLines.join(" ")).toContain("好感 +6 / 信任 +6");
    expect(positive.effectLines.join(" ")).not.toMatch(/[ATCS] \+/);
    const distant = applyDayChoice(scene, 2, initialUnlockState(), initialFreeRoamState());
    expect(distant.effectLines.join(" ")).toContain("信任 -3");
    expect(distant.effectLines.join(" ")).toContain("精力 +2");
    expect(distant.effectLines.join(" ")).not.toContain("S +");
  });

  it("独行记录只报告独行进度，不报 S/I", () => {
    const rel = chooseSingleRoute(initialRelationshipState());
    const scene = routeDetailScene(24, rel, { id: "route_single", text: "", preview: "", kind: "route_single", day: 24 })!;
    expect(scene.choices[0].preview).not.toMatch(/[SI]\+/);
    const r = applyLateChoice(scene, scene.choices[0], rel);
    expect(r.effectLines.join(" ")).not.toMatch(/[SI]\+/);
    expect(r.rel.soloMemories.length).toBeGreaterThan(0);
  });
});

describe("P-11 Noah 约会地点对齐", () => {
  it("UI 约会地点与 lore 文本发生地一致，lore 能触发", () => {
    expect(dateSpotFor("noah")).toBe("海堤雨棚");
    const view = dateView({ leadId: "noah", day: 4, cityId: "vancouver", spot: dateSpotFor("noah")!, time: "afternoon", step: "conversation" });
    expect(view.text).toBe(getLore("noah")?.dateScenario);
    expect(dateSpotFor("davis")).toBe("DUMBO 独立书店");
  });
});
