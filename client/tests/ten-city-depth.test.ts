/**
 * 第 4 批十城深度自审：逐城检查表（探索/约会/节日/寻宝/场所/NPC/随机事件/
 * 3D 入口/存档）用断言覆盖；约会同日 token 统一；人物代理区分与诚实标记。
 */
import { describe, expect, it } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { CITIES, DATE_SPOTS, exploreDataForCity } from "../client/src/v3/codex/WorldAtlas";
import {
  ALL_NPCS, ALL_RANDOM_EVENTS, ALL_VENUES, eventsForCity, hiddenVenueForCity,
  npcsForCity, venueById, venuesForCity,
} from "../client/src/v3/codex/CityDepth";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";
import {
  enterVenue, initialFreeRoamState, talkToNpc, triggerRandomEvent, type FreeRoamState,
} from "../client/src/v3/systems/FreeRoam";
import { FESTIVALS, runSideActivity } from "../client/src/v3/systems/SideActivities";
import { CONVERGENCE_DATE_SPOT, beginDate, chooseDate, dateSpotFor } from "../client/src/v3/systems/Dates";
import { adjustRelation, initialRelationshipState } from "../client/src/v3/systems/Relationship";
import { createNineRouteVenue, nineRouteVenueDefinition } from "../client/src/v4/NineRouteVenue";
import { LEAD_FIGURE_PARAMS, createLeadFigure, createPersonFigure } from "../client/src/v4/LeadFigure";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { createNavigationRuntime, isWalkable } from "../client/src/game/NavigationSystem";
import { walkingRoute } from "../client/src/game/DayOneWalk";
import { PlayerController } from "../client/src/game/PlayerController";
import { defaultAvatar } from "../client/src/game/AvatarDescriptor";

/** 玩家身在该城的日子（32 天排期；路线段回城/新加坡不在此列）。 */
const CITY_DAYS: Record<string, readonly number[]> = {
  new_york: [1, 2, 3], vancouver: [4, 5], rio: [6, 7], tokyo: [8, 9], seoul: [10, 11],
  geneva: [12, 13], dublin: [14, 15], barcelona: [16, 17], copenhagen: [18, 19],
  singapore_city: [20, 21, 22, 23, 32],
};
const met = (...ids: string[]) => ({
  ...initialUnlockState(),
  completedMain: ids.map((id) => `nine_day1_${id}_m`),
});
const inCity = (cityId: string, extra: Partial<FreeRoamState> = {}): FreeRoamState => ({
  ...initialFreeRoamState(), cityId, timeOfDay: "afternoon", ...extra,
});

