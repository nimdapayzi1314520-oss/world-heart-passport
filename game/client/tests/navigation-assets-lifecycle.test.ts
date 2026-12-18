/** M3.4：工程导航、正式替换槽与SceneLoader释放路径必须可单独验证。 */
import { describe, expect, it, vi } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import { findFormalAssetSlot, FORMAL_ASSET_SLOTS } from "../src/game/AssetReplacementResolver";
import { clampWalkable, createNavigationRuntime } from "../src/game/NavigationSystem";
import { applyDay1SceneRuntime, applyFormalSceneSwap, applyTimesSquareRuntime, SceneLoader } from "../src/game/SceneLoader";
import { PlayerController } from "../src/game/PlayerController";
import { defaultAvatar } from "../src/game/AvatarDescriptor";

describe("M3.4 navigation, assets and lifecycle", () => {
  it("clamps to scene bounds and rejects blocked navigation zones", () => {
    const runtime = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: { minX: -4, maxX: 4, minZ: -4, maxZ: 4 }, blockedZones: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }] });
    const diagonal = clampWalkable(runtime, { x: -2, z: -2 }, { x: 20, z: 20 });
    expect(diagonal.x).toBeCloseTo(-1.38, 3);
    expect(diagonal.z).toBeCloseTo(3.62, 3);
    const collision = clampWalkable(runtime, { x: -2, z: 0 }, { x: 0, z: 0 });
    expect(collision.x).toBeCloseTo(-1.38, 3);
    expect(collision.z).toBe(0);
  });

  it("registers every required formal replacement path without claiming the fallback is formal", () => {
    expect(FORMAL_ASSET_SLOTS).toHaveLength(11);
    expect(findFormalAssetSlot("player_rig")).toMatchObject({ formalPath: "/assets/3d/characters/player_rig.glb", fallbackStatus: "DEV_PROXY" });
    expect(findFormalAssetSlot("davis_rig")).toMatchObject({ formalPath: "/assets/3d/characters/davis_rig.glb", fallbackStatus: "DEV_PROXY" });
    expect(findFormalAssetSlot("heartline_room")).toMatchObject({ minimumMeshCount: 6, requireTextures: true, fallbackStatus: "DEV_PROXY" });
  });

  it("releases DEV_PROXY materials when a loaded scene is unloaded", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const loader = new SceneLoader();
    const layout = loader.load(scene, "study");
    expect(layout.proxyRoot.isEnabled()).toBe(true);
    expect(layout.formalRoot.isEnabled()).toBe(false);
    expect(layout.proxyRoot.parent).toBe(layout.root);
    expect(layout.formalRoot.parent).toBe(layout.root);
    expect(scene.materials.length).toBeGreaterThan(0);
    loader.unload(layout);
    expect(scene.materials.length).toBe(0);
    scene.dispose();
    engine.dispose();
  });

  it("atomically swaps roots only after a verified formal import", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const proxyRoot = new TransformNode("proxy", scene);
    const formalRoot = new TransformNode("formal", scene);
    formalRoot.setEnabled(false);
    const dispose = vi.fn();
    applyFormalSceneSwap(proxyRoot, formalRoot, { dispose }, { slotId: "test", status: "failed", formalAssetReady: false, loadedMeshCount: 0 });
    expect(proxyRoot.isEnabled()).toBe(true);
    expect(formalRoot.isEnabled()).toBe(false);
    expect(dispose).not.toHaveBeenCalled();
    applyFormalSceneSwap(proxyRoot, formalRoot, { dispose }, { slotId: "test", status: "loaded", formalAssetReady: true, loadedMeshCount: 4 });
    expect(proxyRoot.isEnabled()).toBe(false);
    expect(formalRoot.isEnabled()).toBe(true);
    expect(dispose).toHaveBeenCalledOnce();
    scene.dispose();
    engine.dispose();
  });

  it("binds installed Times Square spawn, navigation, camera and interaction semantics before formal activation", () => {
    const layout = {
      spawn: new Vector3(99, 99, 99),
      navigation: createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 } }),
      bounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 },
      anchors: { davis_day1_first_encounter_trigger: new Vector3(0, 0, 0), hotel: new Vector3(17.5, 0, 7.2) },
      interactionRadii: { davis_day1_first_encounter_trigger: 1 },
      davisActor: null,
      davisInteractionRadius: 1,
    };
    const runtime = {
      spawn: new Vector3(0, 0, 16),
      navigation: createNavigationRuntime({ mode: "NAVMESH", bounds: { minX: -8.5, maxX: 8.5, minZ: -12.5, maxZ: 18.5 }, blockedZones: [{ minX: 7.4, maxX: 12.2, minZ: -5.4, maxZ: 1 }] }),
      cameraBounds: { minX: -24, maxX: 24, minY: 0, maxY: 16, minZ: -29, maxZ: 35 },
      davisAnchor: new Vector3(-1.5, 0, -7.2),
      interactionAnchor: new Vector3(-1.5, 0, -4.8),
      interactionRadius: 2.9,
    };

    applyTimesSquareRuntime(layout, runtime);

    expect(layout.spawn.asArray()).toEqual([0, 0, 16]);
    expect(layout.navigation.bounds).toEqual(runtime.navigation.bounds);
    expect(layout.bounds).toEqual({ minX: -24, maxX: 24, minZ: -29, maxZ: 35 });
    expect(layout.anchors.davis_day1_first_encounter_trigger.asArray()).toEqual([-1.5, 0, -4.8]);
    const hotel = layout.anchors.hotel;
    expect(hotel.asArray()).toEqual([0, 0, -11.8]);
    expect(clampWalkable(layout.navigation, runtime.interactionAnchor, hotel)).toEqual({ x: hotel.x, z: hotel.z });
    expect(Vector3.Distance(hotel, runtime.interactionAnchor)).toBeGreaterThan(2.8);
    expect(layout.davisInteractionRadius).toBe(2.9);
    expect(layout.interactionRadii.davis_day1_first_encounter_trigger).toBe(2.9);
  });

  it("applies an accepted non-Times-Square runtime before the formal root swap", () => {
    const layout = {
      spawn: new Vector3(0, 0, 0),
      navigation: createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 } }),
      bounds: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 },
      anchors: { checkin: new Vector3(0, 0, 0) },
      interactionRadii: { checkin: 1 },
    };
    applyDay1SceneRuntime(layout, {
      slotId: "heartline_lobby",
      spawn: new Vector3(0, 0, 7.5),
      navigation: createNavigationRuntime({ mode: "NAVMESH", bounds: { minX: -10, maxX: 10, minZ: -7, maxZ: 9 }, blockedZones: [] }),
      cameraBounds: { minX: -12, maxX: 12, minY: 0, maxY: 9, minZ: -9, maxZ: 11 },
      anchors: { checkin: new Vector3(0, 0, .1), elevator: new Vector3(7.2, 0, -5.6) },
      interactionRadii: { checkin: 2.8, elevator: 2.4 },
    });
    expect(layout.spawn.asArray()).toEqual([0, 0, 7.5]);
    expect(layout.navigation.bounds).toEqual({ minX: -10, maxX: 10, minZ: -7, maxZ: 9 });
    expect(layout.anchors.elevator.asArray()).toEqual([7.2, 0, -5.6]);
    expect(layout.interactionRadii).toEqual({ checkin: 2.8, elevator: 2.4 });
  });

  it("uses procedural motion only for the DEV_PROXY player while formal clips remain absent", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const player = new PlayerController(scene, defaultAvatar(), async () => ({ status: "failed", readiness: "MISSING", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], dispose: () => undefined }));
    const navigation = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: { minX: -4, maxX: 4, minZ: -4, maxZ: 4 } });
    player.update(.1, { x: 1, z: 0 }, navigation);
    expect(player.animationState).toBe("Walk");
    expect(scene.getMeshByName("traveler_arm_left")?.rotation.x).not.toBe(0);
    player.playInteraction();
    player.update(.1, { x: 0, z: 0 }, navigation);
    expect(player.animationState).toBe("Interact");
    expect(player.root.metadata?.assetStatus).toBe("DEV_PROXY_PLAYER");
    expect(player.root.metadata?.animationSlot).toBe("player_rig");
    player.dispose();
    scene.dispose();
    engine.dispose();
  });
});
