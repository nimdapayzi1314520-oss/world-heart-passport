/** M3.4：正式GLB/GLTF替换的统一异步入口；当前没有正式文件时安全保留DEV_PROXY。 */
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { findFormalAssetSlot, type FormalAssetSlot } from "./AssetReplacementResolver";
import { formalAssetReadiness, type FormalAssetReadinessState } from "./assets/formalAssetReadiness";
import { FORMAL_3D_BY_ID, missingSemanticNodeIds, resolveSemanticNodeName, type Formal3DAssetId } from "./assets/formal3DContract";
import { inspectTimesSquareRuntimeContract, isTimesSquareHelperMesh, type FormalTimesSquareRuntime } from "./FormalTimesSquareIntegration";
import { day1FormalSceneReadiness } from "./assets/day1FormalSceneReadiness";
import { isDay1FormalSceneId } from "./assets/day1ReleaseAssetContract";
import { inspectDay1SceneRuntimeContract, isDay1SceneHelperMesh, type FormalDay1SceneRuntime } from "./FormalDay1SceneIntegration";
import { isRuntimeAssetBaseConfigured, runtimeFormalAssetRecord } from "./assets/formalAssetRuntime";
// Vite's tree-shaken Babylon build does not register PBR shader sources merely
// because the glTF loader creates PBRMaterial instances. Register both GLSL
// stages once at the shared formal-asset boundary or imported GLBs remain
// structurally loaded but never become render-ready (zero draw calls).
import "@babylonjs/core/Shaders/pbr.vertex";
import "@babylonjs/core/Shaders/pbr.fragment";
import "@babylonjs/core/Shaders/postprocess.vertex";
import "@babylonjs/core/Shaders/rgbdDecode.fragment";

export type FormalLoadResult = { slotId: string; status: "loaded" | "missing_slot" | "failed"; formalAssetReady: boolean; readiness: FormalAssetReadinessState; loadedMeshCount: number; error?: string; detectedAnimations: string[]; environmentRuntime?: FormalTimesSquareRuntime; day1SceneRuntime?: FormalDay1SceneRuntime; dispose?: () => void };
export type FormalAssetCandidate = { meshCount: number; animationGroupNames: string[]; nodeNames?: string[]; missingMaterialMeshNames?: string[]; unresolvedTextureNames?: string[]; skeletonCount?: number; skinnedMeshCount?: number; invalidTransformNodeNames?: string[]; boundingDiagonal?: number; rootScale?: { x: number; y: number; z: number }; upDot?: number; forwardDot?: number };
const isM35Asset = (slotId: string): slotId is Formal3DAssetId => ["player_rig", "davis_rig", "times_square_day1"].includes(slotId);

/** Vite serves the SPA's index HTML for absent public paths. Treat that as a missing GLB, never as a parser failure. */
export const isHtmlFallbackResponse = (response: Pick<Response, "ok" | "status" | "headers">): boolean => {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  return response.ok && /(?:text\/html|application\/xhtml\+xml)/.test(contentType);
};

export const preflightM35Source = async (formalPath: string): Promise<{ state: "PASS" | "MISSING" | "ERROR"; detail?: string }> => {
  try {
    const response = await fetch(formalPath, { method: "HEAD" });
    if (!response.ok || isHtmlFallbackResponse(response)) return { state: "MISSING", detail: `正式 GLB 源文件不存在：${formalPath}` };
    return { state: "PASS" };
  } catch (error) {
    return { state: "ERROR", detail: error instanceof Error ? error.message : "正式 GLB 源文件预检失败" };
  }
};

type Day1PublicAssetManifest = { assets?: Array<{ id?: string; relative?: string; formalAssetReady?: boolean }> };
export const day1PublicManifestAllowsFormalAsset = (manifest: Day1PublicAssetManifest, slotId: string, formalPath: string): boolean =>
  Boolean(manifest.assets?.some((asset) => asset.id === slotId && asset.relative?.replace(/^\/+/, "") === formalPath.replace(/^\/+/, "") && asset.formalAssetReady === true));

export const preflightDay1FormalSource = async (slotId: string, formalPath: string): Promise<{ state: "PASS" | "MISSING" | "ERROR"; detail?: string }> => {
  const runtimeRecord = runtimeFormalAssetRecord(slotId);
  if (runtimeRecord?.status !== "FORMAL_ACCEPTED" || runtimeRecord.deliveryStatus !== "READY") return { state: "MISSING", detail: `${slotId} 尚未在正式运行时 manifest 中交付` };
  if (isRuntimeAssetBaseConfigured()) return preflightM35Source(formalPath);
  try {
    const manifestResponse = await fetch("/assets/day1-release-asset-manifest.json", { cache: "no-store" });
    if (!manifestResponse.ok || isHtmlFallbackResponse(manifestResponse)) return { state: "MISSING", detail: "Day 1 正式资产发布清单不存在" };
    const manifest = await manifestResponse.json() as Day1PublicAssetManifest;
    if (!day1PublicManifestAllowsFormalAsset(manifest, slotId, formalPath)) return { state: "MISSING", detail: `${slotId} 尚未通过 provenance 与运行时证据门禁` };
    return preflightM35Source(formalPath);
  } catch (error) {
    return { state: "ERROR", detail: error instanceof Error ? error.message : "Day 1 正式资产发布清单预检失败" };
  }
};

