import { describe, expect, it } from "vitest";
import { initialGameData, type GameData } from "../client/src/v4/SaveSystem";
import { WORLD_LAYOUT } from "../client/src/v4/World3DTypes";
import { buildWorldSceneModel, worldObjective } from "../client/src/v4/WorldInteractions";

/** 构造已完成开场的 GameData，只改本测试关心的字段（不走完整剧情流程）。 */
function start(
  day: number,
  cityId: string,
  opts: { completedMain?: string[]; lockedLeadId?: string | null; stamps?: number } = {},
): GameData {
  const data = initialGameData("旅人");
  return {
    ...data,
    intro: { step: 5, completed: true, metLeadId: "davis", firstChoice: null, firstStamp: null },
    unlock: {
      ...data.unlock,
      currentDay: day,
      completedMain: opts.completedMain ?? [],
      stamps: Array.from({ length: opts.stamps ?? 0 }, (_, i) => `stamp_${i}`),
    },
    free: { ...data.free, day, cityId },
    rel: { ...data.rel, lockedLeadId: opts.lockedLeadId ?? null },
  };
}

const kinds = (data: GameData) => buildWorldSceneModel(data).points.map((p) => p.kind);
const byKind = (data: GameData, kind: string) =>
  buildWorldSceneModel(data).points.filter((p) => p.kind === kind);

