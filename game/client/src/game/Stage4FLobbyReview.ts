/** Stage 4F development-only runtime acceptance for the Heartline Lobby candidate. */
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

export const STAGE4F_LOBBY_REVIEW_URL = "/__stage4f__/heartline_lobby_candidate.glb";
/** Local review artifact only. This candidate can never become a formal slot. */
export const DEV_LOBBY_CANDIDATE_URL = "/assets/dev-candidates/heartline_lobby_candidate.glb";
const LOCKED_LOBBY_REFERENCE_SHA256 = "2a21ee6cbdcc7e90e0b99a2bf341e9bba3df306b1f81545e9fc3905a23ecbe32";

export type Stage4FLobbyReviewMetrics = {
  loadTimeMs: number;
  loadedMeshes: number;
  visibleMeshes: number;
  triangles: number;
  materials: number;
  textures: number;
  collisionMeshes: number;
};

export type Stage4FLobbyReviewReport = {
  state: "LOADING" | "READY" | "INVALID" | "ERROR";
  source: string;
  assetStatus: "FORMAL_CANDIDATE";
  formalAssetReady: false;
  productionStage?: string;
  identityAuthority?: string;
  lockedVisualReferenceSha256?: string;
  errors: string[];
  metrics?: Stage4FLobbyReviewMetrics;
  spawn?: { x: number; y: number; z: number; grounded: boolean; deterministic: boolean };
  navigation?: BoundsDefinition;
  camera?: Day1SceneWorldBounds;
  anchors?: Record<string, { x: number; y: number; z: number; radius: number; grounded: boolean }>;
};

export type Stage4FLobbyLoadResult = {
  status: "loaded" | "failed";
  report: Stage4FLobbyReviewReport;
  runtime?: FormalDay1SceneRuntime;
  dispose: () => void;
};

export type DevLobbyCandidateLoadResult = {
  status: "loaded" | "failed";
  runtime?: FormalDay1SceneRuntime;
  dispose: () => void;
  error?: string;
};

export const stage4FLobbyReviewRequested = (search: string, development: boolean): boolean =>
  development && new URLSearchParams(search).get("stage4FReview") === "lobby";

export type Stage4FLobbyReviewScenario = "spawn" | "checkin" | "elevator";
export const stage4FLobbyReviewScenario = (search: string, development: boolean): Stage4FLobbyReviewScenario => {
  if (!development) return "spawn";
  const params = new URLSearchParams(search);
  const qaSurface = params.get("stage4FReview") === "lobby" || params.get("formalInspector") === "1";
  if (!qaSurface) return "spawn";
  const scenario = params.get("stage4FScenario");
  return scenario === "checkin" || scenario === "elevator" ? scenario : "spawn";
};

const failed = (state: "INVALID" | "ERROR", errors: string[], loadTimeMs = 0): Stage4FLobbyLoadResult => ({
  status: "failed",
  report: {
    state,
    source: STAGE4F_LOBBY_REVIEW_URL,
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
    } : undefined,
  },
  dispose: () => undefined,
});

const extrasOf = (node: TransformNode): Record<string, unknown> => {
  const metadata = node.metadata as { gltf?: { extras?: Record<string, unknown> }; extras?: Record<string, unknown> } | null;
  return metadata?.gltf?.extras ?? metadata?.extras ?? {};
};