/** A file is not formal merely because it can be imported: character slots must ship their agreed runtime clips. */
export const validateFormalAssetCandidate = (slot: FormalAssetSlot, candidate: FormalAssetCandidate): string[] => {
  const errors: string[] = [];
  if (candidate.meshCount < slot.minimumMeshCount) errors.push(`网格数不足（需要至少 ${slot.minimumMeshCount} 个）`);
  const animationNames = new Set(candidate.animationGroupNames.map((name) => name.trim().toLowerCase()));
  const missingAnimations = (slot.requiredAnimationGroups ?? []).filter((name) => !animationNames.has(name.toLowerCase()));
  if (missingAnimations.length) errors.push(`缺少动作组：${missingAnimations.join("、")}`);
  if (slot.semanticNodes) {
    const contract = isM35Asset(slot.id) ? FORMAL_3D_BY_ID[slot.id] : null;
    const missingNodes = contract ? missingSemanticNodeIds(contract, candidate.nodeNames ?? []) : Object.keys(slot.semanticNodes).filter((semanticId) => !(candidate.nodeNames ?? []).some((node) => slot.semanticNodes?.[semanticId]?.some((alias) => alias.toLowerCase() === node.toLowerCase())));
    if (missingNodes.length) errors.push(`缺少语义节点：${missingNodes.join("、")}`);
  }
  if (slot.requireTextures && candidate.missingMaterialMeshNames?.length) errors.push(`缺少材质：${candidate.missingMaterialMeshNames.join("、")}`);
  if (slot.requireTextures && candidate.unresolvedTextureNames?.length) errors.push(`纹理未就绪：${candidate.unresolvedTextureNames.join("、")}`);
  if (slot.requireTextures && !candidate.missingMaterialMeshNames && !candidate.unresolvedTextureNames) errors.push("未提供材质与纹理验收数据");
  if (slot.boundingDiagonalRange && (candidate.boundingDiagonal === undefined || candidate.boundingDiagonal < slot.boundingDiagonalRange.min || candidate.boundingDiagonal > slot.boundingDiagonalRange.max)) errors.push(`包围尺寸异常（需要 ${slot.boundingDiagonalRange.min}–${slot.boundingDiagonalRange.max}m）`);
  if (slot.requiredRootScaleRange) {
    const scale = candidate.rootScale;
    const validScale = Boolean(scale) && [scale!.x, scale!.y, scale!.z].every((value) => value >= slot.requiredRootScaleRange!.min && value <= slot.requiredRootScaleRange!.max);
    if (!validScale) errors.push(`根节点缩放异常（需要 ${slot.requiredRootScaleRange.min}–${slot.requiredRootScaleRange.max}）`);
  }
  if (slot.requiredUpDot && (candidate.upDot === undefined || candidate.upDot < slot.requiredUpDot)) errors.push("Up 轴不符合 +Y 约定");
  if (slot.requiredForwardDot && (candidate.forwardDot === undefined || candidate.forwardDot < slot.requiredForwardDot)) errors.push("Forward 轴不符合 -Z 约定");
  if (slot.kind === "character" && (!candidate.skeletonCount || !candidate.skinnedMeshCount)) errors.push("缺少骨骼或蒙皮网格");
  if (candidate.invalidTransformNodeNames?.length) errors.push(`存在非有限变换：${candidate.invalidTransformNodeNames.join("、")}`);
  return errors;
};


const isMetadataMesh = (name: string): boolean => /^(collision|navmesh|trigger|anchor|spawn|camera)/i.test(name);

