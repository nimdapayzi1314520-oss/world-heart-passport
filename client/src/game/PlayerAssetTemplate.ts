/** M3.5 Step 3：Player 专属的单一当前头像模板；不缓存其他关卡或角色资产。 */
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { AvatarDescriptor } from "./AvatarDescriptor";
import { normalizeAvatar } from "./AvatarDescriptor";
import type { FormalPlayerLoadResult } from "./FormalPlayerAsset";
import { loadPlayerAsset } from "./R3PlayerCandidateAsset";

export type PlayerTemplateLoader = (scene: Scene, parent: TransformNode, avatar: AvatarDescriptor, signal?: AbortSignal) => Promise<FormalPlayerLoadResult>;
export type PlayerTemplateInstance = {
  status: "loaded" | "failed";
  readiness: FormalPlayerLoadResult["readiness"];
  playerAssetReady: boolean;
  assetStatus: FormalPlayerLoadResult["assetStatus"];
  formalAssetReady: boolean;
  animationGroups: AnimationGroup[];
  error?: string;
  /** Releases only this mounted instance; the shared template remains owned by the manager. */
  release: () => void;
};

type PlayerTemplateRecord = {
  controller: AbortController;
  key: string;
  root: TransformNode;
  loadPromise: Promise<FormalPlayerLoadResult>;
  result: FormalPlayerLoadResult | null;
  instanceCount: number;
  invalidated: boolean;
};

export const playerAssetTemplateKey = (avatar: AvatarDescriptor): string => {
  const normalized = normalizeAvatar(avatar);
  return `player_rig:${normalized.gender}:${normalized.hairId}:${normalized.outfitId}`;
};
const failedResult = (error = "玩家模板加载失败"): FormalPlayerLoadResult => ({ status: "failed", readiness: "ERROR", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error, dispose: () => undefined });

export class PlayerAssetTemplateManager {
  private active: PlayerTemplateRecord | null = null;
  private disposed = false;

  get activeTemplateKey(): string | null { return this.active?.key ?? null; }
  get hasActiveTemplate(): boolean { return this.active !== null && !this.active.invalidated; }

  async acquire(scene: Scene, avatar: AvatarDescriptor, parent: TransformNode, loader: PlayerTemplateLoader = loadPlayerAsset): Promise<PlayerTemplateInstance> {
    if (this.disposed) return this.failedInstance("Player 模板管理器已释放");
    const key = playerAssetTemplateKey(avatar);
    if (this.active && this.active.key !== key) this.invalidate();
    const record = this.active ?? this.beginLoad(scene, key, avatar, loader);
    const result = await record.loadPromise;
    if (record.invalidated || this.active !== record || this.disposed) {
      // The stale loader owns any partial import until it settles; clean it here,
      // never promote it to the current template.
      result.dispose();
      record.root.dispose(false, true);
      return this.failedInstance("Player 模板结果已过期");
    }
    record.result = result;
    if (result.status !== "loaded" || !result.playerAssetReady) record.root.setEnabled(false);
    else {
      record.root.parent = parent;
      record.root.setEnabled(true);
    }
    record.instanceCount += 1;
    let released = false;
    return {
      status: result.status,
      readiness: result.readiness,
      playerAssetReady: result.playerAssetReady,
      assetStatus: result.assetStatus,
      formalAssetReady: result.formalAssetReady,
      animationGroups: result.animationGroups,
      error: result.error,
      release: () => {
        if (released) return;
        released = true;
        record.instanceCount = Math.max(0, record.instanceCount - 1);
        if (!record.invalidated && record.instanceCount === 0) {
          record.root.setEnabled(false);
          record.root.parent = null;
        }
      },
    };
  }

  invalidate(): void {
    const record = this.active;
    if (!record) return;
    this.active = null;
    record.invalidated = true;
    record.controller.abort();
    record.root.setEnabled(false);
    if (record.result) {
      record.result.dispose();
      record.result = null;
      record.root.dispose(false, true);
    }
    // If loading is still in flight, its completion handler performs the same
    // cleanup after Babylon has finished any partial import.
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.invalidate();
  }

  private beginLoad(scene: Scene, key: string, avatar: AvatarDescriptor, loader: PlayerTemplateLoader): PlayerTemplateRecord {
    const root = new TransformNode("player_asset_template_root", scene);
    root.setEnabled(false);
    const record = { controller: new AbortController(), key, root, result: null, instanceCount: 0, invalidated: false, loadPromise: Promise.resolve(failedResult()) } as PlayerTemplateRecord;
    record.loadPromise = loader(scene, root, avatar, record.controller.signal).catch((error) => failedResult(error instanceof Error ? error.message : "玩家模板加载失败"));
    this.active = record;
    return record;
  }

  private failedInstance(error: string): PlayerTemplateInstance {
    return { status: "failed", readiness: "ERROR", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], error, release: () => undefined };
  }
}