describe("WorldInteractions 3D 互动点模型", () => {
  it("开场 step2：唯一重要 intro 点 + Davis 人物，payload 带 step", () => {
    const data = initialGameData("旅人");
    const step2 = { ...data, intro: { ...data.intro, step: 2 } };
    const model = buildWorldSceneModel(step2);
    expect(model.venueKey).toBe("davis");
    expect(model.points).toHaveLength(1);
    expect(model.points[0]).toMatchObject({
      kind: "intro", label: "走近戴维斯打招呼", important: true, marker: "!",
    });
    expect(model.points[0].payload).toMatchObject({ step: 2, leadId: "davis" });
    expect(model.people).toEqual([
      expect.objectContaining({ leadId: "davis", name: "戴维斯", marker: "!", important: true }),
    ]);
    expect(model.objective).toContain("走近戴维斯打招呼");
    // step0 还没见到 Davis：只有酒店槽 intro 点、无人物。
    const step0 = buildWorldSceneModel(data);
    expect(step0.points[0]).toMatchObject({ kind: "intro", label: "抵达纽约" });
    expect(step0.points[0].x).toBe(WORLD_LAYOUT.hotel.x);
    expect(step0.people).toEqual([]);
  });

  it("Day1 完成后（Day2 纽约）：story 点含说话人与地点，Davis 站 story 旁带 !", () => {
    const data = start(2, "new_york", { completedMain: ["nine_day1_davis_m"] });
    const model = buildWorldSceneModel(data);
    const story = byKind(data, "story");
    expect(story).toHaveLength(1);
    expect(story[0].label).toContain("戴维斯");
    expect(story[0].label).toContain("布鲁克林");
    expect(story[0]).toMatchObject({ important: true, marker: "!" });
    expect(story[0].payload).toMatchObject({ sceneId: "nine_day2_davis_c", leadId: "davis" });
    expect(model.people.find((p) => p.leadId === "davis")).toMatchObject({
      x: 1.6, z: 5.2, marker: "!", important: true,
    });
    expect(model.objective).toContain("戴维斯");
    expect(kinds(data)).not.toContain("travel");
  });

  it("Day1 主线刚完成未推进：旅馆槽是 advance 点而非 story 点", () => {
    const data = start(1, "new_york", { completedMain: ["nine_day1_davis_m"] });
    const advance = byKind(data, "advance");
    expect(advance).toHaveLength(1);
    expect(advance[0].label).toBe("回旅馆休息 · 推进到下一天");
    expect(advance[0].payload).toMatchObject({ day: 1, nextDay: 2 });
    expect(kinds(data)).not.toContain("story");
    expect(worldObjective(data)).toContain("推进到 Day 2");
  });

  it("destination 异城：travel 重要点指向下一城，当前城市人物照常在场", () => {
    // Day4 Noah 初遇在温哥华，玩家还在纽约。
    const data = start(4, "new_york", {
      completedMain: ["nine_day1_davis_m", "nine_day2_davis_c", "nine_day3_davis_departure"],
    });
    const travel = byKind(data, "travel");
    expect(travel).toHaveLength(1);
    expect(travel[0].label).toBe("前往温哥华");
    expect(travel[0]).toMatchObject({ important: true, marker: "!" });
    expect(travel[0].payload).toMatchObject({ sceneId: "nine_day4_noah_m", cityId: "vancouver" });
    expect(kinds(data)).not.toContain("story");
    const model = buildWorldSceneModel(data);
    expect(model.people.some((p) => p.leadId === "davis")).toBe(true);
    expect(model.objective).toBe("前往温哥华，继续 Day 4 主线");
  });

  it("Day7 远程通话：phone 点接听，不要求前往纽约", () => {
    const data = start(7, "rio", { completedMain: ["nine_day6_luca_m", "nine_day7_luca_c"] });
    const phone = byKind(data, "phone");
    expect(phone).toHaveLength(1);
    expect(phone[0].label).toBe("接听戴维斯的远程通话");
    expect(phone[0].payload).toMatchObject({ sceneId: "nine_day7_davis_b", leadId: "davis" });
    expect(kinds(data)).not.toContain("travel");
    expect(kinds(data)).not.toContain("story");
    // 当前城市男主 Luca 照常在场，且不冒领主线「!」。
    const luca = buildWorldSceneModel(data).people.find((p) => p.leadId === "luca");
    expect(luca).toBeTruthy();
    expect(luca?.marker).not.toBe("!");
  });

  it("新加坡 Day20 汇合：九位男主全在场，当日说话人带 !，九个汇合约会点", () => {
    const data = start(20, "singapore_city", { stamps: 6 });
    const model = buildWorldSceneModel(data);
    expect(model.venueKey).toBe("singapore");
    const leads = model.people.filter((p) => p.leadId);
    expect(leads).toHaveLength(9);
    expect(model.people.length).toBeGreaterThanOrEqual(9);
    // Day20 首场说话人 Noah。
    expect(leads.find((p) => p.leadId === "noah")).toMatchObject({ marker: "!", important: true });
    expect(leads.filter((p) => p.marker === "!")).toHaveLength(1);
    const dates = byKind(data, "date");
    expect(dates).toHaveLength(9);
    expect(dates.every((p) => p.payload?.spot === "新加坡 · 海边夜间栈道")).toBe(true);
    expect(byKind(data, "story")[0].payload).toMatchObject({ sceneId: "nine_day20_noah_b" });
  });

  it("路线段：锁线男主在当前城市在场，约会点是他的 DATE_SPOTS", () => {
    const data = start(25, "new_york", { lockedLeadId: "davis" });
    const model = buildWorldSceneModel(data);
    expect(model.people.find((p) => p.leadId === "davis")).toMatchObject({ marker: "!", important: true });
    expect(byKind(data, "story")[0].payload).toMatchObject({ sceneId: "nine_day25_route" });
    const dates = byKind(data, "date");
    expect(dates.map((p) => p.payload?.spot)).toEqual(["DUMBO 独立书店", "高架公园旧轨道"]);
    expect(dates.every((p) => p.payload?.leadId === "davis" && !p.disabled)).toBe(true);
    // 玩家跑去东京时锁线男主仍在当前城市（与本城男主同场、站位错开）。
    const away = buildWorldSceneModel(start(25, "tokyo", { lockedLeadId: "davis" }));
    const davis = away.people.find((p) => p.leadId === "davis");
    const minato = away.people.find((p) => p.leadId === "minato");
    expect(davis).toBeTruthy();
    expect(minato).toBeTruthy();
    expect([davis!.x, davis!.z]).not.toEqual([minato!.x, minato!.z]);
  });

  it("Day2 纽约：explore/venue/npc/date/festival/treasure/activity 点齐全", () => {
    const data = start(2, "new_york", { completedMain: ["nine_day1_davis_m"] });
    const model = buildWorldSceneModel(data);
    const present = new Set(model.points.map((p) => p.kind));
    for (const kind of ["story", "explore", "venue", "npc", "date", "festival", "treasure", "activity"]) {
      expect(present.has(kind as never), kind).toBe(true);
    }
    expect(byKind(data, "explore")).toHaveLength(3);
    expect(byKind(data, "explore").map((p) => p.payload?.placeIndex)).toEqual([0, 1, 2]);
    expect(byKind(data, "treasure")).toHaveLength(3);
    expect(byKind(data, "festival")[0].label).toBe("纽约冬夜市集");
    expect(byKind(data, "activity")[0].label).toBe("城市活动");
    expect(byKind(data, "date").map((p) => p.payload?.spot)).toEqual(["DUMBO 独立书店", "高架公园旧轨道"]);
    // 未发现的隐藏场所不放；试映室 Day2 未开放标 disabled，工作室 Day2 已开放。
    const venueIds = byKind(data, "venue").map((p) => p.payload?.venueId);
    expect(venueIds).not.toContain("rooftop_hidden");
    expect(venueIds).toContain("heartline_hotel");
    const screening = model.points.find((p) => p.payload?.venueId === "screening_room");
    expect(screening?.disabled).toBe(true);
    const brooklyn = model.points.find((p) => p.payload?.venueId === "brooklyn_studio");
    expect(brooklyn?.disabled).toBeFalsy();
    // NPC 点与人物同位、带 npcId；Davis 两个偶遇入口不重叠、人物不重复。
    expect(model.people.filter((p) => p.leadId === "davis")).toHaveLength(1);
    const npcPoints = byKind(data, "npc");
    expect(npcPoints.every((p) => typeof p.payload?.npcId === "string")).toBe(true);
    const caretaker = model.people.find((p) => p.npcId === "caretaker");
    const caretakerPoint = npcPoints.find((p) => p.payload?.npcId === "caretaker");
    expect([caretakerPoint!.x, caretakerPoint!.z]).toEqual([caretaker!.x, caretaker!.z]);
    expect(caretaker?.color).toBeTruthy();
  });

  it("未初遇男主仍可见并显示名字，约会点标 disabled 说明先初遇", () => {
    const data = start(4, "vancouver");
    const model = buildWorldSceneModel(data);
    // Day4 正是 Noah 初遇主线：本人带「!」在场。
    expect(model.people.find((p) => p.leadId === "noah")).toMatchObject({ name: "诺亚", marker: "!" });
    const dates = byKind(data, "date");
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((p) => p.disabled)).toBe(true);
    expect(dates[0].detail).toContain("初遇");
  });

  it("各场景 id 唯一、坐标在 bounds 内、点位不完全重叠", () => {
    const scenarios: GameData[] = [
      { ...initialGameData(), intro: { ...initialGameData().intro, step: 3 } },
      start(2, "new_york", { completedMain: ["nine_day1_davis_m"] }),
      start(7, "rio", { completedMain: ["nine_day6_luca_m", "nine_day7_luca_c"] }),
      start(20, "singapore_city", { stamps: 6 }),
      start(22, "singapore_city", { stamps: 6 }),
      start(23, "singapore_city", { stamps: 6 }),
      start(25, "tokyo", { lockedLeadId: "davis" }),
      start(32, "singapore_city", { lockedLeadId: "davis" }),
    ];
    const b = WORLD_LAYOUT.bounds;
    for (const data of scenarios) {
      const model = buildWorldSceneModel(data);
      const ids = model.points.map((p) => p.id);
      expect(new Set(ids).size, ids.join(",")).toBe(ids.length);
      const coords = model.points.map((p) => `${p.x},${p.z}`);
      expect(new Set(coords).size, coords.join(" ")).toBe(coords.length);
      for (const item of [...model.points, ...model.people]) {
        expect(item.x).toBeGreaterThanOrEqual(b.minX);
        expect(item.x).toBeLessThanOrEqual(b.maxX);
        expect(item.z).toBeGreaterThanOrEqual(b.minZ);
        expect(item.z).toBeLessThanOrEqual(b.maxZ);
      }
      expect(model.objective.length).toBeGreaterThan(0);
      expect(model.venueKey.length).toBeGreaterThan(0);
    }
  });
});
