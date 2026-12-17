import { describe, expect, it } from "vitest";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { playerAssetTemplateKey } from "../src/game/PlayerAssetTemplate";
import { studioAvatar } from "../src/game/TravelerStudio";
import {
  R3_PLAYER_REQUIRED_ACTIONS,
  R3_PLAYER_REQUIRED_MESHES,
  R3_PLAYER_ROOT,
  r3PlayerCandidateEnabled,
  r3PlayerCandidatePath,
  validateR3PlayerCandidate,
  type R3PlayerCandidateInspection,
} from "../src/game/R3PlayerCandidateAsset";

const validInspection = (): R3PlayerCandidateInspection => ({
  nodeNames: [R3_PLAYER_ROOT, "PLAYER_GAME_ENGINE_RIG", ...R3_PLAYER_REQUIRED_MESHES],
  meshNames: [...R3_PLAYER_REQUIRED_MESHES],
  animationNames: [...R3_PLAYER_REQUIRED_ACTIONS],
  skeletonCount: 1,
  boneCount: 53,
  skinnedMeshCount: 8,
  playerSkinMorphTargetNames: ["FACE_B"],
  rootAssetStatus: "DEV_REVIEW_CANDIDATE",
  rootFormalAssetReady: false,
});

describe("R3 player development candidate gate", () => {
  it("is enabled only by an explicit review-build flag", () => {
    expect(r3PlayerCandidateEnabled("true")).toBe(true);
    expect(r3PlayerCandidateEnabled("1")).toBe(true);
    expect(r3PlayerCandidateEnabled(undefined)).toBe(false);
    expect(r3PlayerCandidateEnabled("false")).toBe(false);
  });

  it("selects exactly one gender/hair/outfit GLB and normalizes invalid cross-gender hair", () => {
    expect(r3PlayerCandidatePath({ ...defaultAvatar("male"), hairId: "side_part", outfitId: "smart_casual" })).toBe("/assets/3d/dev/players/male/side_part/smart_casual.glb");
    expect(r3PlayerCandidatePath({ ...defaultAvatar("female"), hairId: "side_part", outfitId: "street_layer" })).toBe("/assets/3d/dev/players/female/soft_bob/street_layer.glb");
  });

  it("keeps the local candidate preview on an available default female variant", () => {
    expect(studioAvatar(defaultAvatar("female")).hairId).toBe("tied_back");
    expect(studioAvatar({ ...defaultAvatar("female"), hairId: "soft_bob", outfitId: "smart_casual" }).hairId).toBe("soft_bob");
  });

  it("requires the authored root, mesh, skeleton, morph, animation and non-formal metadata contracts", () => {
    const multiPrimitiveOutfit = validInspection();
    multiPrimitiveOutfit.meshNames = multiPrimitiveOutfit.meshNames.filter((name) => name !== "PLAYER_TRAVEL_OUTFIT");
    expect(validateR3PlayerCandidate(multiPrimitiveOutfit)).toEqual([]);
    const invalid = validInspection();
    invalid.nodeNames = invalid.nodeNames.filter((name) => name !== "PLAYER_TRAVEL_OUTFIT");
    invalid.meshNames = invalid.meshNames.filter((name) => name !== "PLAYER_TRAVEL_OUTFIT");
    invalid.rootFormalAssetReady = true;
    invalid.rootAssetStatus = "FORMAL_ACCEPTED";
    invalid.playerSkinMorphTargetNames = [];
    invalid.animationNames = invalid.animationNames.slice(1);
    expect(validateR3PlayerCandidate(invalid).join("\n")).toMatch(/不得声明 formalAssetReady/);
    expect(validateR3PlayerCandidate(invalid).join("\n")).toMatch(/FACE_B/);
    expect(validateR3PlayerCandidate(invalid).join("\n")).toMatch(/缺少动作组/);
    expect(validateR3PlayerCandidate(invalid).join("\n")).toMatch(/PLAYER_TRAVEL_OUTFIT/);
  });

  it("reuses a geometry template for material/morph choices but invalidates it for a different full variant", () => {
    const base = defaultAvatar("male");
    expect(playerAssetTemplateKey({ ...base, faceId: "male_face_b", skinTone: "deep", hairColor: "blonde", shoeId: "street_sneaker", accessories: ["passport_strap"] })).toBe(playerAssetTemplateKey(base));
    expect(playerAssetTemplateKey({ ...base, hairId: "side_part" })).not.toBe(playerAssetTemplateKey(base));
    expect(playerAssetTemplateKey({ ...base, outfitId: "street_layer" })).not.toBe(playerAssetTemplateKey(base));
    expect(playerAssetTemplateKey(defaultAvatar("female"))).not.toBe(playerAssetTemplateKey(base));
  });
});
