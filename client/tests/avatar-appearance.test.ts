import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
import { MorphTargetManager } from "@babylonjs/core/Morph/morphTargetManager";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { AvatarAppearanceController, FORMAL_PLAYER_APPEARANCE_BINDINGS, avatarAppearanceKey } from "../src/game/AvatarAppearanceController";
import { AVATAR_OPTIONS, defaultAvatar } from "../src/game/AvatarDescriptor";

const makeRoot = (scene: Scene, formal: boolean): TransformNode => {
  const root = new TransformNode(formal ? "formal_player_root" : "traveler_proxy_root", scene);
  const names = formal
    ? ["PLAYER_BROWS", "PLAYER_EYELASHES", "PLAYER_SKIN", "PLAYER_HAIR", "PLAYER_EYES", "PLAYER_TRAVEL_OUTFIT", "PLAYER_SNEAKERS", "PLAYER_TRAVEL_STRAP"]
    : ["traveler_head", "traveler_hair", "traveler_eye_left", "traveler_eye_right", "traveler_outfit", "traveler_shoe", "traveler_passport_strap"];
  names.forEach((name) => {
    const mesh = MeshBuilder.CreateBox(name, { size: 1 }, scene);
    mesh.material = new StandardMaterial(`${name}_material`, scene);
    mesh.parent = root;
  });
  if (formal) {
    const skin = root.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN");
    if (skin) {
      const manager = new MorphTargetManager(scene);
      const faceB = new MorphTarget("FACE_B", 0, scene);
      faceB.setPositions(skin.getVerticesData("position"));
      manager.addTarget(faceB);
      skin.morphTargetManager = manager;
    }
    Object.values(FORMAL_PLAYER_APPEARANCE_BINDINGS.bones).forEach((name) => {
      const node = new TransformNode(name, scene);
      node.parent = root;
    });
  }
  return root;
};

