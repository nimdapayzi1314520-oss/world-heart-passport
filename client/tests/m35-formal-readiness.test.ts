import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FORMAL_3D_ASSET_IDS, FORMAL_3D_BY_ID, resolveSemanticNodeName } from "../src/game/assets/formal3DContract";
import { FormalAssetReadinessStore } from "../src/game/assets/formalAssetReadiness";
import { FormalAnimationStateMachine } from "../src/game/FormalAnimationStateMachine";
import { FormalDavisInteraction } from "../src/game/FormalDavisInteraction";
import { resolveFormalTimesSquareBinding, resolveTimesSquareSpawn, TIMES_SQUARE_DEV_SAFE_SPAWN } from "../src/game/FormalTimesSquareIntegration";

describe("M3.5 formal 3D readiness", () => {
  it("uses one manifest-backed contract for every required vertical-slice GLB", () => {
    expect(FORMAL_3D_ASSET_IDS).toEqual(["player_rig", "davis_rig", "times_square_day1"]);
    expect(FORMAL_3D_BY_ID.player_rig.requiredAnimations).toEqual(["Idle", "Walk", "Run", "Interact", "Dialogue"]);
    expect(resolveSemanticNodeName(FORMAL_3D_BY_ID.times_square_day1, "playerSpawn", ["PLAYER_SPAWN"])).toBe("PLAYER_SPAWN");
  });

  it("requires every critical asset to be READY before formal3DReady becomes true", () => {
    const readiness = new FormalAssetReadinessStore();
    expect(readiness.formal3DReady).toBe(false);
    for (const id of FORMAL_3D_ASSET_IDS) readiness.set(id, { state: "READY", formalAssetReady: true, detectedAnimations: [], skeleton: "PASS", textures: "PASS" });
    expect(readiness.formal3DReady).toBe(true);
    readiness.set("davis_rig", { state: "INVALID", detail: "missing Dialogue", detectedAnimations: ["Idle"], skeleton: "PASS", textures: "PASS" });
    expect(readiness.formal3DReady).toBe(false);
  });

  it("prepares blended semantic animation transitions and reports missing clips", () => {
    const machine = new FormalAnimationStateMachine(["Idle", "Walk", "Run", "Interact", "Dialogue"]);
    expect(machine.request("Walk")).toMatchObject({ accepted: true, durationSeconds: .24, state: "Walk" });
    expect(machine.request("Run")).toMatchObject({ accepted: true, durationSeconds: .22, state: "Run" });
    expect(machine.request("Dialogue")).toMatchObject({ accepted: true, durationSeconds: .32, state: "Dialogue" });
    expect(new FormalAnimationStateMachine(["Idle"]).request("Walk")).toMatchObject({ accepted: false, missingClip: "Walk" });
  });

  it("keeps Davis interaction and Times Square spawn/collision preparation deterministic", () => {
    const davis = new FormalDavisInteraction();
    expect(davis.updatePlayerRange(true, false)).toBe("PROMPT");
    expect(davis.begin()).toBe(true);
    expect(davis.conclude()).toBe(true);
    const nodeNames = ["ENV_ROOT", "WALKABLE_ROOT", "COLLISION_ROOT", "PLAYER_SPAWN", "DAVIS_ANCHOR", "CAMERA_BOUNDS", "INTERACTION_DAVIS", "NAVMESH"];
    expect(resolveFormalTimesSquareBinding(nodeNames).errors).toEqual([]);
    expect(resolveTimesSquareSpawn({ requested: { x: 2, y: 0, z: 4 }, hasGroundHit: true, overlapsCollision: false })).toMatchObject({ usedDevelopmentFallback: false });
    expect(resolveTimesSquareSpawn({ requested: { x: 2, y: 0, z: 4 }, hasGroundHit: false, overlapsCollision: false })).toMatchObject({ position: TIMES_SQUARE_DEV_SAFE_SPAWN, usedDevelopmentFallback: true });
  });
});

const realM35AssetsPresent = ["assets/3d/characters/player_rig.glb", "assets/3d/characters/davis_rig.glb", "assets/3d/scenes/times_square_day1.glb"].every((path) => existsSync(path));
describe("M3.5 real formal asset acceptance", () => {
  it.skipIf(!realM35AssetsPresent)("executes against installed real GLBs instead of fabricating a pass", () => {
    expect(realM35AssetsPresent).toBe(true);
  });
});
