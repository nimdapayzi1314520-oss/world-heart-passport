import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { sweepFringe } from "../src/game/CandidateBobFringe";
import { studioAvatar, studioChoice } from "../src/game/TravelerStudio";
import { dayOnePreview, hostedPlaytest } from "../src/game/DayOnePreview";

afterEach(() => vi.unstubAllEnvs());

describe("NYC traveler preview", () => {
  it("keeps the recovered bob with all three outfits and preserves the face on a reload", () => {
    vi.stubEnv("VITE_WHP_PLAYTEST", "1");
    vi.stubEnv("VITE_ASSET_MODE", "development");
    const female = studioChoice({ ...defaultAvatar(), faceId: "male_face_b" }, "gender", "female");
    for (const outfit of ["travel_denim", "smart_casual", "street_layer"]) {
      const selected = studioChoice(female, "outfitId", outfit);
      expect(studioAvatar(JSON.parse(JSON.stringify(selected)))).toMatchObject({
        gender: "female", faceId: "female_face_b", hairId: "soft_bob", outfitId: outfit,
      });
    }
    expect(studioChoice(female, "gender", "male").hairId).toBe("side_part");
  });

  it("keeps candidate changes out of formal and production builds even with leftover flags", () => {
    vi.stubEnv("VITE_WHP_PLAYTEST", "1");
    vi.stubEnv("VITE_LOCAL_DAY1", "1");
    for (const mode of ["review", "production"]) {
      vi.stubEnv("VITE_ASSET_MODE", mode);
      expect(dayOnePreview()).toBe(false);
      expect(hostedPlaytest()).toBe(false);
    }
    vi.stubEnv("VITE_ASSET_MODE", "development");
    vi.stubEnv("VITE_DAY1_DEV_ARTIFACT", "1");
    expect(dayOnePreview()).toBe(false);
  });

  it("lifts the fringe clear of the brow without moving side locks, crown or back", () => {
    const points = new Float32Array([.012, 1.573, -.155, .03, 1.590, -.145,
      .086, 1.56, -.103, -.012, 1.718, -.055, 0, 1.59, .054]);
    const fixed = points.slice(6);
    sweepFringe(points);
    expect(points[1]).toBeGreaterThan(1.619);
    expect(points[4]).toBeGreaterThan(1.619);
    expect(points.slice(6)).toEqual(fixed);
  });
});
