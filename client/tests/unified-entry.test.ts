import { describe, expect, it } from "vitest";
import { showDevLinks } from "../client/src/v4/EntryPolicy";
import {
  LEGACY_ARCHIVE_KEY, NY_CAMPAIGN_KEY, NY_DAY1_KEY, initialGameData, listSlots,
  upgradeSaves, writeSlot, type StorageLike,
} from "../client/src/v4/SaveSystem";
import { CITY_TRANSITIONS, CITIES } from "../client/src/v3/codex/WorldAtlas";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";
import { applyIntroChoice, applyIntroInteraction, finishIntro, introStepContent } from "../client/src/v4/Onboarding";
import { resolveDayRoute, getDayRoute } from "../client/src/game/DayRouteCatalog";
import { travelToNextStory } from "../client/src/v4/CampaignItinerary";

class Mem implements StorageLike {
  values = new Map<string, string>();
  get length() { return this.values.size; }
  key(i: number) { return [...this.values.keys()][i] ?? null; }
  getItem(k: string) { return this.values.get(k) ?? null; }
  setItem(k: string, v: string) { this.values.set(k, v); }
  removeItem(k: string) { this.values.delete(k); }
}

const nyDay1 = JSON.stringify({
  playerName: "阿岚", stage: "complete",
  day1: { met_davis_day1: true, davisFirstEncounter: true, completed: true },
  passportStamps: ["new_york_day1_stamp"],
});
const nyCampaign = JSON.stringify({
  version: 1, currentDay: 2, completedDays: [1], flags: [], choices: {},
  affinity: 80, stamps: ["nyc_day1_stamp"], endingId: null, eventSequence: 1,
});

