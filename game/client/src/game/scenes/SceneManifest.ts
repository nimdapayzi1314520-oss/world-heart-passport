/** M3.4：Day 1场景的可验证清单合同。作者化场景归属各自清单，WorldFactory只保留通用代理原语。 */
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { GameStage } from "../GameState";
import { ACTIVE_SCENE_MANIFEST_VERSION } from "../MilestoneContract";

export type DayOnePlayableStage = Extract<GameStage, "study" | "harbor" | "times_square" | "hotel_lobby" | "hotel_room">;
export type VectorDefinition = { x: number; y: number; z: number };
export type BoundsDefinition = { minX: number; maxX: number; minZ: number; maxZ: number };
export type RouteNodeDefinition = { id: string; position: VectorDefinition; label: string };
export type NavigationDefinition = { mode: "ENGINEERING_BOUNDS" | "NAVMESH"; bounds: BoundsDefinition; slopeLimitDegrees?: number; agentRadius?: number; blockedZones?: BoundsDefinition[]; routeNodes?: RouteNodeDefinition[] };
export type NpcSpawnDefinition = { id: string; position: VectorDefinition; assetStatus: "DEV_PROXY" | "MISSING_FORMAL"; cullDistance?: number };
export type InteractionDefinition = { id: string; position: VectorDefinition; radius: number; mode: "CONTEXTUAL" | "AUTOMATIC"; requiredStoryFlags: string[] };
export type TransitionDefinition = { id: string; targetStage: GameStage; requiredStoryFlags: string[] };
export type SceneBuildContext = import("../WorldFactory").DevProxyContext;

export interface SceneManifest {
  sceneId: string;
  stage: DayOnePlayableStage;
  /** Historical authoring marker is accepted at source; SceneRegistry normalizes active runtime manifests. */
  version: typeof ACTIVE_SCENE_MANIFEST_VERSION | "m2.1";
  environmentAssets: string[];
  formalAssets: string[];
  devProxyAssets: string[];
  playerSpawn: VectorDefinition;
  bounds: BoundsDefinition;
  npcSpawns: NpcSpawnDefinition[];
  interactionNodes: InteractionDefinition[];
  triggerVolumes: InteractionDefinition[];
  colliders: Array<{ id: string; bounds: BoundsDefinition }>;
  navigation: NavigationDefinition;
  cameraVolumes: Array<{ id: string; bounds: BoundsDefinition }>;
  lightingPreset: string;
  audioZones: Array<{ id: string; status: "MISSING_FORMAL" }>;
  transitions: TransitionDefinition[];
  storyRequirements: string[];
  storyEffects: string[];
  singletonEntities?: string[];
  performanceBudget: { drawCalls: number; triangles: number; characterCount: number; lights: number; shadowCasters?: number; textureMemoryMb?: number; activeNpcCount?: number; sceneLoadTimeMs?: number; targetFps?: number };
  buildDevProxy(context: SceneBuildContext): void;
}

export const manifestNodeMap = (manifest: SceneManifest): Record<string, VectorDefinition> => Object.fromEntries([...manifest.interactionNodes, ...manifest.triggerVolumes].map((node) => [node.id, node.position]));

export const validateManifest = (manifest: SceneManifest): string[] => {
  const errors: string[] = [];
  if (!manifest.sceneId || !manifest.playerSpawn || !manifest.bounds) errors.push("缺少场景ID、玩家出生点或边界。");
  if (!manifest.transitions.length) errors.push("场景必须至少定义一个过渡。");
  const ids = [...manifest.interactionNodes, ...manifest.triggerVolumes].map((node) => node.id);
  if (new Set(ids).size !== ids.length) errors.push("交互或触发器ID重复。");
  if (manifest.singletonEntities && new Set(manifest.singletonEntities).size !== manifest.singletonEntities.length) errors.push("场景单例实体重复。");
  if (!manifest.storyRequirements) errors.push("缺少故事前置条件字段。");
  return errors;
};

export type LoadedWorld = { root: TransformNode; scene: Scene; manifest: SceneManifest; spawn: VectorDefinition; bounds: BoundsDefinition; anchors: Record<string, VectorDefinition> };
