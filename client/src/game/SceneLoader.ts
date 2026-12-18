/** M3.5 Step 2：SceneLoader读取清单、隔离代理/正式根节点，并通过LevelAssetLease卸载当前场景。 */
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { GameStage } from "./GameState";
import { createDevProxyContext, type DevProxyContext } from "./WorldFactory";
import { createNavigationRuntime, type NavigationRuntime } from "./NavigationSystem";
import { NpcPool } from "./NpcPool";
import { getDay1Manifest } from "./scenes/SceneRegistry";
import { manifestNodeMap, type DayOnePlayableStage, type LoadedWorld, validateManifest } from "./scenes/SceneManifest";
import { tryLoadFormalAsset, type FormalLoadResult } from "./FormalAssetLoader";
import { DavisActor } from "./DavisActor";
import { loadStage5TimesSquareCandidate, type Stage5ReviewReport } from "./Stage5TimesSquareReview";
import type { FormalDay1SceneRuntime } from "./FormalDay1SceneIntegration";
import { loadStage4DHarborCandidate, type Stage4DHarborReviewReport } from "./Stage4DHarborReview";
import { loadStage4EStudyCandidate, type Stage4EStudyReviewReport } from "./Stage4EStudyReview";
import { loadLobbyDevCandidate, loadStage4FLobbyCandidate, type Stage4FLobbyReviewReport } from "./Stage4FLobbyReview";
import { LevelAssetLease } from "./LevelAssetLease";
import { HEARTLINE_APPROACH } from "./FormalTimesSquareIntegration";

export type EnvironmentMode = "LOADING" | "DEV_PROXY" | "DEV_CANDIDATE" | "FORMAL" | "FORMAL_REQUIRED_BLOCKED" | "STAGE5_REVIEW" | "STAGE4D_REVIEW" | "STAGE4E_REVIEW" | "STAGE4F_REVIEW";
export type EnvironmentSettlement = { mode: Exclude<EnvironmentMode, "LOADING">; formal: FormalLoadResult; review?: Stage5ReviewReport | Stage4DHarborReviewReport | Stage4EStudyReviewReport | Stage4FLobbyReviewReport };
export type SceneLoadOptions = { stage5TimesSquareReview?: boolean; stage4DHarborReview?: boolean; stage4EStudyReview?: boolean; stage4FLobbyReview?: boolean; hotelLobbyDevCandidate?: boolean; requiredFormalEnvironment?: boolean };
export type WorldLayout = {
  root: TransformNode;
  proxyRoot: TransformNode;
  formalRoot: TransformNode;
  reviewRoot: TransformNode;
  levelAssetLease: LevelAssetLease;
  manifestId: string;
  spawn: Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  navigation: NavigationRuntime;
  npcPool: NpcPool;
  davisActor: DavisActor | null;
  davisInteractionRadius: number;
  interactionRadii: Record<string, number>;
  devProxy: DevProxyContext;
  anchors: Record<string, Vector3>;
  environmentMode: EnvironmentMode;
  formalSlotId: string;
  formalAssetResult: FormalLoadResult | null;
  stage5ReviewReport: Stage5ReviewReport | null;
  stage4DHarborReviewReport: Stage4DHarborReviewReport | null;
  stage4EStudyReviewReport: Stage4EStudyReviewReport | null;
  stage4FLobbyReviewReport: Stage4FLobbyReviewReport | null;
  environmentSettled: Promise<EnvironmentSettlement>;
};

export const applyDay1SceneRuntime = (layout: Pick<WorldLayout, "spawn" | "navigation" | "bounds" | "anchors" | "interactionRadii">, runtime: FormalDay1SceneRuntime): void => {
  layout.spawn.copyFrom(runtime.spawn);
  layout.navigation = runtime.navigation;
  layout.bounds = { minX: runtime.cameraBounds.minX, maxX: runtime.cameraBounds.maxX, minZ: runtime.cameraBounds.minZ, maxZ: runtime.cameraBounds.maxZ };
  for (const [anchorId, position] of Object.entries(runtime.anchors)) layout.anchors[anchorId] = position.clone();
  Object.assign(layout.interactionRadii, runtime.interactionRadii);
};

