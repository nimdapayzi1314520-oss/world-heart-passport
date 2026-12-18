/** Stage 4E development-only runtime acceptance for the Butler Study candidate. */
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { findFormalAssetSlot } from "./AssetReplacementResolver";
import { inspectImportedAsset, validateFormalAssetCandidate } from "./FormalAssetLoader";
import {
  inspectDay1SceneRuntimeContract,
  isDay1SceneHelperMesh,
  type Day1SceneWorldBounds,
  type FormalDay1SceneRuntime,
} from "./FormalDay1SceneIntegration";
import type { BoundsDefinition } from "./scenes/SceneManifest";

export const STAGE4E_STUDY_REVIEW_URL = "/__stage4e__/butler_study_candidate.glb";

export type Stage4EStudyReviewMetrics = {
  loadTimeMs: number;
  loadedMeshes: number;
  visibleMeshes: number;
  triangles: number;
  materials: number;
  textures: number;
  collisionMeshes: number;
  canonicalEarthSpheres: number;
  canonicalPassportEmblems: number;
};

export type Stage4EStudyReviewReport = {
  state: "LOADING" | "READY" | "INVALID" | "ERROR";
  source: string;
  assetStatus: "FORMAL_CANDIDATE";
  formalAssetReady: false;
  productionStage?: string;
  canonicalBrandId?: string;
  canonicalEmblemSha256?: string;
  errors: string[];
  metrics?: Stage4EStudyReviewMetrics;
  spawn?: { x: number; y: number; z: number; grounded: boolean; deterministic: boolean };
  navigation?: BoundsDefinition;
  camera?: Day1SceneWorldBounds;
  anchors?: Record<string, { x: number; y: number; z: number; radius: number; grounded: boolean }>;
};

export type Stage4EStudyLoadResult = {
  status: "loaded" | "failed";
  report: Stage4EStudyReviewReport;
  runtime?: FormalDay1SceneRuntime;
  dispose: () => void;
};

export const stage4EStudyReviewRequested = (search: string, development: boolean): boolean =>
  development && new URLSearchParams(search).get("stage4EReview") === "study";

export type Stage4EStudyReviewScenario = "spawn" | "passport" | "globe";
export const stage4EStudyReviewScenario = (search: string, development: boolean): Stage4EStudyReviewScenario => {
  if (!development) return "spawn";
  const params = new URLSearchParams(search);
  const qaSurface = params.get("stage4EReview") === "study" || params.get("formalInspector") === "1";
  if (!qaSurface) return "spawn";
  const scenario = params.get("stage4EScenario");
  return scenario === "passport" || scenario === "globe" ? scenario : "spawn";
};

const failed = (state: "INVALID" | "ERROR", errors: string[], loadTimeMs = 0): Stage4EStudyLoadResult => ({
  status: "failed",
  report: {
    state,
    source: STAGE4E_STUDY_REVIEW_URL,
    assetStatus: "FORMAL_CANDIDATE",
    formalAssetReady: false,
    errors,
    metrics: loadTimeMs ? {
      loadTimeMs,
      loadedMeshes: 0,
      visibleMeshes: 0,
      triangles: 0,
      materials: 0,
      textures: 0,
      collisionMeshes: 0,
      canonicalEarthSpheres: 0,
      canonicalPassportEmblems: 0,
    } : undefined,
  },
  dispose: () => undefined,
});

const extrasOf = (node: TransformNode): Record<string, unknown> => {
  const metadata = node.metadata as { gltf?: { extras?: Record<string, unknown> }; extras?: Record<string, unknown> } | null;
  return metadata?.gltf?.extras ?? metadata?.extras ?? {};
};