export const inspectImportedAsset = (slot: FormalAssetSlot, result: Awaited<ReturnType<(typeof import("@babylonjs/core/Loading/sceneLoader"))["SceneLoader"]["ImportMeshAsync"]>>): FormalAssetCandidate => {
  const visualMeshes = result.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && !isMetadataMesh(mesh.name));
  const missingMaterialMeshNames = visualMeshes.filter((mesh) => !mesh.material).map((mesh) => mesh.name);
  const unresolvedTextureNames = visualMeshes.flatMap((mesh) => {
    const textures = mesh.material?.getActiveTextures() ?? [];
    if (slot.requireTextures && !textures.length) return [`${mesh.name}: no texture`];
    return textures.filter((texture) => !texture.isReady()).map((texture) => texture.name || `${mesh.name}: unnamed texture`);
  });
  const min = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const max = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  visualMeshes.forEach((mesh) => {
    mesh.computeWorldMatrix(true);
    const box = mesh.getBoundingInfo().boundingBox;
    min.minimizeInPlace(box.minimumWorld);
    max.maximizeInPlace(box.maximumWorld);
  });
  const nodeNames = [...result.meshes, ...result.transformNodes].map((node) => node.name);
  const rootName = isM35Asset(slot.id)
    ? resolveSemanticNodeName(FORMAL_3D_BY_ID[slot.id], "root", nodeNames)
    : (slot.semanticNodes?.root ?? []).map((alias) => nodeNames.find((name) => name.toLowerCase() === alias.toLowerCase())).find((name): name is string => Boolean(name)) ?? null;
  const root = [...result.transformNodes, ...result.meshes].find((node) => node.name === rootName);
  const up = root?.getDirection(Vector3.Up());
  const forward = root?.getDirection(Vector3.Forward());
  return {
    meshCount: result.meshes.length,
    animationGroupNames: result.animationGroups.map((group) => group.name),
    nodeNames,
    missingMaterialMeshNames,
    unresolvedTextureNames,
    boundingDiagonal: visualMeshes.length ? Vector3.Distance(min, max) : 0,
    rootScale: root ? { x: root.scaling.x, y: root.scaling.y, z: root.scaling.z } : undefined,
    upDot: up ? Vector3.Dot(up.normalize(), Vector3.Up()) : undefined,
    forwardDot: forward ? Vector3.Dot(forward.normalize(), new Vector3(0, 0, -1)) : undefined,
    skeletonCount: result.skeletons.length,
    skinnedMeshCount: result.meshes.filter((mesh) => Boolean(mesh.skeleton)).length,
    invalidTransformNodeNames: [...result.meshes, ...result.transformNodes].filter((node) => ![node.position.x, node.position.y, node.position.z, node.scaling.x, node.scaling.y, node.scaling.z, node.rotation.x, node.rotation.y, node.rotation.z].every(Number.isFinite)).map((node) => node.name),
  };
};

