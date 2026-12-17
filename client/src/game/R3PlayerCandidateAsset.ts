/** Development-only R3 player candidate intake. It can be playable without becoming Formal. */
import { dayOnePreview } from "./DayOnePreview";
import { fitCandidateBob } from "./CandidateBobFringe";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { AvatarDescriptor } from "./AvatarDescriptor";
import { normalizeAvatar } from "./AvatarDescriptor";
import { fetchCloudVariant } from "./assets/r3CandidateCloud";
import { isHtmlFallbackResponse } from "./FormalAssetLoader";
import { loadFormalPlayerAsset, type FormalPlayerLoadResult } from "./FormalPlayerAsset";

export const R3_PLAYER_ROOT = "M3_5_PLAYER_ROOT";
export const R3_PLAYER_REQUIRED_MESHES = [
  "PLAYER_BROWS",
  "PLAYER_EYELASHES",
  "PLAYER_EYES",
  "PLAYER_HAIR",
  "PLAYER_SKIN",
  "PLAYER_SNEAKERS",
  "PLAYER_TRAVEL_OUTFIT",
  "PLAYER_TRAVEL_STRAP",
] as const;
export const R3_PLAYER_REQUIRED_ACTIONS = ["Idle", "Walk", "Run", "Interact", "Dialogue"] as const;

export type R3PlayerCandidateInspection = {
  nodeNames: string[];
  meshNames: string[];
  animationNames: string[];
  skeletonCount: number;
  boneCount: number;
  skinnedMeshCount: number;
  playerSkinMorphTargetNames: string[];
  rootAssetStatus?: unknown;
  rootFormalAssetReady?: unknown;
};

export const r3PlayerCandidateEnabled = (value: unknown = import.meta.env.VITE_DAY1_DEV_ARTIFACT): boolean => value === "true" || value === "1";

export const r3PlayerCandidatePath = (avatar: AvatarDescriptor): string => {
  const normalized = normalizeAvatar(avatar);
  return `/assets/3d/dev/players/${normalized.gender}/${normalized.hairId}/${normalized.outfitId}.glb`;
};

export const validateR3PlayerCandidate = (candidate: R3PlayerCandidateInspection): string[] => {
  const errors: string[] = [];
  const nodeNames = new Set(candidate.nodeNames);
  const meshNames = new Set(candidate.meshNames);
  if (!nodeNames.has(R3_PLAYER_ROOT)) errors.push(`缺少精确玩家根节点：${R3_PLAYER_ROOT}`);
  // Babylon represents a glTF node with multiple material primitives (the
  // three-part outfit) as one semantic TransformNode plus child render meshes.
  // Preserve the exact semantic name contract without rejecting that valid
  // authored layout.
  const missingMeshes = R3_PLAYER_REQUIRED_MESHES.filter((name) => !meshNames.has(name) && !nodeNames.has(name));
  if (missingMeshes.length) errors.push(`缺少精确玩家网格：${missingMeshes.join("、")}`);
  if (candidate.skeletonCount !== 1) errors.push(`骨骼数量必须为 1（当前 ${candidate.skeletonCount}）`);
  if (candidate.boneCount !== 53) errors.push(`玩家骨架必须为 53 根骨骼（当前 ${candidate.boneCount}）`);
  if (candidate.skinnedMeshCount < 1) errors.push("缺少蒙皮网格");
  const animations = new Set(candidate.animationNames.map((name) => name.trim().toLowerCase()));
  const missingActions = R3_PLAYER_REQUIRED_ACTIONS.filter((name) => !animations.has(name.toLowerCase()));
  if (missingActions.length) errors.push(`缺少动作组：${missingActions.join("、")}`);
  if (candidate.animationNames.length !== R3_PLAYER_REQUIRED_ACTIONS.length || animations.size !== R3_PLAYER_REQUIRED_ACTIONS.length) {
    errors.push(`动作组必须精确为 ${R3_PLAYER_REQUIRED_ACTIONS.length} 个`);
  }
  if (!candidate.playerSkinMorphTargetNames.some((name) => name.trim().toUpperCase() === "FACE_B")) errors.push("PLAYER_SKIN 缺少 FACE_B morph target");
  if (candidate.rootAssetStatus !== "DEV_REVIEW_CANDIDATE") errors.push("候选根节点未声明 DEV_REVIEW_CANDIDATE");
  if (candidate.rootFormalAssetReady !== false) errors.push("开发候选不得声明 formalAssetReady");
  return errors;
};

const rootExtras = (root: TransformNode): Record<string, unknown> => {
  const metadata = root.metadata as { gltf?: { extras?: Record<string, unknown> }; extras?: Record<string, unknown> } | null;
  return metadata?.gltf?.extras ?? metadata?.extras ?? {};
};

const preflightCandidate = async (path: string, signal?: AbortSignal): Promise<boolean> => {
  try {
    const response = await fetch(path, { method: "HEAD", cache: "no-store", signal });
    return response.ok && !isHtmlFallbackResponse(response);
  } catch {
    return false;
  }
};

