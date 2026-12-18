import { afterEach, describe, expect, it } from "vitest";
import { resolveRuntimeAssetUrl, runtimeFormalAssetRecord } from "../src/game/assets/formalAssetRuntime";

const runtime = globalThis as typeof globalThis & { WHP_ASSET_BASE_URL?: string };

afterEach(() => {
  delete runtime.WHP_ASSET_BASE_URL;
});

describe("Step 4B runtime asset manifest resolution", () => {
  it("keeps local logical paths when no cloud base is configured", () => {
    expect(resolveRuntimeAssetUrl("/assets/3d/characters/player_rig.glb")).toBe("/assets/3d/characters/player_rig.glb");
  });

  it("resolves the same logical path against a cloud read-only base", () => {
    runtime.WHP_ASSET_BASE_URL = "https://cdn.example.test/world-heart/";
    expect(resolveRuntimeAssetUrl("/assets/3d/characters/player_rig.glb")).toBe("https://cdn.example.test/world-heart/assets/3d/characters/player_rig.glb");
  });

  it("keeps the formal status and expected checksum separate from URL resolution", () => {
    expect(runtimeFormalAssetRecord("player_rig")).toMatchObject({ status: "FORMAL_ACCEPTED", deliveryStatus: "READY", bytes: 10638012 });
    expect(runtimeFormalAssetRecord("heartline_lobby")).toMatchObject({ status: "MISSING_FORMAL", deliveryStatus: "MISSING" });
  });
});