export async function loadStage4EStudyCandidate(scene: Scene, parent: TransformNode): Promise<Stage4EStudyLoadResult> {
  const started = performance.now();
  try {
    const response = await fetch(STAGE4E_STUDY_REVIEW_URL, { method: "HEAD", cache: "no-store" });
    if (!response.ok || response.headers.get("content-type") !== "model/gltf-binary" || response.headers.get("x-whp-asset-class") !== "FORMAL_CANDIDATE" || response.headers.get("x-whp-formal-asset-ready") !== "false") {
      return failed("ERROR", ["Stage 4E Study 候选端点不可用或资产分类不正确"], performance.now() - started);
    }
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    const imported = await SceneLoader.ImportMeshAsync("", "", STAGE4E_STUDY_REVIEW_URL, scene);
    const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      imported.animationGroups.forEach((group) => group.dispose());
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : importedNodes).forEach((node) => node.dispose(false, true));
    };
    const slot = findFormalAssetSlot("butler_study");
    if (!slot) {
      dispose();
      return failed("ERROR", ["Butler Study 正式合同槽不存在"], performance.now() - started);
    }
    const candidate = inspectImportedAsset(slot, imported);
    const errors = validateFormalAssetCandidate(slot, candidate);
    const spatial = inspectDay1SceneRuntimeContract(scene, "butler_study", imported, candidate.nodeNames ?? []);
    errors.push(...spatial.errors);
    const semanticRoot = spatial.semanticRoot;
    const runtime = spatial.runtime;
    const rootExtras = semanticRoot ? extrasOf(semanticRoot) : {};
    const earthSpheres = importedNodes.filter((node) => node.name === "STUDY_CANONICAL_GLOBE").length;
    const passportEmblems = importedNodes.filter((node) => node.name === "STUDY_CANONICAL_PASSPORT_EMBLEM").length;
    if (rootExtras.assetStatus !== "FORMAL_CANDIDATE") errors.push("Study 候选根节点未声明 FORMAL_CANDIDATE");
    if (rootExtras.formalAssetReady !== false) errors.push("Study 评审候选不得声明 formalAssetReady");
    if (rootExtras.productionStage !== "STAGE_4E_BUTLER_STUDY_FORMAL") errors.push("Study 候选生产阶段标记不正确");
    if (rootExtras.canonicalBrandId !== "world-heart-passport-emblem-v1") errors.push("Study 候选未绑定唯一主徽记");
    if (earthSpheres !== 1) errors.push(`Study 必须只有一个 Earth sphere，当前 ${earthSpheres}`);
    if (passportEmblems !== 1) errors.push(`Study 必须只有一个护照主徽记，当前 ${passportEmblems}`);
    if (errors.length || !semanticRoot || !runtime) {
      dispose();
      return failed("INVALID", errors, performance.now() - started);
    }
    imported.meshes.forEach((mesh) => {
      if (isDay1SceneHelperMesh(mesh.name) || spatial.helperMeshes.includes(mesh)) {
        mesh.isPickable = false;
        mesh.setEnabled(false);
      } else {
        mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "STAGE4E_REVIEW_CANDIDATE", formalAssetReady: false };
      }
    });
    semanticRoot.metadata = { ...(semanticRoot.metadata || {}), stage4ERuntimeState: "REVIEW_READY", formalAssetReady: false };
    const topLevel = importedNodes.filter((item) => !item.parent);
    (topLevel.length ? topLevel : [semanticRoot]).forEach((item) => { item.parent = parent; });

    const visibleMeshes = imported.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && !isDay1SceneHelperMesh(mesh.name) && !spatial.helperMeshes.includes(mesh));
    const materials = new Set(visibleMeshes.map((mesh) => mesh.material).filter(Boolean));
    const textures = new Set(visibleMeshes.flatMap((mesh) => mesh.material?.getActiveTextures() ?? []));
    const collisionMeshes = spatial.helperMeshes.filter((mesh) => mesh.name.toLowerCase().startsWith("collision_"));
    const metrics: Stage4EStudyReviewMetrics = {
      loadTimeMs: Math.round((performance.now() - started) * 10) / 10,
      loadedMeshes: imported.meshes.length,
      visibleMeshes: visibleMeshes.length,
      triangles: visibleMeshes.reduce((sum, mesh) => sum + Math.floor(mesh.getTotalIndices() / 3), 0),
      materials: materials.size,
      textures: textures.size,
      collisionMeshes: collisionMeshes.length,
      canonicalEarthSpheres: earthSpheres,
      canonicalPassportEmblems: passportEmblems,
    };
    return {
      status: "loaded",
      runtime,
      report: {
        state: "READY",
        source: STAGE4E_STUDY_REVIEW_URL,
        assetStatus: "FORMAL_CANDIDATE",
        formalAssetReady: false,
        productionStage: String(rootExtras.productionStage),
        canonicalBrandId: String(rootExtras.canonicalBrandId),
        canonicalEmblemSha256: String(rootExtras.canonicalEmblemSha256),
        errors: [],
        metrics,
        spawn: { x: runtime.spawn.x, y: runtime.spawn.y, z: runtime.spawn.z, grounded: true, deterministic: true },
        navigation: runtime.navigation.bounds,
        camera: runtime.cameraBounds,
        anchors: Object.fromEntries(Object.entries(runtime.anchors).map(([id, anchor]) => [id, { x: anchor.x, y: anchor.y, z: anchor.z, radius: runtime.interactionRadii[id], grounded: true }])),
      },
      dispose,
    };
  } catch (error) {
    return failed("ERROR", [error instanceof Error ? error.message : "Stage 4E Study 候选导入失败"], performance.now() - started);
  }
}
