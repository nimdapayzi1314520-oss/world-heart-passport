/** R3 appearance binding: authored GLB geometry plus morph/material controls only. */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { AvatarDescriptor } from "./AvatarDescriptor";

export type AvatarAppearanceSignature = {
  gender: AvatarDescriptor["gender"];
  faceId: AvatarDescriptor["faceId"];
  skinTone: AvatarDescriptor["skinTone"];
  eyeShape: AvatarDescriptor["eyeShape"];
  hairId: AvatarDescriptor["hairId"];
  hairColor: AvatarDescriptor["hairColor"];
  outfitId: AvatarDescriptor["outfitId"];
  shoeId: AvatarDescriptor["shoeId"];
  passportStrap: boolean;
};

export type AvatarAppearanceReport = {
  signature: AvatarAppearanceSignature;
  changedMeshes: string[];
  addedAttachments: string[];
  formalBasePreserved: boolean;
  rigBindings: string[];
};

/** Exact names shared by the Formal player and every R3 authored candidate. */
export const FORMAL_PLAYER_APPEARANCE_BINDINGS = {
  meshes: {
    brows: "PLAYER_BROWS",
    eyelashes: "PLAYER_EYELASHES",
    eyes: "PLAYER_EYES",
    hair: "PLAYER_HAIR",
    skin: "PLAYER_SKIN",
    shoes: "PLAYER_SNEAKERS",
    outfit: "PLAYER_TRAVEL_OUTFIT",
    strap: "PLAYER_TRAVEL_STRAP",
  },
  bones: {
    head: "Head",
    neck: "neck_01",
    chest: "spine_03",
    torso: "spine_02",
    pelvis: "pelvis",
    leftCalf: "calf_l",
    rightCalf: "calf_r",
    leftFoot: "foot_l",
    rightFoot: "foot_r",
  },
} as const;

const SKIN_COLORS: Record<AvatarDescriptor["skinTone"], string> = { light: "#D9A98D", medium: "#A56E57", deep: "#73483B" };
const HAIR_COLORS: Record<AvatarDescriptor["hairColor"], string> = { black: "#1C2023", brown: "#4A3025", dark_ash: "#3C4147", blonde: "#9B7B4F" };
const OUTFIT_COLORS: Record<AvatarDescriptor["outfitId"], string> = { travel_denim: "#315F87", smart_casual: "#9A653F", street_layer: "#2E746D" };
const FEMALE_OUTFIT_COLORS: Record<AvatarDescriptor["outfitId"], string> = { travel_denim: "#3E6380", smart_casual: "#704939", street_layer: "#2F6862" };
const SHOE_COLORS: Record<AvatarDescriptor["shoeId"], string> = { travel_boot: "#382B25", smart_loafer: "#171B20", street_sneaker: "#D4D3CB" };

type TintableMaterial = {
  name?: string;
  albedoColor?: Color3;
  diffuseColor?: Color3;
  emissiveColor?: Color3;
  albedoTexture?: { level: number } | null;
  subMaterials?: Array<TintableMaterial | null>;
};

const exactMesh = (root: TransformNode, name: string): AbstractMesh | null => root.getChildMeshes(false).find((mesh) => mesh.name === name) ?? null;
const exactNode = (root: TransformNode, name: string): TransformNode | null => root.getChildTransformNodes(false).find((node) => node.name === name) ?? null;
const named = (root: TransformNode, names: string[]): AbstractMesh | null => {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  return root.getChildMeshes(false).find((mesh) => wanted.has(mesh.name.toLowerCase())) ?? null;
};
const allNamed = (root: TransformNode, predicate: (name: string) => boolean): AbstractMesh[] => root.getChildMeshes(false).filter((mesh) => predicate(mesh.name.toLowerCase()));

const tintMaterial = (material: TintableMaterial | null | undefined, color: Color3): boolean => {
  if (!material) return false;
  let changed = false;
  if (material.albedoColor) { material.albedoColor = color.clone(); changed = true; }
  else if (material.diffuseColor) { material.diffuseColor = color.clone(); changed = true; }
  material.subMaterials?.forEach((child) => { changed = tintMaterial(child, color) || changed; });
  return changed;
};

