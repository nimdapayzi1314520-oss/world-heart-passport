import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  effects: [] as Array<() => (() => void)>,
  setters: [] as Array<ReturnType<typeof vi.fn>>,
  engine: { setHardwareScalingLevel: vi.fn(), dispose: vi.fn(), resize: vi.fn(), runRenderLoop: vi.fn() },
  handle: { dispose: vi.fn(), scene: { render: vi.fn(), metadata: {} } },
  createGameScene: vi.fn(),
  constructEngine: vi.fn(),
}));
vi.mock("react", async () => ({
  ...await vi.importActual<typeof import("react")>("react"),
  useEffect: (effect: () => (() => void)) => { mocks.effects.push(effect); },
  useRef: (value: unknown) => ({ current: value === null ? {} : value }),
  useState: (value: unknown) => { const setter = vi.fn(); mocks.setters.push(setter); return [value, setter]; },
}));
vi.mock("@babylonjs/core/Engines/engine", () => ({
  Engine: class { constructor() { mocks.constructEngine(); return mocks.engine; } },
}));
vi.mock("@/game/scene", () => ({ createGameScene: mocks.createGameScene }));

import GameCanvas from "../src/components/GameCanvas";

describe("game canvas async ownership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.effects.length = 0;
    mocks.setters.length = 0;
    mocks.handle.dispose.mockReset();
    mocks.createGameScene.mockReset().mockResolvedValue(mocks.handle);
    vi.stubGlobal("window", new EventTarget());
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("does not construct an engine or report errors after an early unmount", async () => {
    GameCanvas();
    const cleanup = mocks.effects[0]();
    cleanup();
    await vi.dynamicImportSettled();
    expect(mocks.constructEngine).not.toHaveBeenCalled();
    expect(mocks.createGameScene).not.toHaveBeenCalled();
    expect(mocks.setters[2]).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("disposes a late scene after unmount without starting a render loop", async () => {
    let finish!: (handle: typeof mocks.handle) => void;
    mocks.createGameScene.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    GameCanvas();
    const cleanup = mocks.effects[0]();
    await vi.waitFor(() => expect(mocks.createGameScene).toHaveBeenCalledOnce());
    cleanup();
    finish(mocks.handle);
    await vi.waitFor(() => expect(mocks.handle.dispose).toHaveBeenCalledOnce());
    expect(mocks.engine.dispose).toHaveBeenCalledOnce();
    expect(mocks.engine.runRenderLoop).not.toHaveBeenCalled();
    expect(mocks.setters[2]).not.toHaveBeenCalled();
  });

  it("releases the engine and resize listener when scene creation fails", async () => {
    mocks.createGameScene.mockRejectedValue(new Error("scene failed"));
    const remove = vi.spyOn(window, "removeEventListener");
    GameCanvas();
    const cleanup = mocks.effects[0]();
    await vi.dynamicImportSettled();
    expect(mocks.engine.dispose).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(mocks.setters[2]).toHaveBeenCalledWith("scene failed");
    cleanup();
    expect(mocks.engine.dispose).toHaveBeenCalledOnce();
  });

  it("still releases the engine if scene cleanup throws, and cleans up only once", async () => {
    GameCanvas();
    const cleanup = mocks.effects[0]();
    await vi.dynamicImportSettled();
    mocks.handle.dispose.mockImplementation(() => { throw new Error("scene cleanup failed"); });
    expect(cleanup).not.toThrow();
    cleanup();
    expect(mocks.handle.dispose).toHaveBeenCalledOnce();
    expect(mocks.engine.dispose).toHaveBeenCalledOnce();
  });
});
