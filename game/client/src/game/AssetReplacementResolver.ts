/** M3.0：统一正式替换槽；缺少文件时只返回DEV_PROXY/MISSING_FORMAL元数据，不伪造最终资产。 */
import { FORMAL_3D_CONTRACTS, type SemanticNodeMap } from "./assets/formal3DContract";
import { DAY1_FORMAL_SCENE_CONTRACTS, flattenedDay1SceneSemanticNodes } from "./assets/day1ReleaseAssetContract";
import { resolveRuntimeAssetUrl } from "./assets/formalAssetRuntime";

export type FormalAssetKind = "scene" | "character" | "prop";
export type FormalAssetSlot = {
  id: string;
  formalPath: string;
  fallbackStatus: "DEV_PROXY" | "MISSING_FORMAL";
  expectedFormat: "glb" | "audio" | "texture";
  kind: FormalAssetKind;
  minimumMeshCount: number;
  requiredAnimationGroups?: string[];
  semanticNodes?: SemanticNodeMap;
  requireTextures?: boolean;
  boundingDiagonalRange?: { min: number; max: number };
  requiredRootScaleRange?: { min: number; max: number };
  requiredUpDot?: number;
  requiredForwardDot?: number;
};
const DAY1_FORMAL_SCENE_SLOTS: FormalAssetSlot[] = DAY1_FORMAL_SCENE_CONTRACTS.map((asset) => ({
  id: asset.id,
  formalPath: resolveRuntimeAssetUrl(asset.path),
  fallbackStatus: "DEV_PROXY",
  expectedFormat: "glb",
  kind: "scene",
  minimumMeshCount: asset.minimumMeshCount,
  semanticNodes: flattenedDay1SceneSemanticNodes(asset),
  requireTextures: asset.requireTextures,
  boundingDiagonalRange: asset.boundingDiagonalRange,
  requiredRootScaleRange: asset.rootScaleRange,
  requiredUpDot: .98,
  requiredForwardDot: .98,
}));
const LEGACY_FORMAL_ASSET_SLOTS: FormalAssetSlot[] = [
  { id: "npc_archetypes", formalPath: resolveRuntimeAssetUrl("assets/3d/characters/npc_archetypes.glb"), fallbackStatus: "MISSING_FORMAL", expectedFormat: "glb", kind: "character", minimumMeshCount: 1, requiredAnimationGroups: ["Idle", "Walk"] },
  { id: "passport", formalPath: resolveRuntimeAssetUrl("assets/3d/props/passport.glb"), fallbackStatus: "MISSING_FORMAL", expectedFormat: "glb", kind: "prop", minimumMeshCount: 1 },
  { id: "globe", formalPath: resolveRuntimeAssetUrl("assets/3d/props/globe.glb"), fallbackStatus: "MISSING_FORMAL", expectedFormat: "glb", kind: "prop", minimumMeshCount: 1 },
  { id: "day1_hotel_props", formalPath: resolveRuntimeAssetUrl("assets/3d/props/day1_hotel_props.glb"), fallbackStatus: "MISSING_FORMAL", expectedFormat: "glb", kind: "prop", minimumMeshCount: 1 },
];
const M35_FORMAL_ASSET_SLOTS: FormalAssetSlot[] = FORMAL_3D_CONTRACTS.map((asset) => ({
  id: asset.id,
  formalPath: resolveRuntimeAssetUrl(asset.path),
  fallbackStatus: "DEV_PROXY",
  expectedFormat: "glb",
  kind: asset.type === "environment" ? "scene" : "character",
  minimumMeshCount: 1,
  requiredAnimationGroups: asset.requiredAnimations,
  semanticNodes: asset.semanticNodes,
  requireTextures: asset.requireTextures,
  boundingDiagonalRange: asset.boundingDiagonalRange,
  requiredRootScaleRange: asset.rootScaleRange,
  requiredUpDot: .98,
  requiredForwardDot: .98,
}));
export const FORMAL_ASSET_SLOTS: FormalAssetSlot[] = [...DAY1_FORMAL_SCENE_SLOTS, ...LEGACY_FORMAL_ASSET_SLOTS, ...M35_FORMAL_ASSET_SLOTS];
export const findFormalAssetSlot = (id: string): FormalAssetSlot | undefined => FORMAL_ASSET_SLOTS.find((slot) => slot.id === id);
