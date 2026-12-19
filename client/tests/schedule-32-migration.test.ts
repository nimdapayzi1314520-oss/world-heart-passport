/**
 * 32 天排期整合 + 存档迁移（SAVE_SCHEMA_VERSION 2 → 3）回归测试。
 * 排期：纽约1–3 / 温哥华4–5 / 里约6–7 / 东京8–9 / 首尔10–11 / 日内瓦12–13 /
 * 都柏林14–15 / 巴塞罗那16–17 / 哥本哈根18–19 / 新加坡汇合20–22 / 锁线23 /
 * 路线24–31（排他29、补确认31）/ 结局32。
 */
import { describe, expect, it } from "vitest";
import { NINE_LEADS, getLead } from "../client/src/v3/codex/NineLeads";
import {
  DAY_COUNT, EARLY_END_DAY, EXCLUSIVITY_DAY, FINAL_DAY, LOCK_DAY, NEW_YORK_VENUES,
  RECONFIRM_DAY, ROUTE_END_DAY, ROUTE_START_DAY, SINGAPORE_START_DAY, TIMELINE_PAIRS,
  unlockTravelCities,
} from "../client/src/v3/codex/WorldAtlas";
import { initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";
import { applyDayChoice, buildDayScenes } from "../client/src/v3/systems/DayScene";
import { initialFreeRoamState } from "../client/src/v3/systems/FreeRoam";
import { buildLateScenes, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import { adjustRelation, initialRelationshipState, lockRoute } from "../client/src/v3/systems/Relationship";
import { FESTIVALS } from "../client/src/v3/systems/SideActivities";
import { CAMPAIGN_WORLD_CELLS, validateCampaignWorldAtlas } from "../client/src/game/GlobalCampaignAtlas";
import { DAY_ROUTE_CATALOG, validateDayRouteCatalog } from "../client/src/game/DayRouteCatalog";
import { chooseItineraryScene, nextStoryDestination } from "../client/src/v4/CampaignItinerary";
import { initialGameData, migrateSave, type GameData } from "../client/src/v4/SaveSystem";
import { advanceStory, recordEarlyRelationship } from "../client/src/v4/StoryFlow";

describe("32 天排期落地", () => {
  it("单一常量源与逐日场景齐全、无空场", () => {
    expect([DAY_COUNT, EARLY_END_DAY, LOCK_DAY, ROUTE_START_DAY, ROUTE_END_DAY,
      EXCLUSIVITY_DAY, RECONFIRM_DAY, FINAL_DAY, SINGAPORE_START_DAY])
      .toEqual([32, 22, 23, 24, 31, 29, 31, 32, 20]);
    for (let day = 1; day <= EARLY_END_DAY; day++) {
      expect(buildDayScenes(day).length, `Day ${day} 不空场`).toBeGreaterThan(0);
    }
    expect(buildDayScenes(3).map((s) => s.id)).toEqual(["nine_day3_davis_departure"]);
    const rel = initialRelationshipState();
    for (let day = LOCK_DAY; day <= FINAL_DAY; day++) {
      expect(buildLateScenes(day, rel).length, `Day ${day} 不空场`).toBeGreaterThan(0);
    }
  });

  it("城市顺序逐日正确、无同日跨洲（Day7 远程除外）", () => {
    const cityOf = (day: number) => buildDayScenes(day)
      .filter((s) => !s.remote)
      .map((s) => (day >= SINGAPORE_START_DAY ? "singapore_city" : getLead(s.leadId)!.cityId));
    const expected: Record<number, string> = {
      1: "new_york", 2: "new_york", 3: "new_york", 4: "vancouver", 5: "vancouver",
      6: "rio", 7: "rio", 8: "tokyo", 9: "tokyo", 10: "seoul", 11: "seoul",
      12: "geneva", 13: "geneva", 14: "dublin", 15: "dublin", 16: "barcelona",
      17: "barcelona", 18: "copenhagen", 19: "copenhagen",
      20: "singapore_city", 21: "singapore_city", 22: "singapore_city",
    };
    for (let day = 1; day <= EARLY_END_DAY; day++) {
      expect(new Set(cityOf(day)), `Day ${day} 单一城市`).toEqual(new Set([expected[day]]));
    }
    const day7 = buildDayScenes(7);
    expect(day7.map((s) => [s.leadId, s.type, s.period])).toEqual([
      ["luca", "C", "下午"], ["davis", "B", "夜晚"],
    ]);
    expect(day7[1].remote).toBe(true);
    expect(buildDayScenes(2)[0].location).toContain("布鲁克林独立纪录片工作室");
    expect(buildDayScenes(3)[0].location).toContain("曼哈顿试映室");
  });

  it("timelineDays 与 TIMELINE_PAIRS 推导一致；汇合动机/场所逐人具体", () => {
    for (const lead of NINE_LEADS) {
      const derived = Object.entries(TIMELINE_PAIRS)
        .filter(([, pairs]) => pairs.some(([id]) => id === lead.id))
        .map(([day]) => Number(day));
      expect(lead.timelineDays, lead.id).toEqual(derived);
      expect(lead.convergence?.source).toBe("new-design");
      expect(lead.convergence?.venue).toContain("新加坡");
    }
    const day20 = buildDayScenes(20);
    expect(day20.map((s) => s.period)).toEqual(["傍晚", "夜晚", "深夜"]);
    expect(day20[0].text).toContain("汇合站设在新加坡");
    expect(day20[0].text).toContain(getLead("noah")!.convergence!.reason);
    expect(day20[0].text).toContain(getLead("noah")!.themes.B);
    expect(day20[0].location).toBe(getLead("noah")!.convergence!.venue);
    const alonsoB = buildDayScenes(22).find((s) => s.leadId === "alonso")!;
    expect(alonsoB.location).toContain("借用的社区排练室");
    expect(alonsoB.text).toContain(getLead("alonso")!.themes.B);
  });

  it("T/R 零数值零旗标零印章，只有选择与记忆差异；九人主线公平 16/22", () => {
    for (const scene of [buildDayScenes(3)[0], buildDayScenes(20)[2]]) {
      expect(scene.numeric).toBe(false);
      expect(scene.source).toBe("new-design");
      const r = applyDayChoice(scene, 0, initialUnlockState(), initialFreeRoamState());
      expect(r.ok).toBe(true);
      expect(r.freeRoam.affinity.davis).toBeUndefined();
      expect(r.freeRoam.stamps).toEqual([]);
      expect(r.unlock.hiddenEvents).toEqual([]);
      const relPos = recordEarlyRelationship(initialRelationshipState(), scene, 0);
      const relDist = recordEarlyRelationship(initialRelationshipState(), scene, 2);
      expect(relPos.leads.davis.affinity).toBe(0);
      expect(relPos.leads.davis.trust).toBe(0);
      expect(relPos.leads.davis.positiveFlags).toEqual([]);
      expect(relPos.leads.davis.memories).not.toEqual(relDist.leads.davis.memories);
      expect(relPos.leads.davis.pivotalChoices).not.toEqual(relDist.leads.davis.pivotalChoices);
    }
    for (const lead of NINE_LEADS) {
      let rel = initialRelationshipState();
      for (let day = 1; day <= EARLY_END_DAY; day++) {
        for (const scene of buildDayScenes(day)) {
          if (scene.leadId === lead.id) rel = recordEarlyRelationship(rel, scene, 0);
        }
      }
      expect([rel.leads[lead.id].affinity, rel.leads[lead.id].trust], lead.id).toEqual([16, 22]);
      expect(rel.leads[lead.id].positiveFlags).toEqual(lead.keyFlags.positive);
    }
  });

  it("节日新表、旅行解锁阈值、纽约新场所、288 格与 32 条目录", () => {
    expect(Object.keys(FESTIVALS).map(Number)).toEqual([2, 5, 6, 9, 10, 13, 15, 16, 19, 22, 32]); // 第4批十城各至少一场
    expect(FESTIVALS[2]).toMatchObject({ name: "纽约冬夜市集", cityId: "new_york" });
    expect(FESTIVALS[22].cityId).toBe("singapore_city");
    expect(FESTIVALS[32]).toMatchObject({ name: "护照终章夜", cityId: "singapore_city" });
    expect(unlockTravelCities(19)).not.toContain("singapore_city");
    expect(unlockTravelCities(20)).toContain("singapore_city");
    expect(NEW_YORK_VENUES.map((v) => v.id)).toContain("brooklyn_studio");
    expect(NEW_YORK_VENUES.map((v) => v.id)).toContain("screening_room");
    expect(CAMPAIGN_WORLD_CELLS).toHaveLength(288);
    expect(validateCampaignWorldAtlas()).toEqual([]);
    expect(DAY_ROUTE_CATALOG).toHaveLength(32);
    expect(validateDayRouteCatalog()).toEqual([]);
    expect(DAY_ROUTE_CATALOG[2].cityId).toBe("new_york");
    expect(DAY_ROUTE_CATALOG[13].cityId).toBe("dublin");
    expect(DAY_ROUTE_CATALOG[15].cityId).toBe("barcelona");
  });

  it("路线段回锁线城市、独行留新加坡、结局回新加坡；锁线同步同行者", () => {
    let rel = initialRelationshipState();
    rel = adjustRelation(rel, "minato", { affinity: 30, trust: 30, positiveFlag: "broke_protocol" });
    rel = lockRoute(rel, "minato");
    const hub = buildLateScenes(24, rel)[0];
    expect(hub.location).toContain("东京");
    expect(hub.text).toContain("飞机落地东京");
    expect(routeDetailScene(24, rel, hub.choices[0])!.location).toContain("东京");
    expect(buildLateScenes(32, rel)[0].text).toContain("从东京回到新加坡");
    const soloHub = buildLateScenes(24, initialRelationshipState())[0];
    expect(soloHub.location).toContain("新加坡");

    const base = initialGameData("旅人");
    const data: GameData = {
      ...base,
      intro: { ...base.intro, step: 5, completed: true },
      unlock: { ...base.unlock, currentDay: 23, stamps: ["1", "2", "3", "4", "5", "6"] },
      free: { ...base.free, day: 23, cityId: "singapore_city", activeLeadId: "davis" },
      rel: adjustRelation(initialRelationshipState(), "minato", { affinity: 30, trust: 30, positiveFlag: "broke_protocol" }),
    };
    const locked = chooseItineraryScene(data, "nine_day23_lock", "lock_minato");
    expect(locked.ok, locked.message).toBe(true);
    expect(locked.data.free.activeLeadId).toBe("minato");
    const routeData: GameData = {
      ...locked.data,
      unlock: { ...locked.data.unlock, currentDay: 24, completedMain: [...locked.data.unlock.completedMain, "v4_late_completed_23"] },
      free: { ...locked.data.free, day: 24 },
    };
    expect(nextStoryDestination(routeData)?.cityId).toBe("tokyo");
    const finalData: GameData = {
      ...routeData,
      unlock: { ...routeData.unlock, currentDay: 32 },
      free: { ...routeData.free, day: 32, cityId: "tokyo" },
    };
    expect(nextStoryDestination(finalData)?.cityId).toBe("singapore_city");
  });
});

// ---------- 旧存档迁移 ----------

const OLD_EARLY = [
  "nine_day1_davis_m", "nine_day2_davis_c", "nine_day3_noah_m", "nine_day4_noah_c",
  "nine_day5_luca_m", "nine_day6_luca_c", "nine_day7_davis_b", "nine_day8_minato_m",
  "nine_day9_minato_c", "nine_day10_jaewon_m", "nine_day11_jaewon_c",
  "nine_day12_elian_m", "nine_day13_elian_c", "nine_day14_conor_m", "nine_day14_alonso_m",
  "nine_day15_conor_c", "nine_day15_alonso_c", "nine_day16_mikkel_m", "nine_day17_mikkel_c",
  "nine_day18_noah_b", "nine_day18_luca_b", "nine_day19_minato_b", "nine_day19_jaewon_b",
  "nine_day19_elian_b", "nine_day20_conor_b", "nine_day20_mikkel_b", "nine_day20_alonso_b",
];

function oldSave(day: number, completedMain: string[], mutate?: (d: GameData) => GameData) {
  const base = initialGameData("旅人");
  let data: GameData = {
    ...base,
    intro: { ...base.intro, step: 5, completed: true },
    unlock: { ...base.unlock, currentDay: day, completedMain,
      stamps: ["纽约 · a", "温哥华 · b", "里约 · c", "东京 · d", "首尔 · e", "日内瓦 · f", "都柏林 · g"] },
    free: { ...base.free, day },
  };
  if (mutate) data = mutate(data);
  return { schemaVersion: 2, createdAt: 1000, updatedAt: 2000, data: JSON.parse(JSON.stringify(data)) as GameData };
}

describe("旧存档 30→32 天迁移", () => {
  it("旧 Day14 半日：Conor 已完成、Alonso 未完成，天数重算不拽回", () => {
    const completed = OLD_EARLY.slice(0, 14); // 至 nine_day14_conor_m
    const r = migrateSave(oldSave(14, completed), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    const d = r.slot!.data;
    expect(d.unlock.completedMain).toContain("nine_day14_conor_m");
    expect(d.unlock.completedMain).not.toContain("nine_day16_alonso_m");
    expect(d.unlock.completedMain).toContain("nine_day3_davis_departure");
    expect(d.unlock.currentDay).toBe(15); // 下一场 Day15 Conor C，Alonso 顺延 Day16
    expect(d.free.day).toBe(15);
    expect(r.slot!.schemaVersion).toBe(3);
  });

  it("旧 Day14 Alonso 已完成映射到 Day16，Conor 仍在 Day14", () => {
    const completed = [...OLD_EARLY.slice(0, 13), "nine_day14_alonso_m"];
    const r = migrateSave(oldSave(14, completed), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.unlock.completedMain).toContain("nine_day16_alonso_m");
    expect(r.slot!.data.unlock.currentDay).toBe(14);
  });

  it("汇合段中途不补记 Davis 场，留待 Day20 亲历", () => {
    const completed = OLD_EARLY.slice(0, 22); // 至 nine_day19_minato_b
    const r = migrateSave(oldSave(19, completed), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    const d = r.slot!.data;
    expect(d.unlock.completedMain).toContain("nine_day20_noah_b");
    expect(d.unlock.completedMain).toContain("nine_day21_minato_b");
    expect(d.unlock.completedMain).not.toContain("nine_day20_davis_reunion");
    expect(d.unlock.currentDay).toBe(20);
  });

  it("已锁线补记 Davis 汇合场，路线进度与旗标映射", () => {
    const completed = [...OLD_EARLY, "nine_day21_lock", "nine_day21_davis_d",
      "nine_day22_route", "nine_day22_davis_route", "v4_late_completed_21",
      "v4_late_completed_22", "v4_late_completed_23"];
    const r = migrateSave(oldSave(24, completed, (d) => ({
      ...d,
      rel: {
        ...d.rel, lockedLeadId: "davis",
        flags: ["nine_day21_done", "nine_route_day_22", "nine_route_day_23"],
        leads: { ...d.rel.leads, davis: { ...d.rel.leads.davis, stage: "locked" as const,
          pivotalChoices: ["lock_route", "d_clear", "route_clear_22", "route_clear_23"] } },
      },
    })), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    const d = r.slot!.data;
    expect(d.unlock.completedMain).toContain("nine_day20_davis_reunion");
    expect(d.unlock.completedMain).toContain("nine_day23_davis_d");
    expect(d.unlock.completedMain).toContain("v4_late_completed_25");
    expect(d.rel.flags).toContain("nine_day23_done");
    expect(d.rel.flags).toContain("nine_route_day_25");
    expect(d.rel.leads.davis.pivotalChoices).toContain("route_clear_25");
    expect(d.unlock.currentDay).toBe(26);
    expect(d.free.day).toBe(26);
  });

  it("独行中途按 soloProgress 重算路线日", () => {
    const completed = [...OLD_EARLY, "nine_day21_lock", "v4_late_completed_21"];
    const r = migrateSave(oldSave(24, completed, (d) => ({
      ...d,
      rel: { ...d.rel, flags: ["nine_day21_done", "single_route"], soloProgress: 3 },
    })), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.unlock.currentDay).toBe(26);
  });

  it("已结局直接 Day32，结局与 final 映射保留", () => {
    const completed = [...OLD_EARLY, "nine_day21_lock", "nine_day30_final", "v4_late_completed_30"];
    const r = migrateSave(oldSave(30, completed, (d) => ({
      ...d,
      rel: { ...d.rel, lockedLeadId: "noah", endingId: "he" as const, endingLocked: true,
        flags: ["nine_day21_done", "final_commit"] },
    })), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.unlock.currentDay).toBe(32);
    expect(r.slot!.data.unlock.completedMain).toContain("nine_day32_final");
    expect(r.slot!.data.rel.endingId).toBe("he");
    expect(r.slot!.data.rel.endingLocked).toBe(true);
  });

  it("未锁线封顶 Day22，印章门槛不被迁移绕过", () => {
    const few = migrateSave(oldSave(21, OLD_EARLY, (d) => ({
      ...d, unlock: { ...d.unlock, stamps: ["1", "2", "3"] },
    })), "slot-1", 3000);
    expect(few.ok, few.reason).toBe(true);
    expect(few.slot!.data.unlock.currentDay).toBe(22);
    expect(advanceStory(few.slot!.data).ok).toBe(false);
    const enough = migrateSave(oldSave(21, OLD_EARLY), "slot-1", 3000);
    expect(enough.slot!.data.unlock.currentDay).toBe(22);
    const adv = advanceStory(enough.slot!.data);
    expect(adv.ok, adv.reason).toBe(true);
    expect(adv.state.currentDay).toBe(23);
  });

  it("幂等：迁移后 v3 存档再读不二次映射；V3 legacy 新排期束不双映射", () => {
    const first = migrateSave(oldSave(21, OLD_EARLY), "slot-1", 3000);
    expect(first.ok).toBe(true);
    const second = migrateSave(JSON.parse(JSON.stringify(first.slot)), "slot-1", 4000);
    expect(second.ok, second.reason).toBe(true);
    expect(second.slot!.data.unlock.completedMain).toEqual(first.slot!.data.unlock.completedMain);
    expect(second.slot!.data.unlock.currentDay).toBe(first.slot!.data.unlock.currentDay);
    expect(second.upgradedFrom).toBeUndefined();

    const legacyNew = {
      scheduleVersion: 3,
      unlock: { ...initialUnlockState(), currentDay: 22, completedMain: ["nine_day22_conor_b"] },
      free: { ...initialFreeRoamState(22) },
      rel: initialRelationshipState(),
    };
    const r = migrateSave(legacyNew, "slot-2", 3000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.unlock.completedMain).toContain("nine_day22_conor_b");
    expect(r.slot!.data.unlock.completedMain).not.toContain("nine_day24_conor_b");
  });

  it("memory_burn 旧档迁移为 ne 保留锁定、剥离旗标", () => {
    const r = migrateSave(oldSave(30, [...OLD_EARLY, "nine_day30_final"], (d) => ({
      ...d,
      rel: { ...d.rel, endingId: "memory_burn" as never, endingLocked: true, flags: ["memory_burn"] },
    })), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    expect(r.slot!.data.rel.endingId).toBe("ne");
    expect(r.slot!.data.rel.endingLocked).toBe(true);
    expect(r.slot!.data.rel.flags).not.toContain("memory_burn");
  });

  it("带天数 token 与探索次数键映射（节日/约会分角色/同日合并取大）", () => {
    const r = migrateSave(oldSave(15, OLD_EARLY.slice(0, 17), (d) => ({
      ...d,
      unlock: { ...d.unlock, completedSides: ["festival_day25", "festival_day15", "date_day14_alonso", "date_day14_conor", "encounter_day18"] },
      free: { ...d.free, exploreCountByDay: { 3: 1, 6: 2, 7: 1 } },
    })), "slot-1", 3000);
    expect(r.ok, r.reason).toBe(true);
    const d = r.slot!.data;
    expect(d.unlock.completedSides).toEqual(expect.arrayContaining(
      ["festival_day2", "festival_day16", "date_day16_alonso", "date_day14_conor", "encounter_day20"]));
    expect(d.free.exploreCountByDay).toEqual({ 4: 1, 7: 2 });
  });

  it("旧存档 currentDay 非法明确拒绝，不伪造进度", () => {
    const r = migrateSave(oldSave(31, OLD_EARLY), "slot-1", 3000);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("currentDay");
  });
});
