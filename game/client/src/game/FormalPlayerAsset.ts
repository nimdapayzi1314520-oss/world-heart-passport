/** Stage 2: isolated formal-player import. It never promotes a partial or proxy GLB. */
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { findFormalAssetSlot } from "./AssetReplacementResolver";
import { inspectImportedAsset, preflightM35Source, validateFormalAssetCandidate } from "./FormalAssetLoader";
import { formalAssetReadiness, type FormalAssetReadinessState } from "./assets/formalAssetReadiness";
import { FORMAL_3D_BY_ID, resolveSemanticNodeName } from "./assets/formal3DContract";

export type PlayerAssetStatus = "FORMAL_PLAYER" | "DEV_REVIEW_CANDIDATE" | "DEV_PROXY_PLAYER";

export type FormalPlayerLoadResult = {
  status: "loaded" | "failed";
  readiness: FormalAssetReadinessState;
  /** True for any structurally playable player, including a gated review candidate. */
  playerAssetReady: boolean;
  /** Runtime classification. A development candidate must never be reported as Formal. */
  assetStatus: PlayerAssetStatus;
  formalAssetReady: boolean;
  animationGroups: AnimationGroup[];
  error?: string;
  dispose: () => void;
};

const emptyResult = (readiness: FormalAssetReadinessState, error?: string): FormalPlayerLoadResult => ({
  status: "failed", readiness, playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error, dispose: () => undefined,
});

export const loadFormalPlayerAsset = async (scene: Scene, parent: TransformNode): Promise<FormalPlayerLoadResult> => {
  const slot = findFormalAssetSlot("player_rig");
  if (!slot) return emptyResult("ERROR", "player_rig slot is not registered");
  formalAssetReadiness.set("player_rig", { state: "LOADING", detail: "正在读取正式玩家 GLB", detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });
  const source = await preflightM35Source(slot.formalPath);
  if (source.state !== "PASS") {
    formalAssetReadiness.set("player_rig", { state: source.state, detail: source.detail, detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });
    return emptyResult(source.state, source.detail);
  }

  try {
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    const imported = await SceneLoader.ImportMeshAsync("", "", slot.formalPath, scene);
    const candidate = inspectImportedAsset(slot, imported);
    const errors = validateFormalAssetCandidate(slot, candidate);
    const names = [...imported.meshes, ...imported.transformNodes].map((node) => node.name);
    const semanticRootName = resolveSemanticNodeName(FORMAL_3D_BY_ID.player_rig, "root", names);
    const semanticRoot = [...imported.transformNodes, ...imported.meshes].find((node) => node.name === semanticRootName);
    if (!semanticRoot) errors.push("正式玩家语义根节点无法绑定");
    if (names.some((name) => /DEV_PROXY|TOOLCHAIN_TEMPORARY|PLACEHOLDER|PRIMITIVE_HUMANOID/i.test(name))) errors.push("检测到代理或临时测试命名");

    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      imported.animationGroups.forEach((group) => group.dispose());
      semanticRoot?.dispose(false, true);
    };
    if (errors.length || !semanticRoot) {
      imported.animationGroups.forEach((group) => group.dispose());
      imported.meshes.forEach((mesh) => mesh.dispose(false, true));
      imported.transformNodes.forEach((node) => { if (!node.isDisposed()) node.dispose(false, true); });
      const error = `正式玩家验收未通过：${errors.join("；")}`;
      formalAssetReadiness.set("player_rig", { state: "INVALID", detail: error, detectedAnimations: candidate.animationGroupNames, skeleton: candidate.skeletonCount && candidate.skinnedMeshCount ? "PASS" : "FAIL", textures: candidate.missingMaterialMeshNames?.length || candidate.unresolvedTextureNames?.length ? "FAIL" : "PASS" });
      return emptyResult("INVALID", error);
    }

    semanticRoot.parent = parent;
    semanticRoot.metadata = { ...(semanticRoot.metadata || {}), assetStatus: "FORMAL_ACCEPTED_RUNTIME", formalSlot: slot.formalPath };
    formalAssetReadiness.set("player_rig", { state: "READY", formalAssetReady: true, detail: "正式玩家结构与动作验收通过", detectedAnimations: candidate.animationGroupNames, skeleton: "PASS", textures: "PASS" });
    return { status: "loaded", readiness: "READY", playerAssetReady: true, assetStatus: "FORMAL_PLAYER", formalAssetReady: true, animationGroups: imported.animationGroups, dispose };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "正式玩家 GLB 导入失败";
    formalAssetReadiness.set("player_rig", { state: "ERROR", detail, detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });
    return emptyResult("ERROR", detail);
  }
};