export const tryLoadFormalAsset = async (scene: Scene, parent: TransformNode, slotId: string): Promise<FormalLoadResult> => {
  const slot = findFormalAssetSlot(slotId);
  if (!slot || slot.expectedFormat !== "glb") return { slotId, status: "missing_slot", formalAssetReady: false, readiness: "MISSING", loadedMeshCount: 0, detectedAnimations: [] };
  if (isM35Asset(slotId)) formalAssetReadiness.set(slotId, { state: "LOADING", detail: "正在读取 GLB", detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });
  if (isDay1FormalSceneId(slotId)) day1FormalSceneReadiness.set(slotId, { state: "LOADING", detail: "正在读取正式场景 GLB", textures: "UNKNOWN" });
  try {
    if (isM35Asset(slotId) || isDay1FormalSceneId(slotId)) {
      const source = isDay1FormalSceneId(slotId) ? await preflightDay1FormalSource(slotId, slot.formalPath) : await preflightM35Source(slot.formalPath);
      if (source.state !== "PASS") {
        if (isM35Asset(slotId)) formalAssetReadiness.set(slotId, { state: source.state, detail: source.detail, detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });
        if (isDay1FormalSceneId(slotId)) day1FormalSceneReadiness.set(slotId, { state: source.state, detail: source.detail, textures: "UNKNOWN" });
        return { slotId, status: "failed", formalAssetReady: false, readiness: source.state, loadedMeshCount: 0, error: source.detail, detectedAnimations: [] };
      }
    }
    await import("@babylonjs/loaders/glTF");
    const { SceneLoader } = await import("@babylonjs/core/Loading/sceneLoader");
    const result = await SceneLoader.ImportMeshAsync("", "", slot.formalPath, scene);
    const importedNodes = [...result.meshes, ...result.transformNodes] as TransformNode[];
    let importedDisposed = false;
    const disposalRoots = importedNodes.filter((node) => !node.parent);
    const disposeImported = () => {
      if (importedDisposed) return;
      importedDisposed = true;
      result.animationGroups.forEach((group) => group.dispose());
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : disposalRoots.length ? disposalRoots : importedNodes).forEach((node) => node.dispose(false, true));
    };
    const candidate = inspectImportedAsset(slot, result);
    const validationErrors = validateFormalAssetCandidate(slot, candidate);
    const timesSquare = slotId === "times_square_day1" ? inspectTimesSquareRuntimeContract(scene, result, candidate.nodeNames ?? []) : null;
    const day1Scene = isDay1FormalSceneId(slotId) ? inspectDay1SceneRuntimeContract(scene, slotId, result, candidate.nodeNames ?? []) : null;
    if (timesSquare) validationErrors.push(...timesSquare.errors);
    if (day1Scene) validationErrors.push(...day1Scene.errors);
    if (validationErrors.length) {
      disposeImported();
      const error = `正式资产验收未通过：${validationErrors.join("；")}`;
      if (isM35Asset(slotId)) formalAssetReadiness.set(slotId, { state: "INVALID", detail: error, detectedAnimations: candidate.animationGroupNames, skeleton: candidate.skeletonCount && candidate.skinnedMeshCount ? "PASS" : "FAIL", textures: candidate.missingMaterialMeshNames?.length || candidate.unresolvedTextureNames?.length ? "FAIL" : "PASS" });
      if (isDay1FormalSceneId(slotId)) day1FormalSceneReadiness.set(slotId, { state: "INVALID", detail: error, textures: candidate.missingMaterialMeshNames?.length || candidate.unresolvedTextureNames?.length ? "FAIL" : "PASS" });
      return { slotId, status: "failed", formalAssetReady: false, readiness: "INVALID", loadedMeshCount: 0, error, detectedAnimations: candidate.animationGroupNames };
    }
    if (timesSquare?.runtime && timesSquare.semanticRoot) {
      result.meshes.forEach((mesh) => {
        mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "FORMAL_LOADED", formalAssetReady: true, formalSlot: slot.formalPath };
        if (isTimesSquareHelperMesh(mesh.name)) {
          mesh.isPickable = false;
          mesh.setEnabled(false);
        }
      });
      timesSquare.semanticRoot.metadata = { ...(timesSquare.semanticRoot.metadata || {}), assetStatus: "FORMAL_ACCEPTED_RUNTIME", formalAssetReady: true, formalSlot: slot.formalPath };
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : [timesSquare.semanticRoot]).forEach((node) => { node.parent = parent; });
    } else if (day1Scene?.runtime && day1Scene.semanticRoot) {
      result.meshes.forEach((mesh) => {
        mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "FORMAL_LOADED", formalAssetReady: true, formalSlot: slot.formalPath };
        if (isDay1SceneHelperMesh(mesh.name) || day1Scene.helperMeshes.includes(mesh)) {
          mesh.isPickable = false;
          mesh.setEnabled(false);
        }
      });
      day1Scene.semanticRoot.metadata = { ...(day1Scene.semanticRoot.metadata || {}), assetStatus: "FORMAL_ACCEPTED_RUNTIME", formalAssetReady: true, formalSlot: slot.formalPath };
      const topLevel = importedNodes.filter((node) => !node.parent);
      (topLevel.length ? topLevel : [day1Scene.semanticRoot]).forEach((node) => { node.parent = parent; });
    } else {
      result.meshes.forEach((mesh) => { mesh.parent = parent; mesh.metadata = { ...(mesh.metadata || {}), assetStatus: "FORMAL_LOADED", formalAssetReady: true, formalSlot: slot.formalPath }; });
    }
    if (isM35Asset(slotId)) formalAssetReadiness.set(slotId, { state: "READY", formalAssetReady: true, detail: "结构化验收通过", detectedAnimations: candidate.animationGroupNames, skeleton: candidate.skeletonCount && candidate.skinnedMeshCount ? "PASS" : "UNKNOWN", textures: "PASS" });
    if (isDay1FormalSceneId(slotId)) day1FormalSceneReadiness.set(slotId, { state: "READY", formalAssetReady: true, detail: "结构、材质、空间语义和互动锚点验收通过", textures: "PASS" });
    return { slotId, status: "loaded", formalAssetReady: true, readiness: "READY", loadedMeshCount: result.meshes.length, detectedAnimations: candidate.animationGroupNames, environmentRuntime: timesSquare?.runtime, day1SceneRuntime: day1Scene?.runtime, dispose: disposeImported };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "未知GLB导入错误";
    const readiness: FormalAssetReadinessState = /404|not found|无法加载/i.test(detail) ? "MISSING" : "ERROR";
    if (isM35Asset(slotId)) formalAssetReadiness.set(slotId, { state: readiness, detail, detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });
    if (isDay1FormalSceneId(slotId)) day1FormalSceneReadiness.set(slotId, { state: readiness, detail, textures: "UNKNOWN" });
    return { slotId, status: "failed", formalAssetReady: false, readiness, loadedMeshCount: 0, error: detail, detectedAnimations: [] };
  }
};