export const applyTimesSquareRuntime = (layout: Pick<WorldLayout, "spawn" | "navigation" | "bounds" | "anchors" | "interactionRadii" | "davisActor" | "davisInteractionRadius">, runtime: NonNullable<FormalLoadResult["environmentRuntime"]>): void => {
  layout.spawn.copyFrom(runtime.spawn);
  layout.navigation = runtime.navigation;
  layout.bounds = { minX: runtime.cameraBounds.minX, maxX: runtime.cameraBounds.maxX, minZ: runtime.cameraBounds.minZ, maxZ: runtime.cameraBounds.maxZ };
  layout.anchors.davis_day1_first_encounter_trigger = runtime.interactionAnchor.clone();
  layout.anchors.hotel = new Vector3(HEARTLINE_APPROACH.x, runtime.spawn.y, HEARTLINE_APPROACH.z);
  layout.davisActor?.root.position.copyFrom(runtime.davisAnchor);
  layout.davisInteractionRadius = runtime.interactionRadius;
  layout.interactionRadii.davis_day1_first_encounter_trigger = runtime.interactionRadius;
};

export const applyFormalSceneSwap = (proxyRoot: TransformNode, formalRoot: TransformNode, devProxy: Pick<DevProxyContext, "dispose">, result: FormalLoadResult): void => {
  if (result.status === "loaded" && result.formalAssetReady && result.loadedMeshCount > 0) {
    formalRoot.setEnabled(true);
    proxyRoot.setEnabled(false);
    devProxy.dispose();
    return;
  }
  formalRoot.setEnabled(false);
  proxyRoot.setEnabled(true);
};

export const applyStage5ReviewSwap = (proxyRoot: TransformNode, formalRoot: TransformNode, reviewRoot: TransformNode, devProxy: Pick<DevProxyContext, "dispose">, ready: boolean): void => {
  formalRoot.setEnabled(false);
  reviewRoot.setEnabled(ready);
  proxyRoot.setEnabled(!ready);
  if (ready) devProxy.dispose();
};

