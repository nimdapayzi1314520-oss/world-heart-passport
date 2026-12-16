import { describe, expect, it, vi } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DavisActor } from "../src/game/DavisActor";
import type { FormalDavisLoadResult } from "../src/game/FormalDavisAsset";

const missing = (): FormalDavisLoadResult => ({ status: "failed", readiness: "MISSING", formalAssetReady: false, animationGroups: [], error: "missing", dispose: vi.fn() });

describe("Stage 3 formal Davis runtime", () => {
  it("keeps the unchanged development proxy when the formal Davis asset is unavailable", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const parent = new TransformNode("world", scene);
    const actor = new DavisActor(scene, parent, new Vector3(-1.5, 0, -7.2), async () => missing());
    await actor.whenFormalSettled();
    expect(actor.assetMode).toBe("DEV_PROXY");
    expect(actor.root.metadata).toMatchObject({ assetStatus: "DEV_PROXY_DAVIS", formalAssetReady: false, formalLoadStatus: "MISSING" });
    expect(scene.getMeshByName("davis_body")).toBeTruthy();
    actor.dispose(); parent.dispose(); scene.dispose(); engine.dispose();
  });

  it("atomically replaces the proxy and completes PROMPT -> DIALOGUE -> COMPLETE with Idle recovery", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const parent = new TransformNode("world", scene);
    const groups = ["Idle", "Dialogue"].map((name) => new AnimationGroup(name, scene));
    let idleStartedWithFormalRootEnabled = false;
    const startIdle = groups[0].start.bind(groups[0]);
    vi.spyOn(groups[0], "start").mockImplementation((...args) => {
      idleStartedWithFormalRootEnabled = scene.getTransformNodeByName("davis_formal_root")?.isEnabled() ?? false;
      return startIdle(...args);
    });
    const dispose = vi.fn();
    const accepted: FormalDavisLoadResult = { status: "loaded", readiness: "READY", formalAssetReady: true, animationGroups: groups, dispose };
    const actor = new DavisActor(scene, parent, new Vector3(-1.5, 0, -7.2), async () => accepted);
    await actor.whenFormalSettled();

    expect(actor.assetMode).toBe("FORMAL");
    expect(idleStartedWithFormalRootEnabled).toBe(true);
    expect(actor.root.metadata).toMatchObject({ assetStatus: "FORMAL_DAVIS", formalAssetReady: true, formalLoadStatus: "READY" });
    expect(scene.getMeshByName("davis_body")).toBeNull();
    expect(actor.updatePlayerRange(true, false)).toBe("PROMPT");
    expect(actor.beginDialogue(new Vector3(-1.5, 0, -4.8))).toBe(true);
    expect(actor.animationState).toBe("Dialogue");
    expect(actor.interactionState).toBe("DIALOGUE");
    expect(Math.abs(Math.abs(actor.root.rotation.y) - Math.PI)).toBeLessThan(.001);
    actor.update(.3);
    expect(actor.concludeDialogue()).toBe(true);
    expect(actor.animationState).toBe("Idle");
    expect(actor.interactionState).toBe("COMPLETE");

    actor.dispose();
    expect(dispose).toHaveBeenCalledOnce();
    parent.dispose(); scene.dispose(); engine.dispose();
  });
});