export async function loadStage4FLobbyCandidate(scene: Scene, parent: TransformNode): Promise<Stage4FLobbyLoadResult> {
  const started = performance.now();
  try {
    const response = await fetch(STAGE4F_LOBBY_REVIEW_URL, { method: "HEAD", cache: "no-store" });
    if (!response.ok || response.headers.get("content-type") !== "model/gltf-binary" || response.headers.get("x-whp-asset-class") !== "FORMAL_CANDIDATE" || response.headers.get("x-whp-formal-asset-ready") !== "false") {
      return failed("ERROR", ["Stage 4F Lobby 候选端点不可用或资产分类不正确"], performance.now() - started);
    }
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    const imported = await SceneLoader.ImportMeshAsync("", "", STAGE4F_LOBBY_REVIEW_URL, scene);
    const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      imported.animationGroups.forEach((group) => group.dispose());
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : importedNodes).forEach((node) => node.dispose(false, true));
    };
    const slot = findFormalAssetSlot("heartline_lobby");
    if (!slot) {
      dispose();
      return failed("ERROR", ["Heartline Lobby 正式合同槽不存在"], performance.now() - started);
    }
    const candidate = inspectImportedAsset(slot, imported);
    const errors = validateFormalAssetCandidate(slot, candidate);
    const spatial = inspectDay1SceneRuntimeContract(scene, "heartline_lobby", imported, candidate.nodeNames ?? []);
    errors.push(...spatial.errors);
    const semanticRoot = spatial.semanticRoot;
    const runtime = spatial.runtime;
    const rootExtras = semanticRoot ? extrasOf(semanticRoot) : {};
    const requiredIdentityNodes = [
      "HEARTLINE_RECEPTION_DESK_BODY",
      "HEARTLINE_RECEPTION_DESK_STONE_TOP",
      "HEARTLINE_RECEPTION_ART_PANEL",
      "HEARTLINE_ELEVATOR_CORE",
      "HEARTLINE_MAIN_CEILING",
      "HEARTLINE_ATRIUM_MEDALLION",
      "HEARTLINE_WINDOW_GLASS_0",
    ];
    const names = new Set(importedNodes.map((node) => node.name));
    const missingIdentity = requiredIdentityNodes.filter((name) => !names.has(name));
    if (rootExtras.assetStatus !== "FORMAL_CANDIDATE") errors.push("Lobby 候选根节点未声明 FORMAL_CANDIDATE");
    if (rootExtras.formalAssetReady !== false) errors.push("Lobby 评审候选不得声明 formalAssetReady");
    if (rootExtras.productionStage !== "STAGE_4F_HEARTLINE_LOBBY_FORMAL") errors.push("Lobby 候选生产阶段标记不正确");
    if (rootExtras.identityAuthority !== "M3.5B-REV2_COHERENT_HEARTLINE_HOTEL") errors.push("Lobby 候选未绑定 Heartline 酒店身份合同");
    if (rootExtras.lockedVisualReferenceSha256 !== LOCKED_LOBBY_REFERENCE_SHA256) errors.push("Lobby 锁定参考哈希元数据不正确");
    if (rootExtras.lockedReferenceEmbedded !== false) errors.push("Lobby 候选不得嵌入锁定参考图充当场景");
    if (rootExtras.bakedGameplayText !== false) errors.push("Lobby 候选不得烘焙玩法提示文字");
    if (missingIdentity.length) errors.push(`Lobby 身份节点缺失：${missingIdentity.join("、")}`);
    if (errors.length || !semanticRoot || !runtime) {
      dispose();
      return failed("INVALID", errors, performance.now() - started);
    }
    imported.meshes.forEach((mesh) => {
      if (isDay1SceneHelperMesh(mesh.name) || spatial.helperMeshes.includes(mesh)) {
        mesh.isPickable = false;
        mesh.setEnabled(false);
      } else {
        mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "STAGE4F_REVIEW_CANDIDATE", formalAssetReady: false };
      }
    });
    semanticRoot.metadata = { ...(semanticRoot.metadata || {}), stage4FRuntimeState: "REVIEW_READY", formalAssetReady: false };
    const topLevel = importedNodes.filter((item) => !item.parent);
    (topLevel.length ? topLevel : [semanticRoot]).forEach((item) => { item.parent = parent; });

    const visibleMeshes = imported.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && !isDay1SceneHelperMesh(mesh.name) && !spatial.helperMeshes.includes(mesh));
    const materials = new Set(visibleMeshes.map((mesh) => mesh.material).filter(Boolean));
    const textures = new Set(visibleMeshes.flatMap((mesh) => mesh.material?.getActiveTextures() ?? []));
    const collisionMeshes = spatial.helperMeshes.filter((mesh) => mesh.name.toLowerCase().startsWith("collision_"));
    const metrics: Stage4FLobbyReviewMetrics = {
      loadTimeMs: Math.round((performance.now() - started) * 10) / 10,
      loadedMeshes: imported.meshes.length,
      visibleMeshes: visibleMeshes.length,
      triangles: visibleMeshes.reduce((sum, mesh) => sum + Math.floor(mesh.getTotalIndices() / 3), 0),
      materials: materials.size,
      textures: textures.size,
      collisionMeshes: collisionMeshes.length,
    };
    if (metrics.triangles > 80000) {
      dispose();
      return failed("INVALID", [`Lobby 候选超过 80k 三角形预算：${metrics.triangles}`], performance.now() - started);
    }
    return {
      status: "loaded",
      runtime,
      report: {
        state: "READY",
        source: STAGE4F_LOBBY_REVIEW_URL,
        assetStatus: "FORMAL_CANDIDATE",
        formalAssetReady: false,
        productionStage: String(rootExtras.productionStage),
        identityAuthority: String(rootExtras.identityAuthority),
        lockedVisualReferenceSha256: String(rootExtras.lockedVisualReferenceSha256),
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
    return failed("ERROR", [error instanceof Error ? error.message : "Stage 4F Lobby 候选导入失败"], performance.now() - started);
  }
}

