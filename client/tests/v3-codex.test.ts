import { describe, expect, it } from "vitest";
import {
  NINE_LEADS, LEAD_IDS, LEAD_BY_ID, SINGLE_ROUTE_LINES, MISSING_LEGACY_ASSETS, REGION_CONCEPT_ART,
} from "../client/src/v3/codex/NineLeads";
import {
  CITIES, COUNTRIES, CONTINENTS, EXPLORE_DATA, TIMELINE_PAIRS, ROUTE_DAYS, DAY_COUNT,
  NEW_YORK_VENUES, NEW_YORK_NPCS, TIMES_OF_DAY, NEW_YORK_RANDOM_EVENTS, DATE_SPOTS,
  buildTimelineEvents, SOURCE_LEGEND,
} from "../client/src/v3/codex/WorldAtlas";

describe("九位男主历史设定恢复", () => {
  it("恰好九位成年男主，Davis 是其中之一", () => {
    expect(NINE_LEADS).toHaveLength(9);
    expect(LEAD_IDS).toContain("davis");
    expect(NINE_LEADS.every((l) => l.age >= 18)).toBe(true);
    expect(new Set(LEAD_IDS).size).toBe(9);
  });

  it("每位男主都有国籍、城市、职业、路线主题、正负旗标与结局阈值", () => {
    for (const l of NINE_LEADS) {
      expect(l.profileSource).toBe("restored");
      expect(l.country.length).toBeGreaterThan(0);
      expect(l.city.length).toBeGreaterThan(0);
      expect(l.occupation.length).toBeGreaterThan(0);
      expect(l.routeTheme.length).toBeGreaterThan(0);
      expect(l.keyFlags.positive).toHaveLength(3);
      expect(l.keyFlags.negative).toHaveLength(3);
      expect(l.endingThresholds).toEqual({ A: 55, T: 65, C: 50, S: 45, I: 50 });
      expect(l.themes.M && l.themes.C && l.themes.B && l.themes.D).toBeTruthy();
      expect(l.routeLines).toHaveLength(8);
    }
  });

  it("视觉设定明确标记为缺失，新设计不冒充原有设定", () => {
    for (const l of NINE_LEADS) {
      expect(l.visual.status).toBe("missing");
      expect(l.visual.newDesign.source).toBe("new-design");
      expect(l.visual.note).toContain("不是原有设定");
    }
    expect(MISSING_LEGACY_ASSETS.length).toBeGreaterThan(0);
    expect(REGION_CONCEPT_ART.every((a) => a.source === "restored")).toBe(true);
  });

  it("九位男主城市互不相同且覆盖九个国家", () => {
    expect(new Set(NINE_LEADS.map((l) => l.cityId)).size).toBe(9);
    expect(new Set(NINE_LEADS.map((l) => l.country)).size).toBe(9);
  });

  it("独行路线完整保留 8 段", () => {
    expect(SINGLE_ROUTE_LINES).toHaveLength(8);
    expect(LEAD_BY_ID.get("davis")?.name).toContain("戴维斯");
  });
});

describe("全球旅行设定恢复", () => {
  it("10 城 / 10 国 / 6 洲，且不恢复中国上海林峤路线", () => {
    expect(CITIES).toHaveLength(10);
    expect(COUNTRIES).toHaveLength(10);
    expect(CONTINENTS).toHaveLength(6);
    const allNames = [...CITIES.map((c) => c.nameZh), ...COUNTRIES.map((c) => c.nameZh)].join("|");
    expect(allNames).not.toContain("上海");
    expect(allNames).not.toContain("中国");
    expect(allNames).not.toContain("林峤");
  });

  it("10 城探索数据，每城 3 个地点且各有 3 个选项", () => {
    expect(Object.keys(EXPLORE_DATA)).toHaveLength(10);
    for (const d of Object.values(EXPLORE_DATA)) {
      expect(d.source).toBe("restored");
      expect(d.places).toHaveLength(3);
      for (const p of d.places) {
        expect(p.source).toBe("restored");
        expect(p.name.length).toBeGreaterThan(0);
        expect(p.keepsake.length).toBeGreaterThan(0);
        expect(p.choices.map((c) => c.id)).toEqual(["observe", "talk", "rest"]);
      }
    }
  });

  it("32 天时间线涵盖 Day1-22 全部主线事件（27 场数值 + T/R 两场零数值）", () => {
    const total = Object.values(TIMELINE_PAIRS).flat().length;
    expect(total).toBe(29);
    expect(TIMELINE_PAIRS[1]).toEqual([["davis", "M"]]);
    expect(TIMELINE_PAIRS[20]).toHaveLength(3);
    expect(TIMELINE_PAIRS[3]).toEqual([["davis", "T"]]);
    expect(TIMELINE_PAIRS[7]).toEqual([["luca", "C"], ["davis", "B"]]);
    expect(TIMELINE_PAIRS[14]).toEqual([["conor", "M"]]);
    expect(TIMELINE_PAIRS[16]).toEqual([["alonso", "M"]]);
    const themes: Record<string, { M: string; C: string; B: string; D: string }> = {};
    const cities: Record<string, string> = {};
    for (const l of NINE_LEADS) { themes[l.id] = l.themes; cities[l.id] = `${l.country} · ${l.city}`; }
    const events = buildTimelineEvents(themes, cities);
    expect(events).toHaveLength(total);
    expect(events.every((e) => e.text.length > 0)).toBe(true);
    expect(events.filter((e) => !e.numeric).map((e) => e.id)).toEqual(["nine_day3_davis_departure", "nine_day20_davis_reunion"]);
    expect(events.filter((e) => e.numeric)).toHaveLength(27);
    expect(events.find((e) => e.day === 2)?.text).toContain("真实素材");
    expect(events.find((e) => e.day === 20 && e.leadId === "noah")?.location).toBe("新加坡 · 汇合节点");
    expect(events.find((e) => e.day === 7 && e.leadId === "davis")?.remote).toBe(true);
  });

  it("锁线后 8 个路线日与 32 天章节数", () => {
    expect(ROUTE_DAYS).toHaveLength(8);
    expect(DAY_COUNT).toBe(32);
    expect(ROUTE_DAYS.map((r) => r.day)).toEqual([24, 25, 26, 27, 28, 29, 30, 31]);
    expect(ROUTE_DAYS[0].title).toBe("锁线后的第一天");
  });

  it("半开放世界扩展明确标记为新设计", () => {
    expect(NEW_YORK_VENUES.every((v) => v.source === "new-design")).toBe(true);
    expect(NEW_YORK_NPCS.every((n) => n.source === "new-design")).toBe(true);
    expect(TIMES_OF_DAY).toHaveLength(4);
    expect(NEW_YORK_RANDOM_EVENTS.length).toBeGreaterThan(0);
    expect(Object.keys(DATE_SPOTS)).toHaveLength(9);
    expect(SOURCE_LEGEND["new-design"]).toContain("不是历史原有设定");
  });
});
