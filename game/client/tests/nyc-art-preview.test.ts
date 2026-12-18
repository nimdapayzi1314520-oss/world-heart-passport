import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.each([
  ["development", "1", true, true],
  ["development", "0", true, false],
  ["development", "1", false, false],
  ["production", "1", true, false],
  ["review", "1", true, false],
] as const)("limits illustrations to local preview %s/%s/%s", async (mode, flag, dev, enabled) => {
  vi.stubEnv("DEV", dev);
  vi.stubEnv("VITE_ASSET_MODE", mode);
  vi.stubEnv("VITE_NYC_ART_PREVIEW", flag);
  const { ASSETS } = await import("../src/game/assets");
  for (const url of [ASSETS.firstDepartureCover, ASSETS.harborPanorama, ASSETS.midtownStreetPanorama, ASSETS.travelStudyPanorama]) {
    expect(url.includes("/dev-candidates/nyc-art/")).toBe(enabled);
  }
  for (const url of [ASSETS.heartlineLobbyPanorama, ASSETS.heartlineRoomPanorama, ...Object.values(ASSETS.cinematics).map(c => c.url)]) {
    expect(url).not.toContain("/dev-candidates/");
  }
});
