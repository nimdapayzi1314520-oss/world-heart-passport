/** M3.5 的唯一正式 GLB 语义合同；游戏代码只引用语义，不引用 Blender 的偶然层级路径。 */
import rawManifest from "../../../../assets/3d/FORMAL_ASSET_MANIFEST.json";

export type Formal3DAssetId = "player_rig" | "davis_rig" | "times_square_day1";
export type Formal3DAssetType = "character" | "environment";
export type SemanticNodeMap = Record<string, string[]>;
export type Formal3DAssetContract = {
  id: Formal3DAssetId;
  path: string;
  type: Formal3DAssetType;
  requiredAnimations?: string[];
  semanticNodes: SemanticNodeMap;
  boundingDiagonalRange: { min: number; max: number };
  rootScaleRange: { min: number; max: number };
  requireTextures: boolean;
};

type RawManifest = { version: string; coordinateSystem: { unit: string; up: string; forward: string }; required: Record<string, Formal3DAssetContract> };
export const FORMAL_3D_ASSET_MANIFEST = rawManifest as RawManifest;
export const FORMAL_3D_CONTRACTS = Object.values(FORMAL_3D_ASSET_MANIFEST.required);
export const FORMAL_3D_ASSET_IDS: Formal3DAssetId[] = FORMAL_3D_CONTRACTS.map((asset) => asset.id);
export const FORMAL_3D_BY_ID = Object.fromEntries(FORMAL_3D_CONTRACTS.map((asset) => [asset.id, asset])) as Record<Formal3DAssetId, Formal3DAssetContract>;

const normalized = (value: string): string => value.trim().toLowerCase();

export const resolveSemanticNodeName = (contract: Formal3DAssetContract, semanticId: string, availableNodeNames: string[]): string | null => {
  const aliases = contract.semanticNodes[semanticId] ?? [];
  const available = new Map(availableNodeNames.map((name) => [normalized(name), name]));
  return aliases.map((alias) => available.get(normalized(alias))).find((name): name is string => Boolean(name)) ?? null;
};

export const missingSemanticNodeIds = (contract: Formal3DAssetContract, availableNodeNames: string[]): string[] => Object.keys(contract.semanticNodes).filter((semanticId) => !resolveSemanticNodeName(contract, semanticId, availableNodeNames));