export class SceneLoader {
  load(scene: Scene, stage: DayOnePlayableStage, options: SceneLoadOptions = {}): WorldLayout {
    const manifest = getDay1Manifest(stage);
    const errors = validateManifest(manifest);
    if (errors.length) throw new Error(`场景清单 ${manifest.sceneId} 不可加载：${errors.join(" ")}`);
    const root = new TransformNode(`world_${manifest.sceneId}`, scene);
    const levelAssetLease = new LevelAssetLease(manifest.sceneId);
    levelAssetLease.addCleanup("world-root", () => root.dispose(false, false));
    const proxyRoot = new TransformNode(`proxy_${manifest.sceneId}`, scene);
    proxyRoot.parent = root;
    const formalRoot = new TransformNode(`formal_${manifest.sceneId}`, scene);
    formalRoot.parent = root;
    formalRoot.setEnabled(false);
    const reviewRoot = new TransformNode(`candidate_review_${manifest.sceneId}`, scene);
    reviewRoot.parent = root;
    reviewRoot.setEnabled(false);
    const devProxy = createDevProxyContext(scene, proxyRoot);
    manifest.buildDevProxy(devProxy);
    levelAssetLease.addCleanup("dev-proxy", () => devProxy.dispose());
    const formalSlot = ({ study: "butler_study", harbor: "new_york_harbor_day1", times_square: "times_square_day1", hotel_lobby: "heartline_lobby", hotel_room: "heartline_room" } as const)[stage];
    const npcPool = new NpcPool(scene, root, manifest.npcSpawns);
    const davisSpawn = stage === "times_square" ? manifest.npcSpawns.find((spawn) => spawn.id === "davis") : undefined;
    const davisActor = davisSpawn
      ? new DavisActor(scene, root, new Vector3(davisSpawn.position.x, davisSpawn.position.y, davisSpawn.position.z))
      : null;
    levelAssetLease.addCleanup("davis-actor", () => davisActor?.dispose());
    levelAssetLease.addCleanup("npc-pool", () => npcPool.dispose());
    let formalAssetDispose: (() => void) | null = null;
    let reviewAssetDispose: (() => void) | null = null;
    let devCandidateDispose: (() => void) | null = null;
    const nodes = manifestNodeMap(manifest);
    const stage5ReviewEnabled = stage === "times_square" && Boolean(options.stage5TimesSquareReview);
    const harborReviewEnabled = stage === "harbor" && Boolean(options.stage4DHarborReview);
    const studyReviewEnabled = stage === "study" && Boolean(options.stage4EStudyReview);
    const lobbyReviewEnabled = stage === "hotel_lobby" && Boolean(options.stage4FLobbyReview);
    const reviewEnabled = stage5ReviewEnabled || harborReviewEnabled || studyReviewEnabled || lobbyReviewEnabled;
    const layout: WorldLayout = {
      root,
      proxyRoot,
      formalRoot,
      reviewRoot,
      levelAssetLease,
      manifestId: manifest.sceneId,
      spawn: new Vector3(manifest.playerSpawn.x, manifest.playerSpawn.y, manifest.playerSpawn.z),
      bounds: { ...manifest.bounds },
      navigation: createNavigationRuntime(manifest.navigation),
      npcPool,
      davisActor,
      davisInteractionRadius: manifest.triggerVolumes.find((trigger) => trigger.id === "davis_day1_first_encounter_trigger")?.radius ?? 2.9,
      interactionRadii: Object.fromEntries([...manifest.interactionNodes, ...manifest.triggerVolumes].map((node) => [node.id, node.radius])),
      devProxy,
      anchors: Object.fromEntries(Object.entries(nodes).map(([id, position]) => [id, new Vector3(position.x, position.y, position.z)])),
      environmentMode: "LOADING",
      formalSlotId: formalSlot,
      formalAssetResult: null,
      stage5ReviewReport: stage5ReviewEnabled ? { state: "LOADING", source: "/__stage5__/times_square_day1_candidate.glb", assetStatus: "FORMAL_CANDIDATE", formalAssetReady: false, errors: [] } : null,
      stage4DHarborReviewReport: harborReviewEnabled ? { state: "LOADING", source: "/__stage4d__/new_york_harbor_day1_candidate.glb", assetStatus: "FORMAL_CANDIDATE", formalAssetReady: false, errors: [] } : null,
      stage4EStudyReviewReport: studyReviewEnabled ? { state: "LOADING", source: "/__stage4e__/butler_study_candidate.glb", assetStatus: "FORMAL_CANDIDATE", formalAssetReady: false, errors: [] } : null,
      stage4FLobbyReviewReport: lobbyReviewEnabled ? { state: "LOADING", source: "/__stage4f__/heartline_lobby_candidate.glb", assetStatus: "FORMAL_CANDIDATE", formalAssetReady: false, errors: [] } : null,
      environmentSettled: Promise.resolve({ mode: "DEV_PROXY", formal: { slotId: formalSlot, status: "failed", formalAssetReady: false, readiness: "MISSING", loadedMeshCount: 0, detectedAnimations: [] } }),
    };

    const formalPromise = tryLoadFormalAsset(scene, formalRoot, formalSlot);
    levelAssetLease.addCleanup("formal-asset", () => formalAssetDispose?.());
    const lobbyDevCandidateEnabled = stage === "hotel_lobby" && Boolean(options.hotelLobbyDevCandidate);
    if (!reviewEnabled && lobbyDevCandidateEnabled) {
      const candidatePromise = loadLobbyDevCandidate(scene, reviewRoot);
      levelAssetLease.addCleanup("dev-lobby-candidate", () => devCandidateDispose?.());
      layout.environmentSettled = Promise.all([formalPromise, candidatePromise]).then(([formal, candidate]) => {
        formalAssetDispose = formal.dispose ?? null;
        devCandidateDispose = candidate.dispose;
        if (root.isDisposed()) {
          formal.dispose?.();
          candidate.dispose();
          return { mode: "DEV_PROXY" as const, formal };
        }
        root.metadata = { ...(root.metadata || {}), formalLoad: formal, devCandidate: { status: candidate.status, error: candidate.error } };
        layout.formalAssetResult = formal;
        if (formal.status === "loaded" && formal.formalAssetReady) {
          candidate.dispose();
          reviewRoot.setEnabled(false);
          if (formal.day1SceneRuntime) applyDay1SceneRuntime(layout, formal.day1SceneRuntime);
          applyFormalSceneSwap(proxyRoot, formalRoot, devProxy, formal);
          layout.environmentMode = "FORMAL";
          return { mode: "FORMAL" as const, formal };
        }
        formalRoot.setEnabled(false);
        if (candidate.status === "loaded" && candidate.runtime) {
          applyDay1SceneRuntime(layout, candidate.runtime);
          applyStage5ReviewSwap(proxyRoot, formalRoot, reviewRoot, devProxy, true);
          layout.environmentMode = "DEV_CANDIDATE";
          return { mode: "DEV_CANDIDATE" as const, formal };
        }
        applyStage5ReviewSwap(proxyRoot, formalRoot, reviewRoot, devProxy, false);
        layout.environmentMode = "DEV_PROXY";
        return { mode: "DEV_PROXY" as const, formal };
      });
      return layout;
    }
    if (!reviewEnabled) {
      layout.environmentSettled = formalPromise.then((formal) => {
        formalAssetDispose = formal.dispose ?? null;
        if (root.isDisposed()) {
          formal.dispose?.();
          return { mode: "DEV_PROXY" as const, formal };
        }
        root.metadata = { ...(root.metadata || {}), formalLoad: formal };
        layout.formalAssetResult = formal;
        if (formal.status === "loaded" && formal.formalAssetReady && formal.environmentRuntime) applyTimesSquareRuntime(layout, formal.environmentRuntime);
        if (formal.status === "loaded" && formal.formalAssetReady && formal.day1SceneRuntime) applyDay1SceneRuntime(layout, formal.day1SceneRuntime);
        const formalRequired = Boolean(options.requiredFormalEnvironment) && (stage === "harbor" || stage === "times_square");
        if (formalRequired && !(formal.status === "loaded" && formal.formalAssetReady)) {
          formalRoot.setEnabled(false);
          proxyRoot.setEnabled(false);
          devProxy.dispose();
          layout.environmentMode = "FORMAL_REQUIRED_BLOCKED";
          return { mode: "FORMAL_REQUIRED_BLOCKED" as const, formal };
        }
        applyFormalSceneSwap(proxyRoot, formalRoot, devProxy, formal);
        layout.environmentMode = formal.status === "loaded" && formal.formalAssetReady ? "FORMAL" : "DEV_PROXY";
        return { mode: layout.environmentMode as "FORMAL" | "DEV_PROXY", formal };
      });
      return layout;
    }

    const reviewPromise = lobbyReviewEnabled
      ? loadStage4FLobbyCandidate(scene, reviewRoot).then((review) => ({ kind: "lobby" as const, review }))
      : studyReviewEnabled
        ? loadStage4EStudyCandidate(scene, reviewRoot).then((review) => ({ kind: "study" as const, review }))
        : harborReviewEnabled
          ? loadStage4DHarborCandidate(scene, reviewRoot).then((review) => ({ kind: "harbor" as const, review }))
          : loadStage5TimesSquareCandidate(scene, reviewRoot).then((review) => ({ kind: "times_square" as const, review }));
    levelAssetLease.addCleanup("candidate-review", () => reviewAssetDispose?.());
    layout.environmentSettled = Promise.all([formalPromise, reviewPromise]).then(([formal, candidateReview]) => {
      const { kind, review } = candidateReview;
      formalAssetDispose = formal.dispose ?? null;
      reviewAssetDispose = review.dispose;
      if (root.isDisposed()) {
        formal.dispose?.();
        review.dispose();
        return { mode: "DEV_PROXY" as const, formal, review: review.report };
      }
      root.metadata = { ...(root.metadata || {}), formalLoad: formal, candidateReview: review.report };
      layout.formalAssetResult = formal;
      if (kind === "times_square") layout.stage5ReviewReport = review.report;
      else if (kind === "harbor") layout.stage4DHarborReviewReport = review.report;
      else if (kind === "study") layout.stage4EStudyReviewReport = review.report;
      else layout.stage4FLobbyReviewReport = review.report;
      if (formal.status === "loaded" && formal.formalAssetReady) {
        review.dispose();
        reviewRoot.setEnabled(false);
        if (formal.environmentRuntime) applyTimesSquareRuntime(layout, formal.environmentRuntime);
        if (formal.day1SceneRuntime) applyDay1SceneRuntime(layout, formal.day1SceneRuntime);
        applyFormalSceneSwap(proxyRoot, formalRoot, devProxy, formal);
        layout.environmentMode = "FORMAL";
        return { mode: "FORMAL" as const, formal, review: review.report };
      }
      formalRoot.setEnabled(false);
      if (review.status === "loaded" && review.runtime) {
        if (kind === "times_square") applyTimesSquareRuntime(layout, review.runtime);
        else applyDay1SceneRuntime(layout, review.runtime);
        applyStage5ReviewSwap(proxyRoot, formalRoot, reviewRoot, devProxy, true);
        layout.environmentMode = kind === "times_square" ? "STAGE5_REVIEW" : kind === "harbor" ? "STAGE4D_REVIEW" : kind === "study" ? "STAGE4E_REVIEW" : "STAGE4F_REVIEW";
        return { mode: layout.environmentMode as "STAGE5_REVIEW" | "STAGE4D_REVIEW" | "STAGE4E_REVIEW" | "STAGE4F_REVIEW", formal, review: review.report };
      }
      applyStage5ReviewSwap(proxyRoot, formalRoot, reviewRoot, devProxy, false);
      layout.environmentMode = "DEV_PROXY";
      return { mode: "DEV_PROXY" as const, formal, review: review.report };
    });
    return layout;
  }

  unload(layout: WorldLayout | null): void { layout?.levelAssetLease.release(); }
  isPlayableStage(stage: GameStage): stage is DayOnePlayableStage { return ["study", "harbor", "times_square", "hotel_lobby", "hotel_room"].includes(stage); }
}