const loadR3PlayerCandidate = async (scene: Scene, parent: TransformNode, avatar: AvatarDescriptor, signal?: AbortSignal): Promise<FormalPlayerLoadResult> => {
  const path = r3PlayerCandidatePath(avatar);
  const remote = await fetchCloudVariant(path, signal);
  signal?.throwIfAborted();
  if (!remote && !await preflightCandidate(path, signal)) {
    return { status: "failed", readiness: "MISSING", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error: `R3 玩家候选不可用：${path}`, dispose: () => undefined };
  }
  try {
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    signal?.throwIfAborted();
    const imported = await SceneLoader.ImportMeshAsync("", "", remote ?? path, scene, undefined, ".glb");
    const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
    const semanticRoot = importedNodes.find((node) => node.name === R3_PLAYER_ROOT);
    const skin = imported.meshes.find((mesh) => mesh.name === "PLAYER_SKIN");
    const morphManager = skin?.morphTargetManager;
    const extras = semanticRoot ? rootExtras(semanticRoot) : {};
    const inspection: R3PlayerCandidateInspection = {
      nodeNames: importedNodes.map((node) => node.name),
      meshNames: imported.meshes.map((mesh) => mesh.name),
      animationNames: imported.animationGroups.map((group) => group.name),
      skeletonCount: imported.skeletons.length,
      boneCount: imported.skeletons.length === 1 ? imported.skeletons[0].bones.length : imported.skeletons.reduce((sum, skeleton) => sum + skeleton.bones.length, 0),
      skinnedMeshCount: imported.meshes.filter((mesh) => Boolean(mesh.skeleton)).length,
      playerSkinMorphTargetNames: morphManager ? Array.from({ length: morphManager.numTargets }, (_, index) => morphManager.getTarget(index)?.name ?? "") : [],
      rootAssetStatus: extras.assetStatus,
      rootFormalAssetReady: extras.formalAssetReady,
    };
    const errors = validateR3PlayerCandidate(inspection);
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      imported.animationGroups.forEach((group) => group.dispose());
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : importedNodes).forEach((node) => { if (!node.isDisposed()) node.dispose(false, true); });
    };
    if (errors.length || !semanticRoot) {
      dispose();
      return { status: "failed", readiness: "INVALID", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error: `R3 玩家候选验收未通过：${errors.join("；")}`, dispose: () => undefined };
    }

    if (dayOnePreview() && avatar.gender === "female" && avatar.hairId === "soft_bob") {
      const hair = imported.meshes.find(m => m.name === "PLAYER_HAIR");
      try {
        if (hair) fitCandidateBob(hair);
      } catch (error) {
        dispose();
        throw error;
      }
    }
    // Detach the semantic root from Babylon's synthetic glTF root. Dispose any
    // now-empty import wrappers so the template owns exactly one player tree.
    const previousTopLevel = importedNodes.filter((node) => !node.parent);
    semanticRoot.parent = parent;
    previousTopLevel.filter((node) => node !== semanticRoot && !node.isDescendantOf(semanticRoot)).forEach((node) => {
      if (!node.isDisposed()) node.dispose(false, true);
    });
    imported.meshes.forEach((mesh) => {
      mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "DEV_REVIEW_CANDIDATE", playerAssetReady: true, formalAssetReady: false, source: path };
    });
    semanticRoot.metadata = { ...(semanticRoot.metadata || {}), assetStatus: "DEV_REVIEW_CANDIDATE", playerAssetReady: true, formalAssetReady: false, source: path };
    return { status: "loaded", readiness: "READY", playerAssetReady: true, assetStatus: "DEV_REVIEW_CANDIDATE", formalAssetReady: false, animationGroups: imported.animationGroups, dispose };
  } catch (error) {
    return { status: "failed", readiness: "ERROR", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error: error instanceof Error ? error.message : "R3 玩家候选导入失败", dispose: () => undefined };
  }
};

/** Candidate first only in the explicit review build; every failure falls back to the existing Formal loader. */
export const loadPlayerAsset = async (scene: Scene, parent: TransformNode, avatar: AvatarDescriptor, signal?: AbortSignal): Promise<FormalPlayerLoadResult> => {
  if (!r3PlayerCandidateEnabled() && !dayOnePreview()) return loadFormalPlayerAsset(scene, parent);
  const candidate = await loadR3PlayerCandidate(scene, parent, avatar, signal);
  if (candidate.status === "loaded" && candidate.playerAssetReady) return candidate;
  signal?.throwIfAborted();
  console.warn("[R3_PLAYER_CANDIDATE_REJECTED]", candidate.error || candidate.readiness);
  const formal = await loadFormalPlayerAsset(scene, parent);
  if (formal.status === "loaded" && formal.playerAssetReady) return formal;
  return { ...formal, error: [candidate.error, formal.error].filter(Boolean).join("；") || formal.error };
};