const setMaterialColor = (mesh: AbstractMesh | null, color: string): boolean => tintMaterial(mesh?.material as TintableMaterial | null, Color3.FromHexString(color));
const styleOutfitMaterial = (mesh: AbstractMesh | null, color: string): boolean => {
  const value = Color3.FromHexString(color);
  let changed = false;
  const apply = (material: TintableMaterial | null | undefined): void => {
    if (!material) return;
    const name = material.name ?? "";
    // R3 outfit variants already carry authored upper/lower/accent palettes.
    // Preserve those materials; only tint the legacy Formal jacket fallback.
    if (/PLAYER_OUTFIT_(UPPER|LOWER|ACCENT)/i.test(name)) return;
    const knownFormalPart = /PLAYER_(JACKET|INNER|TROUSERS)/i.test(name);
    const target = /PLAYER_JACKET/i.test(name) || (!knownFormalPart && !material.subMaterials?.length);
    if (target) {
      if (material.albedoColor) { material.albedoColor = value.clone(); changed = true; }
      else if (material.diffuseColor) { material.diffuseColor = value.clone(); changed = true; }
      if (material.emissiveColor) material.emissiveColor = value.scale(.16);
      if (material.albedoTexture) material.albedoTexture.level = .38;
    }
    material.subMaterials?.forEach(apply);
  };
  apply(mesh?.material as TintableMaterial | null);
  return changed;
};

type Vector3Like = { x: number; y: number; z: number };
const rememberScale = (mesh: AbstractMesh): Vector3Like => {
  const metadata = (mesh.metadata || {}) as Record<string, unknown>;
  const stored = metadata.whpAvatarBaseScale as Vector3Like | undefined;
  if (stored) return stored;
  const base = { x: mesh.scaling.x, y: mesh.scaling.y, z: mesh.scaling.z };
  mesh.metadata = { ...metadata, whpAvatarBaseScale: base };
  return base;
};
const scaleFromBase = (mesh: AbstractMesh | null, scale: Partial<Vector3Like>): boolean => {
  if (!mesh) return false;
  const base = rememberScale(mesh);
  mesh.scaling.set(base.x * (scale.x ?? 1), base.y * (scale.y ?? 1), base.z * (scale.z ?? 1));
  return true;
};

const applyFaceMorph = (skin: AbstractMesh | null, faceId: string): boolean => {
  const manager = skin?.morphTargetManager;
  if (!manager) return false;
  let foundFaceB = false;
  for (let index = 0; index < manager.numTargets; index += 1) {
    const target = manager.getTarget(index);
    if (!target) continue;
    const name = target.name.trim().toUpperCase();
    if (name === "FACE_B") {
      target.influence = faceId.endsWith("_b") ? 1 : 0;
      foundFaceB = true;
    } else if (name.startsWith("FACE_")) {
      target.influence = 0;
    }
  }
  return foundFaceB;
};

const EYE_MORPH_NAMES: Record<AvatarDescriptor["eyeShape"], string> = {
  almond: "EYE_ALMOND",
  round: "EYE_ROUND",
  soft: "EYE_SOFT",
};

/**
 * Eye changes must be authored on the eye rig itself. Scaling a skinned eye
 * mesh in isolation moves it away from the face during animation, which was
 * the source of the old floating-eye failure. Candidates without these
 * explicit morphs remain on their authored default and report that fact.
 */
const applyEyeMorph = (eyes: AbstractMesh | null, eyeShape: AvatarDescriptor["eyeShape"]): boolean => {
  const manager = eyes?.morphTargetManager;
  if (!manager) return false;
  let applied = false;
  for (let index = 0; index < manager.numTargets; index += 1) {
    const target = manager.getTarget(index);
    if (!target) continue;
    const name = target.name.trim().toUpperCase();
    if (name === "EYE_ALMOND" || name === "EYE_ROUND" || name === "EYE_SOFT") {
      target.influence = name === EYE_MORPH_NAMES[eyeShape] ? 1 : 0;
      applied = true;
    }
  }
  return applied;
};

