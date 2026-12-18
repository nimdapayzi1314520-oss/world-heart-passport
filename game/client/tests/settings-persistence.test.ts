/** M3.4：暂停菜单设置必须即时规范化，并随旅程存档跨重载保持。 */
import { beforeEach, describe, expect, it } from "vitest";
import { GameStateStore } from "../src/game/GameState";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

describe("pause settings persistence", () => {
  beforeEach(() => Object.defineProperty(globalThis, "localStorage", { value: new MemoryStorage(), configurable: true }));

  it("persists valid shell settings and clamps every volume channel", () => {
    const state = new GameStateStore();
    state.updateSettings({ textSpeed: "fast", skipRead: false, autoPlay: true, bgmVolume: 130, ambientVolume: -7, sfxVolume: 47.6, voiceVolume: 0 });

    expect(state.snapshot.settings).toMatchObject({ textSpeed: "fast", skipRead: false, autoPlay: true, bgmVolume: 100, ambientVolume: 0, sfxVolume: 48, voiceVolume: 0 });
    expect(new GameStateStore().snapshot.settings).toEqual(state.snapshot.settings);
  });

  it("keeps existing values when a partial update omits unrelated settings", () => {
    const state = new GameStateStore();
    state.updateSettings({ ambientVolume: 35 });
    expect(state.snapshot.settings).toMatchObject({ bgmVolume: 80, ambientVolume: 35, sfxVolume: 70, voiceVolume: 80, textSpeed: "normal" });
  });
});
