import type { Material } from "@babylonjs/core/Materials/material";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

type AvatarMaterial = Material & {
  albedoColor?: Color3;
  diffuseColor?: Color3;
  emissiveColor?: Color3;
  albedoTexture?: { level: number } | null;
  subMaterials?: Array<AvatarMaterial | null>;
};

// A mesh clone can share either the whole material or individual MultiMaterial
// slots. Only split resources that are also used outside this colour channel.
function sharedMaterials(meshes: AbstractMesh[]): Set<AvatarMaterial> {
  const shared = new Set<AvatarMaterial>();
  const candidates = new Set<AvatarMaterial>();
  const collect = (material: AvatarMaterial | null, own: boolean): void => {
    if (!material) return;
    if (own) candidates.add(material);
    else if (candidates.has(material)) shared.add(material);
    material.subMaterials?.forEach(child => collect(child, own));
  };
  for (const mesh of meshes) collect(mesh.material, true);
  for (const other of meshes[0].getScene().meshes) {
    if (!meshes.includes(other)) collect(other.material, false);
  }
  return shared;
}

/** Apply colours to the bound meshes, preserving authored R3 outfit palettes. */
export function tintAvatarMeshes(meshes: AbstractMesh[], hex: string, jacketOnly = false): AbstractMesh[] {
  if (!meshes.length) return [];
  const color = Color3.FromHexString(hex);
  const shared = sharedMaterials(meshes);
  const copies = new Map<AvatarMaterial, AvatarMaterial>();
  const writable = (material: AvatarMaterial): AvatarMaterial | null => {
    if (!shared.has(material)) return material;
    const existing = copies.get(material);
    if (existing) return existing;
    // Keep semantic material names so later descriptor changes still bind.
    const copy = material.clone(material.name);
    if (!copy || copy === material) return null;
    copies.set(material, copy);
    return copy;
  };

  const apply = (material: AvatarMaterial | null, singleOutfit: boolean): AvatarMaterial | null => {
    if (!material) return null;
    if (material.subMaterials) {
      const slots = material.subMaterials.map(child => apply(child, false));
      if (!slots.some(Boolean)) return null;
      const parent = writable(material);
      if (!parent?.subMaterials) return null;
      parent.subMaterials = slots.map((child, index) => child ?? material.subMaterials![index]);
      return parent;
    }
    if (jacketOnly && !/^PLAYER_JACKET(?:_|$)/i.test(material.name) &&
        !(singleOutfit && /^PLAYER_TRAVEL_OUTFIT(?:_material)?$/i.test(material.name))) return null;
    if (!material.albedoColor && !material.diffuseColor) return null;
    const target = writable(material);
    if (!target) return null;
    // Babylon multiplies albedo by texture.level. Keep the jacket's original
    // 0.38 factor local to the material instead of writing a shared texture.
    const level = jacketOnly && target.albedoTexture?.level;
    if (target.albedoColor) {
      target.albedoColor = level ? color.scale(.38 / level) : color.clone();
      // R3 hair and shoe textures are already nearly black. Compensate their
      // baked tint in linear light, leaving the alpha, UVs and shared textures intact.
      if (target.albedoTexture && meshes.every(m => m.metadata?.assetStatus === "DEV_REVIEW_CANDIDATE")) {
        if (target.name === "PLAYER_HAIR_NATURAL_BASE") {
          target.albedoColor = color.toLinearSpace().multiply(new Color3(44, 88, 140));
        }
        if (target.name === "PLAYER_SNEAKERS_PBR") {
          target.albedoColor = color.toLinearSpace().scale(18);
        }
      }
    }
    else if (target.diffuseColor) target.diffuseColor = color.clone();
    if (jacketOnly && target.emissiveColor) target.emissiveColor = color.scale(.16);
    return target;
  };

  return meshes.filter(mesh => {
    const material = apply(mesh.material, mesh.name === "PLAYER_TRAVEL_OUTFIT");
    if (!material) return false;
    if (mesh.material !== material) mesh.material = material;
    return mesh.material === material;
  });
}
