/** Stage 5 development-only runtime acceptance for the Stage 4B Times Square candidate. */
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { findFormalAssetSlot } from "./AssetReplacementResolver";
import { inspectImportedAsset, validateFormalAssetCandidate } from "./FormalAssetLoader";
import {
  extrasOfTimesSquareNode,
  inspectTimesSquareRuntimeContract,
  isTimesSquareHelperMesh,
  TIMES_SQUARE_CAMERA_LIMITS,
  validateTimesSquareSpatialContract,
  type FormalTimesSquareRuntime,
  type TimesSquareSpatialContract,
  type TimesSquareWorldBounds,
} from "./FormalTimesSquareIntegration";
import type { BoundsDefinition } from "./scenes/SceneManifest";

export const STAGE5_TIMES_SQUARE_REVIEW_URL = "/__stage5__/times_square_day1_candidate.glb";
export const STAGE5_CAMERA_MAX_RADIUS = TIMES_SQUARE_CAMERA_LIMITS.maxRadius;
export type Stage5WorldBounds = TimesSquareWorldBounds;
export type Stage5SpatialContract = TimesSquareSpatialContract;
export const validateStage5SpatialContract = validateTimesSquareSpatialContract;

export type Stage5ReviewMetrics = {
  loadTimeMs: number;
  loadedMeshes: number;
  visibleMeshes: number;
  triangles: number;
  materials: number;
  textures: number;
  collisionMeshes: number;
};

export type Stage5ReviewReport = {
  state: "LOADING" | "READY" | "INVALID" | "ERROR";
  source: string;
  assetStatus: "FORMAL_CANDIDATE";
  formalAssetReady: false;
  productionStage?: string;
  errors: string[];
  metrics?: Stage5ReviewMetrics;
  spawn?: { x: number; y: number; z: number; grounded: boolean; deterministic: boolean };
  navigation?: BoundsDefinition;
  camera?: Stage5WorldBounds;
  davis?: { x: number; y: number; z: number; grounded: boolean; interactionRadius: number };
};

export type Stage5TimesSquareRuntime = FormalTimesSquareRuntime;

export type Stage5TimesSquareLoadResult = {
  status: "loaded" | "failed";
  report: Stage5ReviewReport;
  runtime?: Stage5TimesSquareRuntime;
  dispose: () => void;
};

export const stage5ReviewRequested = (search: string, development: boolean): boolean => {
  if (!development) return false;
  return new URLSearchParams(search).get("stage5Review") === "1";
};

const failed = (state: "INVALID" | "ERROR", errors: string[], loadTimeMs = 0): Stage5TimesSquareLoadResult => ({
  status: "failed",
  report: {
    state,
    source: STAGE5_TIMES_SQUARE_REVIEW_URL,
    assetStatus: "FORMAL_CANDIDATE",
    formalAssetReady: false,
    errors,
    metrics: loadTimeMs ? { loadTimeMs, loadedMeshes: 0, visibleMeshes: 0, triangles: 0, materials: 0, textures: 0, collisionMeshes: 0 } : undefined,
  },
  dispose: () => undefined,
});

export async function loadStage5TimesSquareCandidate(scene: Scene, parent: TransformNode): Promise<Stage5TimesSquareLoadResult> {
  const started = performance.now();
  try {
    const response = await fetch(STAGE5_TIMES_SQUARE_REVIEW_URL, { method: "HEAD", cache: "no-store" });
    if (!response.ok || response.headers.get("content-type") !== "model/gltf-binary" || response.headers.get("x-whp-asset-class") !== "FORMAL_CANDIDATE") {
      return failed("ERROR", ["Stage 5 候选端点不可用或资产分类不正确"], performance.now() - started);
    }
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    const imported = await SceneLoader.ImportMeshAsync("", "", STAGE5_TIMES_SQUARE_REVIEW_URL, scene);
    const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      imported.animationGroups.forEach((group) => group.dispose());
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : importedNodes).forEach((node) => node.dispose(false, true));
    };
    const slot = findFormalAssetSlot("times_square_day1");
    if (!slot) {
      dispose();
      return failed("ERROR", ["Times Square 正式合同槽不存在"], performance.now() - started);
    }
    const candidate = inspectImportedAsset(slot, imported);
    const errors = validateFormalAssetCandidate(slot, candidate);
    const spatial = inspectTimesSquareRuntimeContract(scene, imported, candidate.nodeNames ?? []);
    errors.push(...spatial.errors);
    const semanticRoot = spatial.semanticRoot;
    const runtime = spatial.runtime;
    const rootExtras = semanticRoot ? extrasOfTimesSquareNode(semanticRoot) : {};
    if (rootExtras.assetStatus !== "FORMAL_CANDIDATE") errors.push("候选根节点未声明 FORMAL_CANDIDATE");
    if (rootExtras.formalAssetReady !== false) errors.push("评审候选不得声明 formalAssetReady");
    if (rootExtras.productionStage !== "STAGE_4B_WORLD_KIT") errors.push("候选生产阶段标记不正确");
    if (errors.length || !semanticRoot || !runtime) {
      dispose();
      return failed("INVALID", errors, performance.now() - started);
    }
    imported.meshes.forEach((mesh) => {
      if (isTimesSquareHelperMesh(mesh.name)) {
        mesh.isPickable = false;
        mesh.setEnabled(false);
      } else {
        mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "STAGE5_REVIEW_CANDIDATE", formalAssetReady: false };
      }
    });
    semanticRoot.metadata = { ...(semanticRoot.metadata || {}), stage5RuntimeState: "REVIEW_READY", formalAssetReady: false };
    const topLevel = importedNodes.filter((item) => !item.parent);
    (topLevel.length ? topLevel : [semanticRoot]).forEach((item) => { item.parent = parent; });

    const visibleMeshes = imported.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && !isTimesSquareHelperMesh(mesh.name));
    const materials = new Set(visibleMeshes.map((mesh) => mesh.material).filter(Boolean));
    const textures = new Set(visibleMeshes.flatMap((mesh) => mesh.material?.getActiveTextures() ?? []));
    const metrics: Stage5ReviewMetrics = {
      loadTimeMs: Math.round((performance.now() - started) * 10) / 10,
      loadedMeshes: imported.meshes.length,
      visibleMeshes: visibleMeshes.length,
      triangles: visibleMeshes.reduce((sum, mesh) => sum + Math.floor(mesh.getTotalIndices() / 3), 0),
      materials: materials.size,
      textures: textures.size,
      collisionMeshes: spatial.collisionMeshes.length,
    };
    return {
      status: "loaded",
      runtime,
      report: {
        state: "READY",
        source: STAGE5_TIMES_SQUARE_REVIEW_URL,
        assetStatus: "FORMAL_CANDIDATE",
        formalAssetReady: false,
        productionStage: String(rootExtras.productionStage),
        errors: [],
        metrics,
        spawn: { x: runtime.spawn.x, y: runtime.spawn.y, z: runtime.spawn.z, grounded: true, deterministic: true },
        navigation: runtime.navigation.bounds,
        camera: runtime.cameraBounds,
        davis: { x: runtime.davisAnchor.x, y: runtime.davisAnchor.y, z: runtime.davisAnchor.z, grounded: true, interactionRadius: runtime.interactionRadius },
      },
      dispose,
    };
  } catch (error) {
    return failed("ERROR", [error instanceof Error ? error.message : "Stage 5 候选导入失败"], performance.now() - started);
  }
}
