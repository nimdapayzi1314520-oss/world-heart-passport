/** Day 1 发布资产合同；只描述真实交付槽位，不把 DEV_PROXY 或锁定全景升级为正式 3D。 */
import rawContract from "../../../../assets/DAY1_RELEASE_ASSET_CONTRACT.json";
import type { DayOnePlayableStage } from "../scenes/SceneManifest";
import type { SemanticNodeMap } from "./formal3DContract";

export type Day1FormalSceneId = "butler_study" | "new_york_harbor_day1" | "heartline_lobby" | "heartline_room";
export type Day1InteractionAnchorContract = { aliases: string[]; radiusMeters: number };
export type Day1FormalSceneContract = {
  id: Day1FormalSceneId;
  stage: Exclude<DayOnePlayableStage, "times_square">;
  path: string;
  type: "environment";
  minimumMeshCount: number;
  minimumCollisionMeshes: number;
  semanticNodes: SemanticNodeMap;
  interactionAnchors: Record<string, Day1InteractionAnchorContract>;
  boundingDiagonalRange: { min: number; max: number };
  rootScaleRange: { min: number; max: number };
  requireTextures: boolean;
  runtimeEvidencePath: string;
};

type RawContract = {
  schemaVersion: number;
  version: string;
  coordinateSystem: { unit: string; up: string; forward: string };
  requiredScenes: Record<string, Day1FormalSceneContract>;
  requiredCharacters: Record<string, { id: string; path: string; requiredAnimations: string[]; runtimeEvidencePath: string }>;
  requiredAudio: Record<string, { id: string; path: string }>;
};

export const DAY1_RELEASE_ASSET_CONTRACT = rawContract as RawContract;
export const DAY1_FORMAL_SCENE_CONTRACTS = Object.values(DAY1_RELEASE_ASSET_CONTRACT.requiredScenes);
export const DAY1_FORMAL_SCENE_IDS: Day1FormalSceneId[] = DAY1_FORMAL_SCENE_CONTRACTS.map((scene) => scene.id);
export const DAY1_FORMAL_SCENE_BY_ID = Object.fromEntries(DAY1_FORMAL_SCENE_CONTRACTS.map((scene) => [scene.id, scene])) as Record<Day1FormalSceneId, Day1FormalSceneContract>;

export const isDay1FormalSceneId = (id: string): id is Day1FormalSceneId => DAY1_FORMAL_SCENE_IDS.includes(id as Day1FormalSceneId);

export const flattenedDay1SceneSemanticNodes = (contract: Day1FormalSceneContract): SemanticNodeMap => ({
  ...contract.semanticNodes,
  ...Object.fromEntries(Object.entries(contract.interactionAnchors).map(([anchorId, anchor]) => [`interaction:${anchorId}`, anchor.aliases])),
});

const normalized = (value: string): string => value.trim().toLowerCase();

export const resolveDay1SceneSemanticName = (contract: Day1FormalSceneContract, semanticId: string, availableNodeNames: string[]): string | null => {
  const aliases = flattenedDay1SceneSemanticNodes(contract)[semanticId] ?? [];
  const available = new Map(availableNodeNames.map((name) => [normalized(name), name]));
  return aliases.map((alias) => available.get(normalized(alias))).find((name): name is string => Boolean(name)) ?? null;
};

export const missingDay1SceneSemanticIds = (contract: Day1FormalSceneContract, availableNodeNames: string[]): string[] =>
  Object.keys(flattenedDay1SceneSemanticNodes(contract)).filter((semanticId) => !resolveDay1SceneSemanticName(contract, semanticId, availableNodeNames));
