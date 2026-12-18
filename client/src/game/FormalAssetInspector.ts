/** M3.5：仅开发环境显示的正式资产检查器文本模型。 */
import type { FormalAssetReadiness } from "./assets/formalAssetReadiness";

export const formatFormalAssetInspector = (assets: FormalAssetReadiness[], formal3DReady: boolean, runtimeDetails: string[] = []): string => [
  `FORMAL 3D: ${formal3DReady ? "READY" : "NOT READY"}`,
  ...assets.map((asset) => `${asset.id}: ${asset.state} | Anim: ${asset.detectedAnimations.join(", ") || "—"} | Skeleton: ${asset.skeleton} | Textures: ${asset.textures}${asset.detail ? ` | ${asset.detail}` : ""}`),
  ...runtimeDetails,
  runtimeDetails.length ? "Activation rule: current formalRoot is enabled only after the scene-specific runtime contract passes." : "Activation rule: formalRoot remains disabled until the current scene contract is READY.",
].join("\n");
