/** M3.5 Step 3：Player 模板只加载一次，并安全跨关卡复用与失效。 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { PlayerAssetTemplateManager, playerAssetTemplateKey } from "../src/game/PlayerAssetTemplate";
import type { FormalPlayerLoadResult } from "../src/game/FormalPlayerAsset";

const contexts: Array<{ scene: Scene; engine: NullEngine }> = [];
const createContext = () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  contexts.push({ scene, engine });
  return { scene, parent: new TransformNode("player-instance-parent", scene) };
};
const loadedResult = (dispose = vi.fn()): FormalPlayerLoadResult => ({ status: "loaded", readiness: "READY", playerAssetReady: true, assetStatus: "FORMAL_PLAYER", formalAssetReady: true, animationGroups: [], dispose });
const failedResult = (dispose = vi.fn()): FormalPlayerLoadResult => ({ status: "failed", readiness: "ERROR", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error: "missing", dispose });

afterEach(() => {
  contexts.splice(0).forEach(({ scene, engine }) => { scene.dispose(); engine.dispose(); });
});

describe("M3.5 Step 3 PlayerAssetTemplateManager", () => {
  it("loads the first Player template for the current avatar", async () => {
    const { scene, parent } = createContext();
    const manager = new PlayerAssetTemplateManager();
    const load = vi.fn(async (_scene: Scene, _templateRoot: TransformNode) => loadedResult());

    const instance = await manager.acquire(scene, defaultAvatar(), parent, load);

    expect(load).toHaveBeenCalledOnce();
    expect(instance.formalAssetReady).toBe(true);
    expect(manager.hasActiveTemplate).toBe(true);
    instance.release();
    manager.dispose();
  });

  it("reuses the same template after moving to a second level", async () => {
    const { scene, parent } = createContext();
    const nextParent = new TransformNode("next-level-player-parent", scene);
    const manager = new PlayerAssetTemplateManager();
    const load = vi.fn(async (_scene: Scene, _templateRoot: TransformNode) => loadedResult());
    const first = await manager.acquire(scene, defaultAvatar(), parent, load);
    first.release();

    const second = await manager.acquire(scene, defaultAvatar(), nextParent, load);

    expect(load).toHaveBeenCalledOnce();
    expect(second.formalAssetReady).toBe(true);
    second.release();
    manager.dispose();
  });

  it("prevents a second full Player GLB load or parse", async () => {
    const { scene, parent } = createContext();
    const manager = new PlayerAssetTemplateManager();
    const load = vi.fn(async (_scene: Scene, _templateRoot: TransformNode) => loadedResult());

    const first = await manager.acquire(scene, defaultAvatar(), parent, load);
    const second = await manager.acquire(scene, defaultAvatar(), parent, load);

    expect(load).toHaveBeenCalledTimes(1);
    expect(first.animationGroups).toBe(second.animationGroups);
    first.release(); second.release(); manager.dispose();
  });

  it("releases an instance without disposing the shared template", async () => {
    const { scene, parent } = createContext();
    const dispose = vi.fn();
    const manager = new PlayerAssetTemplateManager();
    const instance = await manager.acquire(scene, defaultAvatar(), parent, async () => loadedResult(dispose));

    instance.release();

    expect(manager.hasActiveTemplate).toBe(true);
    expect(dispose).not.toHaveBeenCalled();
    manager.dispose();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("does not duplicate shared resources for multiple instances", async () => {
    const { scene, parent } = createContext();
    const dispose = vi.fn();
    const manager = new PlayerAssetTemplateManager();
    const load = vi.fn(async () => loadedResult(dispose));
    const first = await manager.acquire(scene, defaultAvatar(), parent, load);
    const second = await manager.acquire(scene, defaultAvatar(), parent, load);

    first.release();
    expect(dispose).not.toHaveBeenCalled();
    second.release();
    expect(dispose).not.toHaveBeenCalled();
    manager.dispose();
    expect(dispose).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledOnce();
  });

  it("invalidates the previous template when the avatar changes", async () => {
    const { scene, parent } = createContext();
    const firstDispose = vi.fn();
    const secondDispose = vi.fn();
    const manager = new PlayerAssetTemplateManager();
    const load = vi.fn(async () => load.mock.calls.length === 1 ? loadedResult(firstDispose) : loadedResult(secondDispose));
    const first = await manager.acquire(scene, defaultAvatar(), parent, load);
    const changedAvatar = { ...defaultAvatar(), hairId: "side_part" };

    const second = await manager.acquire(scene, changedAvatar, parent, load);

    expect(load).toHaveBeenCalledTimes(2);
    expect(firstDispose).toHaveBeenCalledOnce();
    expect(manager.activeTemplateKey).toBe(playerAssetTemplateKey(changedAvatar));
    first.release(); second.release(); manager.dispose();
    expect(secondDispose).toHaveBeenCalledOnce();
  });

  it("ignores a stale async template load and cleans its result", async () => {
    const { scene, parent } = createContext();
    let resolveFirst!: (result: FormalPlayerLoadResult) => void;
    const firstDispose = vi.fn();
    const secondDispose = vi.fn();
    const manager = new PlayerAssetTemplateManager();
    const load = vi.fn((_scene: Scene, _templateRoot: TransformNode) => load.mock.calls.length === 1
      ? new Promise<FormalPlayerLoadResult>((resolve) => { resolveFirst = resolve; })
      : Promise.resolve(loadedResult(secondDispose)));
    const old = manager.acquire(scene, defaultAvatar(), parent, load);
    await Promise.resolve();
    const changedAvatar = { ...defaultAvatar(), outfitId: defaultAvatar().outfitId === "travel_denim" ? "smart_casual" : "travel_denim" };
    const current = await manager.acquire(scene, changedAvatar, parent, load);
    resolveFirst(loadedResult(firstDispose));
    const stale = await old;

    expect(stale.formalAssetReady).toBe(false);
    expect(firstDispose).toHaveBeenCalledOnce();
    expect(manager.activeTemplateKey).toBe(playerAssetTemplateKey(changedAvatar));
    current.release(); manager.dispose();
  });

  it("supports explicit final template disposal and double disposal", async () => {
    const { scene, parent } = createContext();
    const dispose = vi.fn();
    const manager = new PlayerAssetTemplateManager();
    const instance = await manager.acquire(scene, defaultAvatar(), parent, async () => loadedResult(dispose));

    manager.dispose();
    manager.dispose();
    instance.release();

    expect(dispose).toHaveBeenCalledOnce();
    expect(manager.hasActiveTemplate).toBe(false);
  });

  it("cleans a failed template load", async () => {
    const { scene, parent } = createContext();
    const dispose = vi.fn();
    const manager = new PlayerAssetTemplateManager();
    const instance = await manager.acquire(scene, defaultAvatar(), parent, async () => failedResult(dispose));

    expect(instance.formalAssetReady).toBe(false);
    manager.dispose();

    expect(dispose).toHaveBeenCalledOnce();
    expect(manager.hasActiveTemplate).toBe(false);
  });
});
