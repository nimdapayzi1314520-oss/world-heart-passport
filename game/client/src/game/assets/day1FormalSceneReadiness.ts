/** Stage 4C 正式场景状态独立于 M3.5 三资产垂直切片，不改变已锁定的 M3.5 aggregate。 */
import { DAY1_FORMAL_SCENE_IDS, type Day1FormalSceneId } from "./day1ReleaseAssetContract";
import type { FormalAssetReadinessState } from "./formalAssetReadiness";

export type Day1FormalSceneReadiness = {
  id: Day1FormalSceneId;
  state: FormalAssetReadinessState;
  formalAssetReady: boolean;
  detail?: string;
  textures: "PASS" | "FAIL" | "UNKNOWN";
};

const initial = (id: Day1FormalSceneId): Day1FormalSceneReadiness => ({ id, state: "MISSING", formalAssetReady: false, textures: "UNKNOWN" });

export class Day1FormalSceneReadinessStore {
  private readonly records = new Map<Day1FormalSceneId, Day1FormalSceneReadiness>(DAY1_FORMAL_SCENE_IDS.map((id) => [id, initial(id)]));

  set(id: Day1FormalSceneId, patch: Omit<Day1FormalSceneReadiness, "id" | "formalAssetReady"> & { formalAssetReady?: boolean }): void {
    this.records.set(id, { id, ...patch, formalAssetReady: patch.state === "READY" && Boolean(patch.formalAssetReady) });
  }

  get(id: Day1FormalSceneId): Day1FormalSceneReadiness { return { ...(this.records.get(id) ?? initial(id)) }; }
  snapshot(): Day1FormalSceneReadiness[] { return DAY1_FORMAL_SCENE_IDS.map((id) => this.get(id)); }
  get allReady(): boolean { return DAY1_FORMAL_SCENE_IDS.every((id) => this.get(id).state === "READY" && this.get(id).formalAssetReady); }
}

export const day1FormalSceneReadiness = new Day1FormalSceneReadinessStore();
