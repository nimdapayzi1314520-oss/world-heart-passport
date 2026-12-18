import { NullEngine, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { clampWalkable } from "../src/game/NavigationSystem";
import { walkingRoute } from "../src/game/DayOneWalk";
import { clampNycCandidateCameraTarget, inspectNycCandidateSceneRuntime, maxNycCandidateCameraRadius, nycCandidateReviewCameraAlpha } from "../src/game/nyc/NycCandidateSceneRuntime";

const makeSceneNodes = (scene: Scene, id: "day2" | "day3") => {
  const add = (name: string, position: [number, number, number], extras: Record<string, unknown>) => {
    const node = new TransformNode(name, scene);
    node.position.set(...position);
    node.metadata = { gltf: { extras } };
    return node;
  };
  add("WALKABLE", [0, 0, 0], { minX: -5.7, maxX: 5.7, minZ: -4.7, maxZ: 4.7 });
  add("PLAYER_SPAWN", [0, 0, -4.1], { id: "spawn" });
  add("CAMERA_SAFE_RANGE", [0, 0, 0], { minX: -5.2, maxX: 5.2, minZ: -4.2, maxZ: 4.2, minY: .4, maxY: 3.1, farPlaneMin: 30 });
  add("COLLIDER_sample", [0, 0, 1], { minX: -.7, maxX: .7, minZ: .6, maxZ: 1.4 });
  const anchors = id === "day2"
    ? [["ANCHOR_studio_editing_desk", -2.7, 1.9], ["ANCHOR_studio_schedule", 1.7, 3.6], ["ANCHOR_studio_release_folder", 3.35, -.5], ["ANCHOR_davis_workstation", -2, 2.25]]
    : [["ANCHOR_screening_projection", 0, 3.35], ["ANCHOR_screening_notes", 0, .15], ["ANCHOR_screening_consent_file", 3.95, -2.2]];
  anchors.forEach(([name, x, z]) => add(String(name), [Number(x), 0, Number(z)], { id: String(name), title: String(name), radiusMeters: 1.2 }));
  return scene.transformNodes;
};

describe("NYC Day2/Day3 candidate runtime adapter", () => {
  it("parses candidate spawn, walk bounds, blockers, camera range and required anchors", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const result = inspectNycCandidateSceneRuntime("day2", makeSceneNodes(scene, "day2"));
    expect(result.errors).toEqual([]);
    result.runtime?.spawn.asArray().forEach((value, index) => expect(value).toBeCloseTo([0, 0, -4.1][index], 5));
    expect(result.runtime?.collisionCount).toBe(1);
    expect(result.runtime?.anchors).toHaveLength(4);
    expect(result.runtime?.cameraSafeRange.farPlaneMin).toBe(30);
    engine.dispose();
  });

  it("uses the game's swept navigation for collision and reaches Day2/Day3 interaction stand-off points", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const day2 = inspectNycCandidateSceneRuntime("day2", makeSceneNodes(scene, "day2")).runtime!;
    const crossing = clampWalkable(day2.navigation, new Vector3(0, 0, -1), new Vector3(0, 0, 2));
    expect(crossing.z).toBeLessThan(.6);
    for (const anchor of day2.anchors) {
      expect(walkingRoute(day2.navigation, { x: day2.spawn.x, z: day2.spawn.z }, { x: anchor.position.x, z: anchor.position.z }, anchor.interactionRadius).length).toBeGreaterThan(0);
    }
    const day3 = inspectNycCandidateSceneRuntime("day3", makeSceneNodes(scene, "day3")).runtime!;
    for (const anchor of day3.anchors) {
      expect(walkingRoute(day3.navigation, { x: day3.spawn.x, z: day3.spawn.z }, { x: anchor.position.x, z: anchor.position.z }, anchor.interactionRadius).length).toBeGreaterThan(0);
    }
    engine.dispose();
  });

  it("rejects missing required anchors and clamps the camera follow target to authored safe range", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const nodes = makeSceneNodes(scene, "day3").filter((node) => node.name !== "ANCHOR_screening_projection");
    const result = inspectNycCandidateSceneRuntime("day3", nodes);
    expect(result.errors).toContain("缺少交互锚点 ANCHOR_screening_projection");

    const complete = inspectNycCandidateSceneRuntime("day2", makeSceneNodes(scene, "day2")).runtime!;
    const clamped = clampNycCandidateCameraTarget(new Vector3(8, -2, -8), complete.cameraSafeRange);
    expect(clamped.asArray()).toEqual([5.08, .52, -4.08]);
    const radius = maxNycCandidateCameraRadius(new Vector3(0, 1.25, 3.35), Math.PI / 2, 1.18, complete.cameraSafeRange);
    expect(radius).toBeCloseTo((4.2 - .12 - 3.35) / Math.sin(1.18), 5);
    expect(nycCandidateReviewCameraAlpha("day2")).toBeCloseTo(235 * Math.PI / 180, 8);
    expect(nycCandidateReviewCameraAlpha("day3")).toBeCloseTo(Math.PI, 8);
    engine.dispose();
  });
});