describe("十城深度对齐检查表", () => {
  it.each(CITIES.map((c) => c.id))("%s：探索3/场所≥6/NPC≥3/事件≥3/节日/寻宝齐全", (cityId) => {
    const explore = exploreDataForCity(cityId);
    expect(explore?.places).toHaveLength(3);
    expect(new Set(explore!.places.map((p) => p.keepsake)).size).toBe(3); // 寻宝纪念品不重名
    const venues = venuesForCity(cityId);
    expect(venues.length).toBeGreaterThanOrEqual(6);
    expect(venues.some((v) => v.type === "hotel")).toBe(true);
    expect(venues.some((v) => v.type === "hidden")).toBe(true);
    expect(venues.every((v) => v.cityId === cityId && v.source === "new-design")).toBe(true);
    const npcs = npcsForCity(cityId);
    expect(npcs.length).toBeGreaterThanOrEqual(3);
    for (const npc of npcs) {
      expect(venueById(npc.venueId)?.cityId, npc.id).toBe(cityId);
      expect(npc.source).toBe("new-design");
    }
    const events = eventsForCity(cityId);
    expect(events.length).toBeGreaterThanOrEqual(3);
    expect(events.every((e) => e.cityId === cityId && e.source === "new-design")).toBe(true);
    // 节日至少一场且落在身在该城的日子
    const fests = Object.entries(FESTIVALS).filter(([, f]) => f.cityId === cityId);
    expect(fests.length).toBeGreaterThanOrEqual(1);
    for (const [day] of fests) expect(CITY_DAYS[cityId]).toContain(Number(day));
  });

  it("九位男主各有 2 个约会地点与本城偶遇 NPC；新加坡无专属男主", () => {
    for (const lead of NINE_LEADS) {
      expect(DATE_SPOTS[lead.id]).toHaveLength(2);
      expect(dateSpotFor(lead.id)).toBeTruthy();
      const encounter = npcsForCity(lead.cityId).find((n) => n.leadId === lead.id);
      expect(encounter, lead.id).toBeTruthy();
    }
    expect(npcsForCity("singapore_city").every((n) => !n.leadId)).toBe(true);
  });

  it("场所/NPC/事件 id 全局唯一", () => {
    for (const list of [ALL_VENUES, ALL_NPCS, ALL_RANDOM_EVENTS]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
  });

  it("场所城市校验：异国场所进不去，本城场所可进，隐藏场所发现后可进", () => {
    expect(enterVenue(inCity("tokyo"), "dumbo_bookstore").ok).toBe(false);
    expect(enterVenue(inCity("tokyo"), "mask_shop").ok).toBe(true);
    const hidden = hiddenVenueForCity("tokyo")!;
    expect(enterVenue(inCity("tokyo", { timeOfDay: "evening" }), hidden.id).ok).toBe(false);
    expect(enterVenue(inCity("tokyo", { timeOfDay: "evening", hiddenPlaces: [hidden.id] }), hidden.id).ok).toBe(true);
  });

  it("男主偶遇 NPC：初遇前不发奖励，初遇后只发一次并发现隐藏场所", () => {
    const atShop = enterVenue(inCity("tokyo"), "mask_shop").state;
    const before = talkToNpc(atShop, "minato_encounter", initialUnlockState());
    expect(before.ok).toBe(true);
    expect(before.state.affinity.minato).toBeUndefined();
    expect(before.state.hiddenPlaces).toHaveLength(0);
    const after = talkToNpc(before.state, "minato_encounter", met("minato"));
    expect(after.state.affinity.minato).toBe(2);
    expect(after.state.activeLeadId).toBe("minato");
    expect(after.state.hiddenPlaces).toContain(hiddenVenueForCity("tokyo")!.id);
    const again = talkToNpc(after.state, "minato_encounter", met("minato"));
    expect(again.state.affinity.minato).toBe(2); // 重复对话不刷
    expect(talkToNpc({ ...atShop, cityId: "seoul" }, "minato_encounter", met("minato")).ok).toBe(false);
  });

  it("随机事件按城取池、真实结算、不重复发放", () => {
    for (const city of CITIES) {
      let cur = inCity(city.id);
      const seen: string[] = [];
      for (let i = 0; i < 10; i++) {
        const r = triggerRandomEvent(cur);
        cur = r.state;
        if (r.ok) seen.push(cur.seenEvents[cur.seenEvents.length - 1]);
      }
      expect(seen.length, city.id).toBeGreaterThan(0);
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen.every((id) => eventsForCity(city.id).some((e) => e.id === id))).toBe(true);
    }
  });

  it("新节日五城可参加、异国拒绝", () => {
    for (const [day, cityId] of [[5, "vancouver"], [9, "tokyo"], [13, "geneva"], [15, "dublin"], [19, "copenhagen"]] as const) {
      const ok = runSideActivity("festival", inCity(cityId, { day }), met(), {}, initialRelationshipState());
      expect(ok.ok, `${cityId} day${day}`).toBe(true);
      expect(ok.unlock.completedSides).toContain(`festival_day${day}`);
      const abroad = runSideActivity("festival", inCity("new_york", { day }), met(), {}, initialRelationshipState());
      expect(abroad.ok).toBe(false);
    }
  });

  it("新加坡汇合段特殊相遇池：Day20 前不可、汇合后可偶遇已初遇者", () => {
    const ach = ["explore_singapore_0", "explore_singapore_1", "explore_singapore_2"];
    const early = inCity("singapore_city", { day: 19, achievements: ach });
    expect(runSideActivity("special_encounter", early, met("davis"), {}, initialRelationshipState()).ok).toBe(false);
    const converged = inCity("singapore_city", { day: 21, achievements: ach });
    const r = runSideActivity("special_encounter", converged, met("davis", "noah"), {}, initialRelationshipState());
    expect(r.ok).toBe(true);
  });
});

