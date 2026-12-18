import { describe, expect, it, vi } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { applyStage5ReviewSwap } from "../src/game/SceneLoader";
import { stage5ReviewRequested, validateStage5SpatialContract, type Stage5SpatialContract } from "../src/game/Stage5TimesSquareReview";
import { clampWalkable, createNavigationRuntime, isWalkable } from "../src/game/NavigationSystem";

const acceptedSpatialContract = (): Stage5SpatialContract => ({
  navigationBounds: { minX: -8.5, maxX: 8.5, minZ: -12.5, maxZ: 18.5 },
  cameraBounds: { minX: -24, maxX: 24, minY: 0, maxY: 16, minZ: -29, maxZ: 35 },
  spawn: new Vector3(0, 0, 16),
  groundY: 0,
  davisAnchor: new Vector3(-1.5, 0, -7.2),
  interactionAnchor: new Vector3(-1.5, 0, -4.8),
  interactionRadius: 2.9,
  collisionBounds: [
    { minX: -23.6, maxX: -12.8, minZ: -19.5, maxZ: 25.5 },
    { minX: 12.8, maxX: 23.6, minZ: -19.5, maxZ: 25.5 },
    { minX: -14, maxX: 14, minZ: -21.75, maxZ: -14.25 },
    { minX: 7.4, maxX: 12.2, minZ: -5.4, maxZ: 1 },
  ],
  requiredRoutePoints: [
    { id: "player_spawn", x: 0, z: 16 },
    { id: "city_coordinate", x: 7.2, z: 9 },
    { id: "davis_interaction", x: -1.5, z: -4.8 },
    { id: "davis_anchor", x: -1.5, z: -7.2 },
  ],
});

describe("Stage 5 Times Square review gate", () => {
  it("is development-only and requires an explicit query flag", () => {
    expect(stage5ReviewRequested("?stage5Review=1", true)).toBe(true);
    expect(stage5ReviewRequested("?stage5Review=1", false)).toBe(false);
    expect(stage5ReviewRequested("?demo=times_square", true)).toBe(false);
  });

  it("accepts the repaired navigation/camera helpers and rejects the Stage 4A-sized helpers", () => {
    const accepted = acceptedSpatialContract();
    expect(validateStage5SpatialContract(accepted)).toEqual([]);
    expect(validateStage5SpatialContract({ ...accepted, navigationBounds: { minX: -5.5, maxX: 5.5, minZ: -12.5, maxZ: 18.5 } })).toContain("导航面未覆盖路线点 city_coordinate");
    expect(validateStage5SpatialContract({ ...accepted, cameraBounds: { minX: -20.5, maxX: 20.5, minY: 0, maxY: 16, minZ: -12, maxZ: 18 } })).toContain("camera_bounds 未覆盖导航区域和最大镜头半径");
  });

  it("uses a third review root without ever enabling formalRoot", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const proxy = new TransformNode("proxy", scene);
    const formal = new TransformNode("formal", scene);
    const review = new TransformNode("review", scene);
    formal.setEnabled(false);
    review.setEnabled(false);
    const dispose = vi.fn();
    applyStage5ReviewSwap(proxy, formal, review, { dispose }, true);
    expect(proxy.isEnabled()).toBe(false);
    expect(formal.isEnabled()).toBe(false);
    expect(review.isEnabled()).toBe(true);
    expect(dispose).toHaveBeenCalledOnce();
    scene.dispose();
    engine.dispose();
  });

  it("clamps the player to the imported nav footprint and rejects major collision zones", () => {
    const accepted = acceptedSpatialContract();
    const navigation = createNavigationRuntime({
      mode: "NAVMESH",
      bounds: accepted.navigationBounds,
      blockedZones: accepted.collisionBounds,
      slopeLimitDegrees: 28,
    });
    const current = { x: 0, z: 10 };

    expect(clampWalkable(navigation, current, { x: 20, z: 10 })).toEqual({ x: 8.12, z: 10 });
    const collisionSlide = clampWalkable(navigation, current, { x: 8, z: 0 });
    expect(collisionSlide.x).toBeCloseTo(7.02, 2);
    expect(collisionSlide.z).toBeCloseTo(0, 3);
    expect(isWalkable(navigation, collisionSlide)).toBe(true);
    expect(isWalkable(navigation, { x: 7.2, z: 9 })).toBe(true);
  });
});
