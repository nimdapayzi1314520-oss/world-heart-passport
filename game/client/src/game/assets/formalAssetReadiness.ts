/** M3.5：关键正式资产的运行时状态；READY 才能参与正式垂直切片。 */
import { FORMAL_3D_ASSET_IDS, type Formal3DAssetId } from "./formal3DContract";

export type FormalAssetReadinessState = "MISSING" | "LOADING" | "INVALID" | "READY" | "ERROR";
export type FormalAssetReadiness = { id: Formal3DAssetId; state: FormalAssetReadinessState; formalAssetReady: boolean; detail?: string; detectedAnimations: string[]; skeleton: "PASS" | "FAIL" | "UNKNOWN"; textures: "PASS" | "FAIL" | "UNKNOWN" };

const initial = (id: Formal3DAssetId): FormalAssetReadiness => ({ id, state: "MISSING", formalAssetReady: false, detectedAnimations: [], skeleton: "UNKNOWN", textures: "UNKNOWN" });

export class FormalAssetReadinessStore {
  private readonly records = new Map<Formal3DAssetId, FormalAssetReadiness>(FORMAL_3D_ASSET_IDS.map((id) => [id, initial(id)]));

  set(id: Formal3DAssetId, patch: Omit<FormalAssetReadiness, "id" | "formalAssetReady"> & { formalAssetReady?: boolean }): void {
    const state = patch.state;
    this.records.set(id, { id, ...patch, formalAssetReady: state === "READY" && Boolean(patch.formalAssetReady) });
  }

  get(id: Formal3DAssetId): FormalAssetReadiness { return { ...(this.records.get(id) ?? initial(id)), detectedAnimations: [...(this.records.get(id)?.detectedAnimations ?? [])] }; }
  snapshot(): FormalAssetReadiness[] { return FORMAL_3D_ASSET_IDS.map((id) => this.get(id)); }
  get formal3DReady(): boolean { return FORMAL_3D_ASSET_IDS.every((id) => this.get(id).state === "READY" && this.get(id).formalAssetReady); }
}

export const formalAssetReadiness = new FormalAssetReadinessStore();