describe("约会同日 token 统一（正式约会与副本不能同日各刷一次）", () => {
  const world = () => {
    const free = inCity("new_york", { day: 2 });
    const unlock = { ...met("davis"), currentDay: 2 };
    const rel = adjustRelation(initialRelationshipState(), "davis", { trust: 10 });
    return { free, unlock, rel };
  };
  const formalDate = (w: ReturnType<typeof world>) => {
    const begun = beginDate(w, "davis", dateSpotFor("davis")!);
    expect(begun.ok).toBe(true);
    const invited = chooseDate(w, begun.session!, "invite");
    return chooseDate({ free: invited.free, unlock: invited.unlock, rel: invited.rel }, invited.session!, "share");
  };

  it("正式约会后同日副本被拒绝", () => {
    const done = formalDate(world());
    expect(done.ok).toBe(true);
    const dungeon = runSideActivity("date_dungeon", done.free, done.unlock, { leadId: "davis" }, done.rel);
    expect(dungeon.ok).toBe(false);
    expect(dungeon.message).toContain("今天已经和他约过会了");
  });

  it("副本后同日正式约会被拒绝；旧副本 token 旧存档同样认账", () => {
    const w = world();
    const dungeon = runSideActivity("date_dungeon", w.free, w.unlock, { leadId: "davis" }, w.rel);
    expect(dungeon.ok).toBe(true);
    expect(beginDate({ free: dungeon.freeRoam, unlock: dungeon.unlock, rel: dungeon.rel }, "davis", dateSpotFor("davis")!).ok).toBe(false);
    const legacy = { ...w, unlock: { ...w.unlock, completedSides: ["date_dungeon_day2_davis"] } };
    expect(beginDate(legacy, "davis", dateSpotFor("davis")!).ok).toBe(false);
  });
});

describe("汇合段约会与通用支线每日上限", () => {
  it("新加坡汇合 Day20–23 可约正式约会与副本，汇合外不可", () => {
    const free = inCity("singapore_city", { day: 21 });
    const unlock = { ...met("davis"), currentDay: 21 };
    const rel = adjustRelation(initialRelationshipState(), "davis", { trust: 10 });
    expect(beginDate({ free, unlock, rel }, "davis", CONVERGENCE_DATE_SPOT).ok).toBe(true);
    const dungeon = runSideActivity("date_dungeon", free, unlock, { leadId: "davis" }, rel);
    expect(dungeon.ok).toBe(true);
    expect(dungeon.freeRoam.souvenirs.join()).toContain("海边夜间栈道");
    const before = { ...unlock, currentDay: 19 };
    expect(beginDate({ free: { ...free, day: 19 }, unlock: before, rel }, "davis", CONVERGENCE_DATE_SPOT).ok).toBe(false);
  });

  it("健身/兼职/美食每日各一次，防精力资金互刷", () => {
    let free = inCity("tokyo", { day: 8 });
    let unlock = { ...met("minato"), currentDay: 8 };
    for (const kind of ["fitness", "part_time_job", "food_exploration"] as const) {
      const first = runSideActivity(kind, free, unlock, {}, initialRelationshipState());
      expect(first.ok, kind).toBe(true);
      const second = runSideActivity(kind, first.freeRoam, first.unlock, {}, initialRelationshipState());
      expect(second.ok, kind).toBe(false);
      free = first.freeRoam; unlock = first.unlock;
    }
    expect(free.souvenirs.join()).toContain("东京在地小食");
  });
});