describe("R3 avatar appearance binding", () => {
  it("exposes face, skin, eye, hair, outfit, shoe and accessory choices", () => {
    expect(AVATAR_OPTIONS.eyeShapes).toEqual(["almond", "round", "soft"]);
    const base = defaultAvatar("male");
    const changed = { ...base, faceId: "male_face_b", skinTone: "deep" as const, eyeShape: "round" as const, hairId: "side_part", hairColor: "blonde" as const, outfitId: "street_layer" as const, shoeId: "street_sneaker" as const, accessories: ["passport_strap"] };
    expect(avatarAppearanceKey(changed)).not.toBe(avatarAppearanceKey(base));
  });

  it("applies the same visible contract to formal and proxy roots", () => {
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64 });
    const scene = new Scene(engine);
    const formalRoot = makeRoot(scene, true);
    const controller = new AvatarAppearanceController(scene);
    const female = { ...defaultAvatar("female"), faceId: "female_face_b", eyeShape: "round" as const, hairId: "tied_back", skinTone: "medium" as const, accessories: ["passport_strap"] };
    const skinScale = formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.scaling.clone();
    const report = controller.apply(formalRoot, female);
    expect(report.formalBasePreserved).toBe(true);
    expect(report.signature).toMatchObject({ gender: "female", faceId: "female_face_b", eyeShape: "round", passportStrap: true });
    expect(report.rigBindings).toEqual(expect.arrayContaining(["Head", "spine_02", "pelvis", "foot_l", "foot_r"]));
    expect(formalRoot.metadata).toMatchObject({ avatarAppearanceKey: avatarAppearanceKey(female), appearanceController: "R3_AUTHORED_MORPH_MATERIAL", playerSkinFaceScaleApplied: false, playerSkinScalePreserved: true, faceBMorphApplied: true });
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_TRAVEL_STRAP")?.isVisible).toBe(true);
    expect(report.addedAttachments).toEqual([]);
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.morphTargetManager?.getTarget(0)?.influence).toBe(1);
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_HAIR")?.isVisible).toBe(true);
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.scaling).toEqual(skinScale);
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_EYES")?.scaling.asArray()).toEqual([1, 1, 1]);
    controller.apply(formalRoot, { ...female, eyeShape: "soft" });
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_EYES")?.scaling.asArray()).toEqual([1, 1, 1]);
    expect(formalRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SNEAKERS")?.scaling.asArray()).toEqual([1, 1.04, 1.02]);

    const proxyRoot = makeRoot(scene, false);
    const proxyReport = controller.apply(proxyRoot, { ...defaultAvatar("male"), eyeShape: "soft" });
    expect(proxyReport.formalBasePreserved).toBe(false);
    expect(proxyRoot.metadata).toMatchObject({ appearanceController: "R2_1_PROXY_PREVIEW", playerSkinFaceScaleApplied: false });
    expect(proxyRoot.getChildMeshes(false).find((mesh) => mesh.name === "traveler_passport_strap")?.isVisible).toBe(false);

    controller.dispose();
    scene.dispose();
    engine.dispose();
  });

  it("uses authored face morphs and materials without adding primitive attachments or deforming PLAYER_SKIN scale", () => {
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64 });
    const scene = new Scene(engine);
    const controller = new AvatarAppearanceController(scene);
    const maleRoot = makeRoot(scene, true);
    const femaleRoot = makeRoot(scene, true);
    const male = controller.apply(maleRoot, { ...defaultAvatar("male"), faceId: "male_face_a", hairId: "short_clean", outfitId: "travel_denim", shoeId: "travel_boot" });
    const female = controller.apply(femaleRoot, { ...defaultAvatar("female"), faceId: "female_face_b", hairId: "soft_bob", outfitId: "street_layer", shoeId: "street_sneaker" });
    expect(male.addedAttachments).toEqual([]);
    expect(female.addedAttachments).toEqual([]);
    expect(maleRoot.getChildMeshes(false).some((mesh) => mesh.name.startsWith("R2_1_AVATAR_"))).toBe(false);
    expect(femaleRoot.getChildMeshes(false).some((mesh) => mesh.name.startsWith("R2_1_AVATAR_"))).toBe(false);
    expect(maleRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.morphTargetManager?.getTarget(0)?.influence).toBe(0);
    expect(femaleRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.morphTargetManager?.getTarget(0)?.influence).toBe(1);
    const maleOutfit = maleRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_TRAVEL_OUTFIT")?.material as StandardMaterial;
    const femaleOutfit = femaleRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_TRAVEL_OUTFIT")?.material as StandardMaterial;
    expect(maleOutfit.diffuseColor.toHexString()).not.toBe(femaleOutfit.diffuseColor.toHexString());
    expect(maleRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.scaling.asArray()).toEqual([1, 1, 1]);
    expect(femaleRoot.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_SKIN")?.scaling.asArray()).toEqual([1, 1, 1]);
    controller.dispose();
    scene.dispose();
    engine.dispose();
  });

  it("switches formal eye shapes only through authored eye morphs", () => {
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64 });
    const scene = new Scene(engine);
    const root = makeRoot(scene, true);
    const eyes = root.getChildMeshes(false).find((mesh) => mesh.name === "PLAYER_EYES")!;
    const manager = new MorphTargetManager(scene);
    ["EYE_ALMOND", "EYE_ROUND", "EYE_SOFT"].forEach((name) => {
      const target = new MorphTarget(name, 0, scene);
      target.setPositions(eyes.getVerticesData("position"));
      manager.addTarget(target);
    });
    eyes.morphTargetManager = manager;

    const controller = new AvatarAppearanceController(scene);
    const round = controller.apply(root, { ...defaultAvatar("female"), eyeShape: "round" });
    expect(round.formalBasePreserved).toBe(true);
    expect(root.metadata).toMatchObject({ eyeShapeApplied: true });
    expect(manager.getTargetByName("EYE_ALMOND")?.influence).toBe(0);
    expect(manager.getTargetByName("EYE_ROUND")?.influence).toBe(1);
    expect(manager.getTargetByName("EYE_SOFT")?.influence).toBe(0);

    controller.apply(root, { ...defaultAvatar("female"), eyeShape: "soft" });
    expect(manager.getTargetByName("EYE_ROUND")?.influence).toBe(0);
    expect(manager.getTargetByName("EYE_SOFT")?.influence).toBe(1);
    expect(eyes.scaling.asArray()).toEqual([1, 1, 1]);
    controller.dispose();
    scene.dispose();
    engine.dispose();
  });
});
