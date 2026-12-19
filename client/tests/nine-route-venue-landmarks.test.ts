import { describe, expect, it } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { createNineRouteVenue } from "../client/src/v4/NineRouteVenue";
import { createNavigationRuntime, isWalkable } from "../client/src/game/NavigationSystem";
import { walkingRoute } from "../client/src/game/DayOneWalk";

/** 十城地标剪影 + 天空/合并预算 + 纽约程序化室内（Day2 工作室 / Day3 试映室）。 */
const EXPECTED_LANDMARKS: Record<string, string[]> = {
  davis: ["empire-state-tower", "statue-of-liberty", "brooklyn-bridge",
    "day2-documentary-studio", "day3-screening-room"],
  noah: ["totem-pole", "canada-place-sails", "snow-mountains"],
  luca: ["christ-the-redeemer", "sugarloaf-cable-car", "copacabana-wave"],
  minato: ["tokyo-tower", "torii-gate", "sakura-trees"],
  jaewon: ["n-seoul-tower", "hanok-roofs"],
  elian: ["jet-deau", "st-pierre-cathedral", "lake-swans"],
  conor: ["harp-bridge", "spire-of-dublin", "georgian-color-doors"],
  mikkel: ["nyhavn-houses", "little-mermaid", "marble-church-dome"],
  alonso: ["sagrada-familia", "mosaic-tile-wall", "palm-trees"],
  singapore: ["marina-bay-sands", "merlion"],
};

describe("ten city landmarks, sky and merged budget", () => {
  it.each(Object.keys(EXPECTED_LANDMARKS))(
    "%s has its landmarks, gradient sky dome and merged runtime meshes",
    (id) => {
      const engine = new NullEngine();
      const scene = new Scene(engine);
      scene.clearColor = new Color4(0.11, 0.22, 0.33, 1);
      scene.fogColor = new Color3(0.4, 0.5, 0.6);
      scene.fogDensity = 0.123;
      const venue = createNineRouteVenue(scene, id);
      expect(venue.root.metadata.artStatus).toBe("GREYBOX_PREVIEW");
      expect(venue.root.metadata.landmarks).toEqual(EXPECTED_LANDMARKS[id]);
      expect(scene.getMeshByName(`nine-route-${id}/sky-dome`)).toBeTruthy();
      // 静态几何按材质合并：运行时 mesh 远低于 420 预算，图元数如实记录
      expect(venue.root.getChildMeshes().length).toBeLessThan(80);
      expect(venue.root.metadata.runtimeMeshes).toBe(venue.root.getChildMeshes().length);
      expect(venue.root.metadata.authoredMeshes).toBeGreaterThan(venue.root.metadata.runtimeMeshes);
      const nav = createNavigationRuntime({
        mode: "ENGINEERING_BOUNDS", bounds: venue.bounds, blockedZones: [...venue.obstacles],
      });
      expect(isWalkable(nav, venue.spawn)).toBe(true);
      for (const point of venue.points)
        expect(walkingRoute(nav, venue.spawn, point, 1.5).length, point.title).toBeGreaterThan(0);
      venue.dispose();
      // dispose 恢复场景原天空/雾
      expect(scene.clearColor.r).toBeCloseTo(0.11);
      expect(scene.clearColor.g).toBeCloseTo(0.22);
      expect(scene.fogColor.r).toBeCloseTo(0.4);
      expect(scene.fogDensity).toBeCloseTo(0.123);
      scene.dispose();
      engine.dispose();
    },
  );

  it("davis interiors are enterable through their doors and walls block", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const venue = createNineRouteVenue(scene, "davis");
    expect(venue.root.metadata.proceduralInterior).toEqual(
      ["day2-documentary-studio", "day3-screening-room"]);
    expect(venue.root.metadata.interiorDoors).toEqual([
      { id: "day2-documentary-studio", x: -3.3, z: 1.4 },
      { id: "day3-screening-room", x: 3.3, z: 1.4 },
    ]);
    const nav = createNavigationRuntime({
      mode: "ENGINEERING_BOUNDS", bounds: venue.bounds, blockedZones: [...venue.obstacles],
    });
    // 门洞可走、室内可达（工作室沙发前 / 试映室红毯上）
    for (const door of venue.root.metadata.interiorDoors)
      expect(isWalkable(nav, door), door.id).toBe(true);
    expect(walkingRoute(nav, venue.spawn, { x: -5.6, z: 1.4 }, 0.9).length).toBeGreaterThan(0);
    expect(walkingRoute(nav, venue.spawn, { x: 5.0, z: 1.4 }, 0.9).length).toBeGreaterThan(0);
    // 试映室南走道可走到银幕前
    expect(walkingRoute(nav, venue.spawn, { x: 8.2, z: 0.3 }, 0.9).length).toBeGreaterThan(0);
    // 墙体与家具阻挡：工作室北墙、剪辑台、试映座椅排
    expect(isWalkable(nav, { x: -6.3, z: 3.11 })).toBe(false);
    expect(isWalkable(nav, { x: -7.7, z: 1.4 })).toBe(false);
    expect(isWalkable(nav, { x: 6.5, z: 1.9 })).toBe(false);
    venue.dispose();
    scene.dispose();
    engine.dispose();
  });
});
