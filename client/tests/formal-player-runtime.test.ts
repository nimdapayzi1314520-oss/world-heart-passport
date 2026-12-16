import { describe, expect, it, vi } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { PlayerController } from "../src/game/PlayerController";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { createNavigationRuntime } from "../src/game/NavigationSystem";
import type { FormalPlayerLoadResult } from "../src/game/FormalPlayerAsset";

const failed = (): FormalPlayerLoadResult => ({ status: "failed", readiness: "MISSING", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error: "missing", dispose: vi.fn() });

describe("Stage 2 formal player runtime", () => {
  it("keeps the development proxy when the formal player is missing", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const result = failed();
    const player = new PlayerController(scene, defaultAvatar(), async () => result);
    await player.whenFormalSettled();
    expect(player.assetMode).toBe("DEV_PROXY");
    expect(player.root.metadata).toMatchObject({ assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, formalLoadStatus: "MISSING" });
    expect(scene.getMeshByName("traveler_torso")).toBeTruthy();
    player.dispose(); scene.dispose(); engine.dispose();
  });

  it("atomically removes the proxy and drives accepted formal animation groups", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const groups = ["Idle", "Walk", "Run", "Interact", "Dialogue"].map((name) => new AnimationGroup(name, scene));
    let idleStartedWithFormalRootEnabled = false;
    const startIdle = groups[0].start.bind(groups[0]);
    vi.spyOn(groups[0], "start").mockImplementation((...args) => {
      idleStartedWithFormalRootEnabled = scene.getTransformNodeByName("traveler_formal_root")?.isEnabled() ?? false;
      return startIdle(...args);
    });
    const dispose = vi.fn();
    const accepted: FormalPlayerLoadResult = { status: "loaded", readiness: "READY", playerAssetReady: true, assetStatus: "FORMAL_PLAYER", formalAssetReady: true, animationGroups: groups, dispose };
    const player = new PlayerController(scene, defaultAvatar(), async () => accepted);
    await player.whenFormalSettled();
    expect(player.assetMode).toBe("FORMAL");
    expect(idleStartedWithFormalRootEnabled).toBe(true);
    expect(player.root.metadata).toMatchObject({ assetStatus: "FORMAL_PLAYER", formalAssetReady: true, formalLoadStatus: "READY" });
    expect(scene.getMeshByName("traveler_torso")).toBeNull();
    player.setAnimation("Walk");
    expect(player.animationState).toBe("Walk");
    const navigation = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: { minX: -4, maxX: 4, minZ: -4, maxZ: 4 } });
    player.update(.1, { x: 0, z: -1 }, navigation);
    expect(player.root.position.y).toBe(0);
    expect(Math.abs(player.root.rotation.y)).toBeLessThan(.001);
    player.dispose();
    expect(dispose).toHaveBeenCalledOnce();
    scene.dispose(); engine.dispose();
  });
});
