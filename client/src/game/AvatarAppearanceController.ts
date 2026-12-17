/** R3 appearance binding: authored GLB geometry plus morph/material controls only. */
import { tintAvatarMeshes } from "./AvatarAppearanceMaterials";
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

// Babylon creates a semantic TransformNode for a multi-primitive glTF mesh.
// Bind only its own render children, never a similarly named mesh elsewhere.
const boundMeshes = (meshes: AbstractMesh[], name: string): AbstractMesh[] =>
  meshes.filter(mesh => mesh.name === name ||
    (mesh.parent?.name === name && mesh.name.replace(/_primitive\d+$/, "") === name));

const named = (root: TransformNode, names: string[]): AbstractMesh | null => {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  return root.getChildMeshes(false).find((mesh) => wanted.has(mesh.name.toLowerCase())) ?? null;
};
const allNamed = (root: TransformNode, predicate: (name: string) => boolean): AbstractMesh[] => root.getChildMeshes(false).filter((mesh) => predicate(mesh.name.toLowerCase()));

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

const EYE_MORPH_NAMES: Record<AvatarDescriptor["eyeShape"], string> = {
  almond: "EYE_ALMOND",
  round: "EYE_ROUND",
  soft: "EYE_SOFT",
};

// Only the requested, position-bearing target counts as applied. Clear a
// previous choice when switching to an unavailable shape, leaving expressions
// and unrelated facial animation channels alone.
const applyMorph = (mesh: AbstractMesh, names: readonly string[], requested: string | null): boolean => {
  let manager = mesh.morphTargetManager;
  if (!manager) return false;
  const indices: number[] = [];
  for (let index = 0; index < manager.numTargets; index++) {
    if (names.includes(manager.getTarget(index).name.trim().toUpperCase())) indices.push(index);
  }
  if (!indices.length) return false;

  // Mesh.clone shares its manager. Keep the private weights alive for as long
  // as the actual mesh, including when a template is mounted by a new player.
  if (mesh.getScene().meshes.some(other => other !== mesh && other.morphTargetManager === manager)) {
    const copy = manager.clone();
    mesh.morphTargetManager = copy;
    mesh.onDisposeObservable.addOnce(() => copy.dispose());
    manager = copy;
  }

  let applied = false;
  for (const index of indices) {
    const target = manager.getTarget(index);
    const matches = target.name.trim().toUpperCase() === requested &&
      manager.supportsPositions && target.hasPositions && target.vertexCount > 0;
    target.influence = matches ? 1 : 0;
    applied ||= matches;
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
    const touch = (mesh: AbstractMesh): void => {
      if (!changedMeshes.includes(mesh.name)) changedMeshes.push(mesh.name);
    };
    const meshes = root.getChildMeshes(false);
    const authoredPlayer = root.name.includes("formal") || meshes.some(mesh => mesh.name.startsWith("PLAYER_"));

    if (!authoredPlayer) {
      const report = this.applyProxyAppearance(root, avatar, signature, changedMeshes);
      root.metadata = { ...(root.metadata || {}), ...report.metadata };
      return { signature, changedMeshes, addedAttachments: [], formalBasePreserved: false, rigBindings: [] };
    }

    const names = FORMAL_PLAYER_APPEARANCE_BINDINGS.meshes;
    const skin = boundMeshes(meshes, names.skin);
    const eyes = boundMeshes(meshes, names.eyes);
    const hair = boundMeshes(meshes, names.hair);
    const shoes = boundMeshes(meshes, names.shoes);
    const skinScales = skin.map(mesh => mesh.scaling.clone());
    const outfitColor = (avatar.gender === "female" ? FEMALE_OUTFIT_COLORS : OUTFIT_COLORS)[avatar.outfitId];

    tintAvatarMeshes(skin, SKIN_COLORS[avatar.skinTone]).forEach(touch);
    tintAvatarMeshes(hair, HAIR_COLORS[avatar.hairColor]).forEach(touch);
    tintAvatarMeshes([...boundMeshes(meshes, names.brows), ...boundMeshes(meshes, names.eyelashes)],
      HAIR_COLORS[avatar.hairColor]).forEach(touch);
    tintAvatarMeshes(boundMeshes(meshes, names.outfit), outfitColor, true).forEach(touch);
    tintAvatarMeshes(shoes, SHOE_COLORS[avatar.shoeId]).forEach(touch);

    // Skinned eyes and the face share the body origin. Never scale them or
    // substitute geometry when the requested morph is unavailable.
    const faceTarget = avatar.faceId.endsWith("_b") ? "FACE_B" : null;
    const morphedSkin = skin.filter(mesh => applyMorph(mesh, ["FACE_B"], faceTarget));
    morphedSkin.forEach(touch);
    // Restore this frame's authored transform after Babylon updates the morph
    // buffers. A cached scale from an earlier pose can be stale on remount.
    skin.forEach((mesh, index) => mesh.scaling.copyFrom(skinScales[index]));
    const eyeTargets = Object.values(EYE_MORPH_NAMES);
    const morphedEyes = eyes.filter(mesh => applyMorph(mesh, eyeTargets, EYE_MORPH_NAMES[avatar.eyeShape]));
    morphedEyes.forEach(touch);

    for (const strap of boundMeshes(meshes, names.strap)) {
      strap.isVisible = signature.passportStrap;
      touch(strap);
    }
    const shoeScale = avatar.shoeId === "travel_boot" ? { x: 1, y: 1.04, z: 1.02 } : avatar.shoeId === "smart_loafer" ? { x: 1, y: .94, z: .96 } : { x: 1.03, y: 1, z: 1.02 };
    for (const shoe of shoes) {
      // All R3 outfits have one skinned shoe. Its pivot is at ground level,
      // so scaling the mesh also moves the ankle away from the leg.
      if (shoe.metadata?.assetStatus !== "DEV_REVIEW_CANDIDATE") scaleFromBase(shoe, shoeScale);
      touch(shoe);
    }
    for (const mesh of hair) { mesh.isVisible = true; touch(mesh); }
    const nodes = new Set(root.getChildTransformNodes(false).map(node => node.name));
    const rigBindings = Object.values(FORMAL_PLAYER_APPEARANCE_BINDINGS.bones).filter(name => nodes.has(name));
    const playerSkinScalePreserved = skin.length > 0 && skin.every((mesh, index) => mesh.scaling.equals(skinScales[index]));
    root.metadata = {
      ...(root.metadata || {}),
      avatarAppearance: signature,
      avatarAppearanceKey: appearanceKey(avatar),
      appearanceController: "R3_AUTHORED_MORPH_MATERIAL",
      formalPlayerRigBindings: rigBindings,
      playerSkinFaceScaleApplied: false,
      playerSkinScalePreserved,
      faceBMorphApplied: morphedSkin.length > 0,
      eyeShapeApplied: morphedEyes.length > 0,
      modularAppearanceStatus: "AUTHORED_GLTF_GEOMETRY_ONLY",
    };
    return { signature, changedMeshes, addedAttachments: [], formalBasePreserved: true, rigBindings };
  }

  dispose(): void {}

  private applyProxyAppearance(root: TransformNode, avatar: AvatarDescriptor, signature: AvatarAppearanceSignature, changedMeshes: string[]): { metadata: Record<string, unknown> } {
    const touch = (mesh: AbstractMesh | null, changed = true): void => { if (mesh && changed && !changedMeshes.includes(mesh.name)) changedMeshes.push(mesh.name); };
    const skinMeshes = allNamed(root, name => /^traveler_(skin|head|hand|neck|nose)(_|$)/.test(name));
    const head = named(root, ["traveler_head"]);
    const eyes = allNamed(root, (name) => name.includes("traveler_eye"));
    const hair = named(root, ["traveler_hair"]);
    const outfit = allNamed(root, name => /^traveler_(outfit|torso|arm)(_|$)/.test(name));
    const shoes = allNamed(root, (name) => name.includes("traveler_shoe") || name.includes("traveler_foot"));
    const strap = named(root, ["traveler_passport_strap"]);
    tintAvatarMeshes(skinMeshes, SKIN_COLORS[avatar.skinTone]).forEach(mesh => touch(mesh));
    if (hair) tintAvatarMeshes([hair], HAIR_COLORS[avatar.hairColor]).forEach(mesh => touch(mesh));
    tintAvatarMeshes(outfit, OUTFIT_COLORS[avatar.outfitId]).forEach(mesh => touch(mesh));
    tintAvatarMeshes(shoes, SHOE_COLORS[avatar.shoeId]).forEach(mesh => touch(mesh));
    if (strap) { strap.isVisible = signature.passportStrap; touch(strap); }
    scaleFromBase(head, avatar.faceId.endsWith("_b") ? { x: 1.1, y: .92, z: 1.03 } : { x: 1, y: 1, z: 1 }); touch(head);
    const eyeScale = avatar.eyeShape === "round" ? { x: 1.16, y: 1.16, z: 1 } : avatar.eyeShape === "soft" ? { x: 1.02, y: .9, z: 1 } : { x: .88, y: .9, z: 1 };
    eyes.forEach((mesh) => { scaleFromBase(mesh, eyeScale); touch(mesh); });
    scaleFromBase(hair, avatar.hairId === "soft_bob" ? { x: 1.18, y: 1.08, z: 1.08 } : avatar.hairId === "tied_back" ? { x: .9, y: 1.12, z: .94 } : avatar.hairId === "side_part" ? { x: 1.07, y: .98, z: 1.02 } : { x: 1, y: 1, z: 1 }); touch(hair);
    return { metadata: { avatarAppearance: signature, avatarAppearanceKey: appearanceKey(avatar), appearanceController: "R2_1_PROXY_PREVIEW", playerSkinFaceScaleApplied: false } };
  }
}

export const avatarAppearanceKey = appearanceKey;