describe("十城 3D 缩景与人物代理", () => {
  it.each([...NINE_LEADS.map((l) => l.id), "singapore"])("%s：出生点/地点可走可达、碰撞与动态人物代理就位、节点数受控", (id) => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const venue = createNineRouteVenue(scene, id);
    const nav = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: venue.bounds, blockedZones: [...venue.obstacles] });
    expect(venue.obstacles.length).toBeGreaterThan(3);
    expect(isWalkable(nav, venue.spawn)).toBe(true);
    for (const point of venue.points) {
      expect(point.x).toBeGreaterThanOrEqual(venue.bounds.minX);
      expect(point.x).toBeLessThanOrEqual(venue.bounds.maxX);
      expect(walkingRoute(nav, venue.spawn, point, 1.5).length, point.title).toBeGreaterThan(0);
    }
    // 人物由 3D 世界按 GameData 动态放置（新加坡九人），venue 本身不再内置男主。
    expect(scene.getTransformNodeByName(`lead-figure-${id === "singapore" ? "davis" : id}`)).toBeFalsy();
    const figureRoot = new TransformNode("figure-test-root", scene);
    const figure = createLeadFigure(scene, figureRoot, id === "singapore" ? "davis" : id, 1.6, 5.2);
    expect(figure).toBeTruthy();
    expect(figure!.metadata).toMatchObject({ assetStatus: "DEV_PROXY_LEAD", formalAssetReady: false });
    expect(typeof figure!.metadata.animate).toBe("function");
    figure!.metadata.animate(0.016, true, 1.2);
    figure!.metadata.animate(0.016, false, 0);
    const player = createPersonFigure(scene, figureRoot, { id: "player", coat: "#D95D39" }, 0, -8.4);
    expect(player.metadata).toMatchObject({ assetStatus: "DEV_PROXY_PERSON", formalAssetReady: false });
    expect(venue.root.metadata.artStatus).toBe("GREYBOX_PREVIEW");
    expect(venue.root.getChildMeshes().length).toBeLessThan(420); // 性能粗查：单城街区节点预算（3D化返工后）
    venue.dispose(); scene.dispose(); engine.dispose();
  });

  it("九人代理参数互不相同（剪影/发型/配件组合唯一），标记诚实", () => {
    const params = Object.values(LEAD_FIGURE_PARAMS);
    expect(params).toHaveLength(9);
    const combos = params.map((p) => `${p.height}/${p.shoulder}/${p.hairStyle}/${p.accessory}/${p.coat}`);
    expect(new Set(combos).size).toBe(9);
    expect(new Set(params.map((p) => p.hairStyle)).size).toBe(9);
    expect(new Set(params.map((p) => p.accessory)).size).toBe(9);
    expect(params.every((p) => p.source === "new-design" && p.assetStatus === "DEV_PROXY_LEAD")).toBe(true);
    // 体型梯度与 lore 一致：Mikkel 最高、Noah 肩最宽、Luca 最矮
    const byHeight = [...params].sort((a, b) => b.height - a.height);
    expect(byHeight[0].leadId).toBe("mikkel");
    expect(byHeight[byHeight.length - 1].leadId).toBe("luca");
    expect([...params].sort((a, b) => b.shoulder - a.shoulder)[0].leadId).toBe("noah");
  });

  it("男女旅行者开发代理剪影可分（身高/肩宽），正式路径不缩放", async () => {
    const failed = async () => ({ status: "failed" as const, readiness: "MISSING", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER" as const, formalAssetReady: false, animationGroups: [], error: "missing", dispose: () => undefined });
    const measure = async (gender: "male" | "female") => {
      const engine = new NullEngine();
      const scene = new Scene(engine);
      const player = new PlayerController(scene, defaultAvatar(gender), failed as never);
      await player.whenFormalSettled();
      const proxy = scene.getTransformNodeByName("traveler_proxy_root")!;
      const arm = scene.getMeshByName("traveler_arm_right")!;
      const result = { scaleY: proxy.scaling.y, armX: arm.position.x };
      player.dispose(); scene.dispose(); engine.dispose();
      return result;
    };
    const male = await measure("male");
    const female = await measure("female");
    expect(female.scaleY).toBeLessThan(male.scaleY);
    expect(female.armX).toBeLessThan(male.armX);
  });

  it("十城 3D 定义齐全且新加坡可用", () => {
    for (const lead of NINE_LEADS) expect(nineRouteVenueDefinition(lead.id)?.cityId).toBe(lead.cityId);
    expect(nineRouteVenueDefinition("singapore")?.cityId).toBe("singapore_city");
  });
});