describe("单入口单存档统一路线", () => {
  it("开发链接只在 ?dev=1 时露出", () => {
    expect(showDevLinks("")).toBe(false);
    expect(showDevLinks("?mode=v3")).toBe(false);
    expect(showDevLinks("?dev=1")).toBe(true);
  });

  it("旧纽约存档归档原文并纪念导入，不伪造数值/旗标/印章门槛", () => {
    const s = new Mem();
    s.setItem(NY_DAY1_KEY, nyDay1);
    s.setItem(NY_CAMPAIGN_KEY, nyCampaign);
    const r = upgradeSaves(s, 1000);
    expect(r.migrated).toBe(1);
    // 原键保留，归档键存原文
    expect(s.getItem(NY_DAY1_KEY)).toBe(nyDay1);
    expect(s.getItem(NY_CAMPAIGN_KEY)).toBe(nyCampaign);
    const archive = JSON.parse(s.getItem(LEGACY_ARCHIVE_KEY)!);
    expect(archive.entries[NY_DAY1_KEY]).toBe(nyDay1);
    const slot = listSlots(s)[0];
    expect(slot.playerName).toBe("阿岚");
    expect(slot.data.intro.completed).toBe(true);
    expect(slot.data.intro.firstChoice).toBeNull();
    expect(slot.data.free.souvenirs).toContain("纽约旧行程纪念");
    expect(slot.data.free.stamps).toEqual([]);
    expect(slot.data.rel.leads.davis.affinity).toBe(0);
    expect(slot.data.rel.leads.davis.positiveFlags).toEqual([]);
    expect(slot.data.unlock.completedMain).toEqual([]);
    // 幂等：再次启动不重复导入
    expect(upgradeSaves(s, 2000).migrated).toBe(0);
    expect(listSlots(s)).toHaveLength(1);
  });

  it("已有统一存档时旧纽约只归档不合并", () => {
    const s = new Mem();
    writeSlot(s, "slot-1", initialGameData("已有"), 500);
    s.setItem(NY_DAY1_KEY, nyDay1);
    const r = upgradeSaves(s, 1000);
    expect(r.migrated).toBe(0);
    expect(s.getItem(LEGACY_ARCHIVE_KEY)).toBeTruthy();
    expect(listSlots(s)).toHaveLength(1);
    expect(listSlots(s)[0].playerName).toBe("已有");
  });

  it("损坏的旧纽约存档只归档原文，不部分导入", () => {
    const s = new Mem();
    s.setItem(NY_DAY1_KEY, "{broken");
    const r = upgradeSaves(s, 1000);
    expect(r.migrated).toBe(0);
    expect(listSlots(s)).toHaveLength(0);
    expect(JSON.parse(s.getItem(LEGACY_ARCHIVE_KEY)!).entries[NY_DAY1_KEY]).toBe("{broken");
    expect(s.getItem(NY_DAY1_KEY)).toBe("{broken");
  });

  it("Day1 唯一初遇在时代广场，DUMBO 是探索/约会地点，开场补纽约到访章", () => {
    const d = initialGameData("旅人");
    expect(introStepContent(2, d).title).toContain("时代广场");
    const scene = buildDayScenes(1)[0];
    expect(scene.location).toContain("时代广场");
    let data = { ...d, intro: { ...d.intro, step: 2 } };
    const interact = applyIntroInteraction(data);
    expect(interact.ok, interact.message).toBe(true);
    expect(interact.data.free.venueId).toBe("times_square");
    const picked = applyIntroChoice(interact.data, 2); // distant 也能完成开场
    expect(picked.ok).toBe(true);
    data = finishIntro(picked.data);
    expect(data.free.stamps).toContain("纽约 · 到访");
    expect(data.unlock.stamps).toContain("纽约 · 到访");
  });

  it("Day2 工作室 / Day3 试映室启程带 new-design 进场前缀，原文保留", () => {
    const day2 = buildDayScenes(2)[0];
    expect(day2.location).toContain("布鲁克林独立纪录片工作室");
    expect(day2.text).toContain("素材墙");
    const day3 = buildDayScenes(3)[0];
    expect(day3.location).toContain("曼哈顿试映室");
    expect(day3.text).toContain("温哥华");
    expect(day3.numeric).toBe(false);
  });

  it("每城抵达都有跨城过渡文案，汇合交代含玩家动机与 Davis 原因", () => {
    for (const city of CITIES) {
      if (city.id === "new_york") continue;
      expect(CITY_TRANSITIONS[city.id], city.id).toBeTruthy();
    }
    const day20 = buildDayScenes(20);
    expect(day20[0].text).toContain("汇合邀请");
    expect(day20[0].location).toContain("转运站");
    const davisR = day20.find((x) => x.leadId === "davis")!;
    expect(davisR.text).toContain("影像交流");
    // 行程抵达文案查过渡表
    let data = initialGameData("旅人");
    data = { ...data, intro: { step: 5, completed: true, metLeadId: "davis", firstChoice: null, firstStamp: null },
      unlock: { ...data.unlock, currentDay: 4, completedMain: ["nine_day1_davis_m", "nine_day2_davis_c", "nine_day3_davis_departure"] },
      free: { ...data.free, day: 4 } };
    const moved = travelToNextStory(data);
    expect(moved.ok).toBe(true);
    expect(moved.message).toBe(CITY_TRANSITIONS.vancouver);
    expect(moved.data.free.stamps).toContain("温哥华 · 到访");
  });

  it("DayRouteCatalog 与运行时口径一致：新加坡 id、路线段动态城市", () => {
    expect(getDayRoute(20).cityId).toBe("singapore_city");
    expect(resolveDayRoute(24, { cityId: "tokyo", cityName: "东京" }).cityId).toBe("tokyo");
    expect(resolveDayRoute(24, null).cityId).toBe("singapore_city");
    expect(resolveDayRoute(32, { cityId: "tokyo", cityName: "东京" }).cityId).toBe("singapore_city");
    for (let day = 1; day <= 32; day++) {
      expect(CITIES.some((c) => c.id === getDayRoute(day).cityId), `day ${day}`).toBe(true);
    }
  });
});
