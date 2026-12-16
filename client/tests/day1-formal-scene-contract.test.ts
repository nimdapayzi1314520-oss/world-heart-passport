import { describe, expect, it } from "vitest";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DAY1_FORMAL_SCENE_CONTRACTS, DAY1_RELEASE_ASSET_CONTRACT } from "../src/game/assets/day1ReleaseAssetContract";
import { Day1FormalSceneReadinessStore } from "../src/game/assets/day1FormalSceneReadiness";
import { resolveFormalDay1SceneBinding, validateDay1SceneSpatialContract } from "../src/game/FormalDay1SceneIntegration";

describe("Stage 4C Day 1 formal scene contract", () => {
  it("declares four real GLB slots without treating panoramas or proxies as formal", () => {
    expect(DAY1_FORMAL_SCENE_CONTRACTS.map((scene) => scene.id)).toEqual(["butler_study", "new_york_harbor_day1", "heartline_lobby", "heartline_room"]);
    for (const scene of DAY1_FORMAL_SCENE_CONTRACTS) {
      expect(scene.path.endsWith(".glb")).toBe(true);
      expect(scene.requireTextures).toBe(true);
      expect(JSON.stringify(scene)).not.toMatch(/DEV_PROXY|panorama/i);
    }
    expect(Object.keys(DAY1_RELEASE_ASSET_CONTRACT.requiredAudio)).toHaveLength(6);
  });

  it("requires every core and interaction semantic before a lobby GLB can be formal-ready", () => {
    const complete = ["DAY1_HEARTLINE_LOBBY_ROOT", "walkable_ground", "collision_static", "player_spawn", "camera_bounds", "navmesh", "interaction_checkin", "interaction_elevator"];
    expect(resolveFormalDay1SceneBinding("heartline_lobby", complete).errors).toEqual([]);
    expect(resolveFormalDay1SceneBinding("heartline_lobby", complete.filter((name) => name !== "interaction_elevator")).errors).toEqual(["interaction:elevator"]);
  });

  it("rejects unsafe spawn, ungrounded interactions, incomplete collision and escaped camera bounds", () => {
    const valid = {
      navigationBounds: { minX: -10, maxX: 10, minZ: -7, maxZ: 9 },
      cameraBounds: { minX: -12, maxX: 12, minY: 0, maxY: 9, minZ: -9, maxZ: 11 },
      spawn: new Vector3(0, 0, 7.5),
      spawnGroundY: 0,
      anchors: { checkin: new Vector3(0, 0, .1), elevator: new Vector3(7.2, 0, -5.6) },
      anchorGrounded: { checkin: true, elevator: true },
      collisionBounds: [{ minX: -3.8, maxX: 3.8, minZ: -3.1, maxZ: -1.45 }, { minX: -8.4, maxX: -6.1, minZ: 1.1, maxZ: 3.4 }],
      minimumCollisionMeshes: 2,
    };
    expect(validateDay1SceneSpatialContract(valid)).toEqual([]);
    const errors = validateDay1SceneSpatialContract({
      ...valid,
      cameraBounds: { minX: -2, maxX: 2, minY: 0, maxY: 2, minZ: -2, maxZ: 2 },
      spawnGroundY: null,
      anchorGrounded: { checkin: false, elevator: true },
      collisionBounds: [],
    });
    expect(errors).toContain("PLAYER_SPAWN 未可靠落在 walkable_ground");
    expect(errors).toContain("camera_bounds 未覆盖 navmesh 区域");
    expect(errors).toContain("静态碰撞体不足（需要至少 2 个）");
    expect(errors).toContain("互动锚点 checkin 未可靠落在 walkable_ground");
  });

  it("keeps a per-scene readiness flag false until READY is explicitly accepted", () => {
    const store = new Day1FormalSceneReadinessStore();
    store.set("heartline_room", { state: "LOADING", formalAssetReady: true, textures: "UNKNOWN" });
    expect(store.get("heartline_room").formalAssetReady).toBe(false);
    store.set("heartline_room", { state: "READY", formalAssetReady: true, textures: "PASS" });
    expect(store.get("heartline_room")).toMatchObject({ state: "READY", formalAssetReady: true, textures: "PASS" });
    expect(store.allReady).toBe(false);
  });
});