const appearanceKey = (avatar: AvatarDescriptor): string => JSON.stringify({
  gender: avatar.gender,
  faceId: avatar.faceId,
  skinTone: avatar.skinTone,
  eyeShape: avatar.eyeShape,
  hairId: avatar.hairId,
  hairColor: avatar.hairColor,
  outfitId: avatar.outfitId,
  shoeId: avatar.shoeId,
  passportStrap: avatar.accessories.includes("passport_strap"),
});

export class AvatarAppearanceController {
  constructor(_scene: Scene) {}

  apply(root: TransformNode, avatar: AvatarDescriptor): AvatarAppearanceReport {
    const signature: AvatarAppearanceSignature = {
      gender: avatar.gender,
      faceId: avatar.faceId,
      skinTone: avatar.skinTone,
      eyeShape: avatar.eyeShape,
      hairId: avatar.hairId,
      hairColor: avatar.hairColor,
      outfitId: avatar.outfitId,
      shoeId: avatar.shoeId,
      passportStrap: avatar.accessories.includes("passport_strap"),
    };
    const changedMeshes: string[] = [];
    const touch = (mesh: AbstractMesh | null, changed = true): void => { if (mesh && changed && !changedMeshes.includes(mesh.name)) changedMeshes.push(mesh.name); };
    const authoredPlayer = root.name.includes("formal") || root.getChildMeshes(false).some((mesh) => mesh.name.startsWith("PLAYER_"));

    if (!authoredPlayer) {
      const report = this.applyProxyAppearance(root, avatar, signature, changedMeshes);
      root.metadata = { ...(root.metadata || {}), ...report.metadata };
      return { signature, changedMeshes, addedAttachments: [], formalBasePreserved: false, rigBindings: [] };
    }

    const skin = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.skin);
    const brows = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.brows);
    const eyelashes = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.eyelashes);
    const eyes = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.eyes);
    const hair = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.hair);
    const outfit = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.outfit);
    const shoes = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.shoes);
    const strap = exactMesh(root, FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes.strap);

    if (setMaterialColor(skin, SKIN_COLORS[avatar.skinTone])) touch(skin);
    if (applyFaceMorph(skin, avatar.faceId)) touch(skin);
    const eyeShapeApplied = applyEyeMorph(eyes, avatar.eyeShape);
    if (eyeShapeApplied) touch(eyes);
    if (setMaterialColor(brows, HAIR_COLORS[avatar.hairColor])) touch(brows);
    if (setMaterialColor(eyelashes, HAIR_COLORS[avatar.hairColor])) touch(eyelashes);
    if (setMaterialColor(hair, HAIR_COLORS[avatar.hairColor])) touch(hair);
    const outfitColor = (avatar.gender === "female" ? FEMALE_OUTFIT_COLORS : OUTFIT_COLORS)[avatar.outfitId];
    if (styleOutfitMaterial(outfit, outfitColor)) touch(outfit);
    if (setMaterialColor(shoes, SHOE_COLORS[avatar.shoeId])) touch(shoes);
    if (strap) { strap.isVisible = signature.passportStrap; touch(strap); }

    const authoredMeshes = [skin, brows, eyelashes, eyes, hair, outfit, shoes];
    const scalesBefore = new Map(authoredMeshes.filter((mesh): mesh is AbstractMesh => Boolean(mesh)).map((mesh) => [mesh, { x: mesh.scaling.x, y: mesh.scaling.y, z: mesh.scaling.z }]));
    authoredMeshes.forEach((mesh) => {
      if (!mesh) return;
      const base = rememberScale(mesh);
      mesh.scaling.set(base.x, base.y, base.z);
    });
    // This skinned mesh is authored around the body origin, not each eye.
    // Scaling it displaces the eyes relative to the face and its animation.
    // Keep the authored scale until matched eye/eyelid morphs are supplied.
    const shoeScale = avatar.shoeId === "travel_boot" ? { x: 1, y: 1.04, z: 1.02 } : avatar.shoeId === "smart_loafer" ? { x: 1, y: .94, z: .96 } : { x: 1.03, y: 1, z: 1.02 };
    if (scaleFromBase(shoes, shoeScale)) touch(shoes);
    if (hair) { hair.isVisible = true; touch(hair); }
    const rigNodes = Object.values(FORMAL_PLAYER_APPEARANCE_BINDINGS.bones)
      .map((name) => exactNode(root, name))
      .filter((node): node is TransformNode => Boolean(node));
    const playerSkinScalePreserved = Boolean(skin && scalesBefore.has(skin) && skin.scaling.x === scalesBefore.get(skin)?.x && skin.scaling.y === scalesBefore.get(skin)?.y && skin.scaling.z === scalesBefore.get(skin)?.z);
    root.metadata = {
      ...(root.metadata || {}),
      avatarAppearance: signature,
      avatarAppearanceKey: appearanceKey(avatar),
      appearanceController: "R3_AUTHORED_MORPH_MATERIAL",
      formalPlayerRigBindings: rigNodes.map((node) => node.name),
      playerSkinFaceScaleApplied: false,
      playerSkinScalePreserved,
      faceBMorphApplied: avatar.faceId.endsWith("_b") && Boolean(skin?.morphTargetManager),
      eyeShapeApplied,
      modularAppearanceStatus: "AUTHORED_GLTF_GEOMETRY_ONLY",
    };
    return { signature, changedMeshes, addedAttachments: [], formalBasePreserved: true, rigBindings: rigNodes.map((node) => node.name) };
  }

  dispose(): void {}

  private applyProxyAppearance(root: TransformNode, avatar: AvatarDescriptor, signature: AvatarAppearanceSignature, changedMeshes: string[]): { metadata: Record<string, unknown> } {
    const touch = (mesh: AbstractMesh | null, changed = true): void => { if (mesh && changed && !changedMeshes.includes(mesh.name)) changedMeshes.push(mesh.name); };
    const skinMeshes = allNamed(root, (name) => name.includes("traveler_skin") || name.includes("traveler_head") || name.includes("traveler_hand"));
    const head = named(root, ["traveler_head"]);
    const eyes = allNamed(root, (name) => name.includes("traveler_eye"));
    const hair = named(root, ["traveler_hair"]);
    const outfit = named(root, ["traveler_outfit", "traveler_torso"]);
    const shoes = allNamed(root, (name) => name.includes("traveler_shoe") || name.includes("traveler_foot"));
    const strap = named(root, ["traveler_passport_strap"]);
    skinMeshes.forEach((mesh) => { if (setMaterialColor(mesh, SKIN_COLORS[avatar.skinTone])) touch(mesh); });
    if (setMaterialColor(hair, HAIR_COLORS[avatar.hairColor])) touch(hair);
    if (setMaterialColor(outfit, OUTFIT_COLORS[avatar.outfitId])) touch(outfit);
    shoes.forEach((mesh) => { if (setMaterialColor(mesh, SHOE_COLORS[avatar.shoeId])) touch(mesh); });
    if (strap) { strap.isVisible = signature.passportStrap; touch(strap); }
    scaleFromBase(head, avatar.faceId.endsWith("_b") ? { x: 1.1, y: .92, z: 1.03 } : { x: 1, y: 1, z: 1 }); touch(head);
    const eyeScale = avatar.eyeShape === "round" ? { x: 1.16, y: 1.16, z: 1 } : avatar.eyeShape === "soft" ? { x: 1.02, y: .9, z: 1 } : { x: .88, y: .9, z: 1 };
    eyes.forEach((mesh) => { scaleFromBase(mesh, eyeScale); touch(mesh); });
    scaleFromBase(hair, avatar.hairId === "soft_bob" ? { x: 1.18, y: 1.08, z: 1.08 } : avatar.hairId === "tied_back" ? { x: .9, y: 1.12, z: .94 } : avatar.hairId === "side_part" ? { x: 1.07, y: .98, z: 1.02 } : { x: 1, y: 1, z: 1 }); touch(hair);
    return { metadata: { avatarAppearance: signature, avatarAppearanceKey: appearanceKey(avatar), appearanceController: "R2_1_PROXY_PREVIEW", playerSkinFaceScaleApplied: false } };
  }
}

export const avatarAppearanceKey = appearanceKey;