/**
 * Loads the bundled local candidate for a review artifact without applying
 * any formal-asset headers or promotion rules. It is intentionally separate
 * from Stage 4F acceptance so a static demo package cannot imply READY.
 */
export async function loadLobbyDevCandidate(scene: Scene, parent: TransformNode): Promise<DevLobbyCandidateLoadResult> {
  try {
    const response = await fetch(DEV_LOBBY_CANDIDATE_URL, { method: "HEAD", cache: "no-store" });
    if (!response.ok) return { status: "failed", dispose: () => undefined, error: `本地 Lobby 候选不可用：HTTP ${response.status}` };
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    const imported = await SceneLoader.ImportMeshAsync("", "", DEV_LOBBY_CANDIDATE_URL, scene);
    const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      imported.animationGroups.forEach((group) => group.dispose());
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : importedNodes).forEach((node) => node.dispose(false, true));
    };
    const spatial = inspectDay1SceneRuntimeContract(scene, "heartline_lobby", imported, importedNodes.map((node) => node.name));
    if (spatial.errors.length || !spatial.runtime || !spatial.semanticRoot) {
      dispose();
      return { status: "failed", dispose: () => undefined, error: spatial.errors.join("；") || "本地 Lobby 候选缺少运行时空间合同" };
    }
    imported.meshes.forEach((mesh) => {
      if (isDay1SceneHelperMesh(mesh.name) || spatial.helperMeshes.includes(mesh)) {
        mesh.isPickable = false;
        mesh.setEnabled(false);
      } else {
        mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "DEV_REVIEW_CANDIDATE", formalAssetReady: false };
      }
    });
    spatial.semanticRoot.metadata = { ...(spatial.semanticRoot.metadata || {}), assetStatus: "DEV_REVIEW_CANDIDATE", formalAssetReady: false, source: DEV_LOBBY_CANDIDATE_URL };
    const topLevel = importedNodes.filter((item) => !item.parent);
    (topLevel.length ? topLevel : [spatial.semanticRoot]).forEach((item) => { item.parent = parent; });
    return { status: "loaded", runtime: spatial.runtime, dispose };
  } catch (error) {
    return { status: "failed", dispose: () => undefined, error: error instanceof Error ? error.message : "本地 Lobby 候选导入失败" };
  }
}
