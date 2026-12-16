import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
const mocks = vi.hoisted(() => ({ construct: vi.fn(), dispose: vi.fn() }));
vi.mock("../src/game/GameWorld", () => ({ GameWorld: class { constructor() { mocks.construct(); } update() {} dispose() { mocks.dispose(); } } }));
import { createGameScene } from "../src/game/scene";

describe("game scene ownership", () => {
  let engine: NullEngine;
  beforeEach(() => { vi.resetAllMocks(); engine = new NullEngine(); });
  afterEach(() => engine.dispose());

  it("removes the partially created scene when world construction fails", async () => {
    mocks.construct.mockImplementation(() => { throw new Error("world failed"); });
    await expect(createGameScene(engine, {} as HTMLCanvasElement)).rejects.toThrow("world failed");
    expect(engine.scenes).toHaveLength(0);
  });

  it("disposes the scene despite a world cleanup error and cannot dispose twice", async () => {
    const handle = await createGameScene(engine, {} as HTMLCanvasElement);
    mocks.dispose.mockImplementation(() => { throw new Error("world cleanup failed"); });
    expect(() => handle.dispose()).toThrow("world cleanup failed");
    expect(engine.scenes).toHaveLength(0);
    expect(() => handle.dispose()).not.toThrow();
    expect(mocks.dispose).toHaveBeenCalledOnce();
  });
});
