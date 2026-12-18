import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { resolveDay1ArtifactPolicy } from "../src/game/Day1ArtifactPolicy";
import { STAGE_LIGHTING_PROFILES, StageLightingController } from "../src/game/StageLighting";

describe("R2.1 packaged artifact policy", () => {
  it("requires READY Harbor and Times Square GLBs during normal packaged first play", () => {
    for (const stage of ["harbor", "times_square"] as const) {
      const policy = resolveDay1ArtifactPolicy({ development: false, packagedArtifact: true, demo: false, stage, lobbyReview: false });
      expect(policy.requireFormalEnvironment).toBe(true);
    }
  });

  it("preserves source-development fallback while enabling the local Lobby candidate in normal artifact play", () => {
    expect(resolveDay1ArtifactPolicy({ development: true, packagedArtifact: false, demo: false, stage: "harbor", lobbyReview: false }).requireFormalEnvironment).toBe(false);
    expect(resolveDay1ArtifactPolicy({ development: false, packagedArtifact: true, demo: false, stage: "hotel_lobby", lobbyReview: false }).useLobbyDevCandidate).toBe(true);
    expect(resolveDay1ArtifactPolicy({ development: false, packagedArtifact: true, demo: false, stage: "hotel_lobby", lobbyReview: true }).useLobbyDevCandidate).toBe(false);
  });
});

describe("R2.1 actual stage lighting", () => {
  it("applies scene-specific Babylon lights and disposes the prior stage pair", () => {
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64 });
    const scene = new Scene(engine);
    const lighting = new StageLightingController(scene);
    lighting.apply("harbor");
    const harborLights = [...scene.lights];
    expect(lighting.currentPreset).toBe("harbor_golden_hour");
    expect(harborLights).toHaveLength(2);
    expect(scene.metadata).toMatchObject({ stageLighting: { stage: "harbor", preset: "harbor_golden_hour", activeLightCount: 2, disposable: true } });
    lighting.apply("times_square");
    expect(harborLights.every((light) => light.isDisposed())).toBe(true);
    expect(scene.lights).toHaveLength(2);
    expect(lighting.currentPreset).toBe("times_square_evening");
    lighting.dispose();
    expect(scene.lights).toHaveLength(0);
    scene.dispose();
    engine.dispose();
  });

  it("keeps both hotel interiors readable with warm/cool contrast and only two lights", () => {
    expect(STAGE_LIGHTING_PROFILES.hotel_lobby).toMatchObject({ preset: "hotel_lobby_evening", ambient: { intensity: 1.18 }, key: { intensity: 1.55 } });
    expect(STAGE_LIGHTING_PROFILES.hotel_room).toMatchObject({ preset: "hotel_room_night", ambient: { diffuse: "#E7C9A4", ground: "#21374E" }, key: { diffuse: "#A9D4ED" } });
  });
});
