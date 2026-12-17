import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import type { Material } from "@babylonjs/core/Materials/material";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
import { MorphTargetManager } from "@babylonjs/core/Morph/morphTargetManager";
import { Scene } from "@babylonjs/core/scene";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AvatarAppearanceController } from "../src/game/AvatarAppearanceController";
import { defaultAvatar } from "../src/game/AvatarDescriptor";

let engine: NullEngine;
let scene: Scene;
let root: TransformNode;
let controller: AvatarAppearanceController;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  root = new TransformNode("traveler_formal_root", scene);
  controller = new AvatarAppearanceController(scene);
});

afterEach(() => {
  controller.dispose();
  scene.dispose();
  engine.dispose();
});

function part(name: string, material: Material | null, parent = root) {
  const mesh = new Mesh(name, scene);
  mesh.parent = parent;
  mesh.material = material;
  return mesh;
}

const albedo = (mesh: Mesh) => (mesh.material as PBRMaterial).albedoColor.toHexString();

describe("authored avatar bindings", () => {
  it("isolates skin, hair and shoes across players and reuses the private materials", () => {
    const other = new TransformNode("other", scene);
    const shared = new PBRMaterial("PLAYER_SKIN_PBR", scene);
    const skin = part("PLAYER_SKIN", shared);
    const peer = part("PLAYER_SKIN", shared, other);
    const hair = part("PLAYER_HAIR", shared);
    const shoe = part("PLAYER_SNEAKERS", shared);
    const strap = part("PLAYER_TRAVEL_STRAP", null);
    controller.apply(root, { ...defaultAvatar(), skinTone: "deep", hairColor: "blonde",
      shoeId: "street_sneaker", accessories: ["passport_strap"] });
    expect([skin, hair, shoe, peer].map(albedo)).toEqual(["#73483B", "#9B7B4F", "#D4D3CB", "#FFFFFF"]);
    expect(strap.isVisible).toBe(true);
    const count = scene.materials.length;
    controller.apply(root, defaultAvatar());
    expect([skin, hair, shoe, peer].map(albedo)).toEqual(["#D9A98D", "#1C2023", "#382B25", "#FFFFFF"]);
    expect(strap.isVisible).toBe(false);
    expect(scene.materials).toHaveLength(count);
  });

  it("finds the formal jacket under its glTF node without touching other primitives or texture levels", () => {
    const outfit = new TransformNode("PLAYER_TRAVEL_OUTFIT", scene);
    outfit.parent = root;
    const jacket = new PBRMaterial("PLAYER_JACKET_DARK_NAVY", scene);
    const texture = new Texture(null, scene);
    jacket.albedoTexture = texture;
    const inner = new PBRMaterial("PLAYER_INNER_WARM_IVORY", scene);
    inner.albedoTexture = texture;
    const top = part("PLAYER_TRAVEL_OUTFIT_primitive0", jacket, outfit);
    part("PLAYER_TRAVEL_OUTFIT_primitive1", inner, outfit);
    const orphan = part("PLAYER_TRAVEL_OUTFIT_primitive2", new PBRMaterial(jacket.name, scene));
    const report = controller.apply(root, defaultAvatar());
    expect(report.changedMeshes).toEqual([top.name]);
    const first = albedo(top);
    controller.apply(root, { ...defaultAvatar(), outfitId: "smart_casual" });
    expect(albedo(top)).not.toBe(first);
    expect(texture.level).toBe(1);
    expect(inner.albedoColor.toHexString()).toBe("#FFFFFF");
    expect(albedo(orphan)).toBe("#FFFFFF");
  });

  it("preserves all three R3 outfit materials, including their original references", () => {
    const outfit = new TransformNode("PLAYER_TRAVEL_OUTFIT", scene);
    outfit.parent = root;
    const parts = ["UPPER", "LOWER", "ACCENT"].map((name, index) => {
      const material = new PBRMaterial("PLAYER_OUTFIT_" + name, scene);
      return { material, mesh: part("PLAYER_TRAVEL_OUTFIT_primitive" + index, material, outfit) };
    });
    root.metadata = { assetStatus: "DEV_REVIEW_CANDIDATE", formalAssetReady: false };
    const report = controller.apply(root, { ...defaultAvatar("female"), outfitId: "street_layer" });
    for (const { mesh, material } of parts) {
      expect(mesh.material).toBe(material);
      expect(albedo(mesh)).toBe("#FFFFFF");
    }
    expect(report.changedMeshes).toEqual([]);
    expect(root.metadata).toMatchObject({ formalAssetReady: false, eyeShapeApplied: false });
  });

  it("isolates a shared MultiMaterial and keeps the jacket binding on subsequent edits", () => {
    const material = new MultiMaterial("outfit", scene);
    const jacket = new StandardMaterial("PLAYER_JACKET_DARK_NAVY", scene);
    const trousers = new StandardMaterial("PLAYER_TROUSERS_CHARCOAL", scene);
    material.subMaterials = [jacket, null, trousers];
    const own = part("PLAYER_TRAVEL_OUTFIT", material);
    const peer = part("other_player", material);
    controller.apply(root, defaultAvatar());
    const copy = own.material as MultiMaterial;
    expect(copy).not.toBe(material);
    expect(peer.material).toBe(material);
    expect((copy.subMaterials[0] as StandardMaterial).diffuseColor.toHexString()).toBe("#315F87");
    controller.apply(root, { ...defaultAvatar(), outfitId: "street_layer" });
    expect((copy.subMaterials[0] as StandardMaterial).diffuseColor.toHexString()).toBe("#2E746D");
    expect(jacket.diffuseColor.toHexString()).toBe("#FFFFFF");
    expect(trousers.diffuseColor.toHexString()).toBe("#FFFFFF");
    expect(copy.subMaterials[1]).toBeNull();
  });

  it("resets a missing eye selection without claiming a face or eye morph or disturbing expressions", () => {
    const eyes = part("PLAYER_EYES", null);
    const skin = part("PLAYER_SKIN", null);
    const round = new MorphTarget("EYE_ROUND", 0, scene);
    round.setPositions([0, 1, 0]);
    const expression = new MorphTarget("FACE_SMILE", .4, scene);
    expression.setPositions([1, 0, 0]);
    eyes.morphTargetManager = new MorphTargetManager(scene);
    eyes.morphTargetManager.addTarget(round);
    skin.morphTargetManager = new MorphTargetManager(scene);
    skin.morphTargetManager.addTarget(expression);
    controller.apply(root, { ...defaultAvatar(), eyeShape: "round" });
    expect(round.influence).toBe(1);
    eyes.scaling.set(2, 3, 4);
    controller.apply(root, { ...defaultAvatar(), faceId: "male_face_b", eyeShape: "soft" });
    expect(root.metadata).toMatchObject({ eyeShapeApplied: false, faceBMorphApplied: false });
    expect(round.influence).toBe(0);
    expect(expression.influence).toBe(.4);
    expect(eyes.scaling.asArray()).toEqual([2, 3, 4]);
  });
});
