/** Stage 4C：非 Times Square 的 Day 1 正式场景共用同一套语义、落地、导航与互动锚点验收。 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Ray } from "@babylonjs/core/Culling/ray";
import type { Scene } from "@babylonjs/core/scene";
import { createNavigationRuntime, type NavigationRuntime } from "./NavigationSystem";
import type { BoundsDefinition } from "./scenes/SceneManifest";
import {
  DAY1_FORMAL_SCENE_BY_ID,
  isDay1FormalSceneId,
  missingDay1SceneSemanticIds,
  resolveDay1SceneSemanticName,
  type Day1FormalSceneContract,
  type Day1FormalSceneId,
} from "./assets/day1ReleaseAssetContract";

export type Day1SceneWorldBounds = BoundsDefinition & { minY: number; maxY: number };
export type FormalDay1SceneRuntime = {
  slotId: Day1FormalSceneId;
  spawn: Vector3;
  navigation: NavigationRuntime;
  cameraBounds: Day1SceneWorldBounds;
  anchors: Record<string, Vector3>;
  interactionRadii: Record<string, number>;
};
export type Day1SceneImportedNodes = { meshes: AbstractMesh[]; transformNodes: TransformNode[] };
export type Day1SceneRuntimeInspection = {
  errors: string[];
  runtime?: FormalDay1SceneRuntime;
  semanticRoot?: TransformNode;
  helperMeshes: AbstractMesh[];
};
export type Day1SceneSpatialContract = {
  navigationBounds: BoundsDefinition;
  cameraBounds: Day1SceneWorldBounds;
  spawn: Vector3;
  spawnGroundY: number | null;
  anchors: Record<string, Vector3>;
  anchorGrounded: Record<string, boolean>;
  collisionBounds: BoundsDefinition[];
  minimumCollisionMeshes: number;
};

const normalized = (value: string): string => value.trim().toLowerCase();
const contains = (bounds: BoundsDefinition, x: number, z: number, margin = 0): boolean =>
  x >= bounds.minX + margin && x <= bounds.maxX - margin && z >= bounds.minZ + margin && z <= bounds.maxZ - margin;

const aggregateBounds = (root: TransformNode, meshes: AbstractMesh[]): Day1SceneWorldBounds | null => {
  const scoped = meshes.filter((mesh) => mesh.getTotalVertices() > 0 && (mesh === root || mesh.isDescendantOf(root)));
  if (!scoped.length) return null;
  const minimum = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const maximum = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  scoped.forEach((mesh) => {
    mesh.computeWorldMatrix(true);
    const box = mesh.getBoundingInfo().boundingBox;
    minimum.minimizeInPlace(box.minimumWorld);
    maximum.maximizeInPlace(box.maximumWorld);
  });
  return { minX: minimum.x, maxX: maximum.x, minY: minimum.y, maxY: maximum.y, minZ: minimum.z, maxZ: maximum.z };
};

const extrasOf = (node: TransformNode): Record<string, unknown> => {
  const metadata = node.metadata as { gltf?: { extras?: Record<string, unknown> }; extras?: Record<string, unknown> } | null;
  return metadata?.gltf?.extras ?? metadata?.extras ?? {};
};

const radiusOf = (node: TransformNode, fallback: number): number => {
  const value = extrasOf(node).radiusMeters;
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
};

export const isDay1SceneHelperMesh = (name: string): boolean => /^(collision_|navmesh$|camera_bounds$)/i.test(name);

export const resolveFormalDay1SceneBinding = (slotId: string, nodeNames: string[]): { binding?: Record<string, string>; errors: string[] } => {
  if (!isDay1FormalSceneId(slotId)) return { errors: [`未知 Day 1 正式场景槽：${slotId}`] };
  const contract = DAY1_FORMAL_SCENE_BY_ID[slotId];
  const missing = missingDay1SceneSemanticIds(contract, nodeNames);
  if (missing.length) return { errors: missing };
  const ids = [
    ...Object.keys(contract.semanticNodes),
    ...Object.keys(contract.interactionAnchors).map((anchorId) => `interaction:${anchorId}`),
  ];
  return {
    binding: Object.fromEntries(ids.map((semanticId) => [semanticId, resolveDay1SceneSemanticName(contract, semanticId, nodeNames)!])),
    errors: [],
  };
};

export const validateDay1SceneSpatialContract = (spatial: Day1SceneSpatialContract): string[] => {
  const errors: string[] = [];
  if (spatial.navigationBounds.maxX <= spatial.navigationBounds.minX || spatial.navigationBounds.maxZ <= spatial.navigationBounds.minZ) errors.push("导航边界无效");
  if (spatial.spawnGroundY === null || Math.abs(spatial.spawn.y - spatial.spawnGroundY) > .12) errors.push("PLAYER_SPAWN 未可靠落在 walkable_ground");
  if (!contains(spatial.navigationBounds, spatial.spawn.x, spatial.spawn.z, .15)) errors.push("PLAYER_SPAWN 不在 navmesh 可行走区域内");
  if (spatial.collisionBounds.some((bounds) => contains(bounds, spatial.spawn.x, spatial.spawn.z, .03))) errors.push("PLAYER_SPAWN 与 collision_static 重叠");
  if (!contains(spatial.cameraBounds, spatial.navigationBounds.minX, spatial.navigationBounds.minZ) || !contains(spatial.cameraBounds, spatial.navigationBounds.maxX, spatial.navigationBounds.maxZ)) errors.push("camera_bounds 未覆盖 navmesh 区域");
  if (spatial.collisionBounds.length < spatial.minimumCollisionMeshes) errors.push(`静态碰撞体不足（需要至少 ${spatial.minimumCollisionMeshes} 个）`);
  for (const [anchorId, anchor] of Object.entries(spatial.anchors)) {
    if (!contains(spatial.navigationBounds, anchor.x, anchor.z, .05)) errors.push(`互动锚点 ${anchorId} 不在 navmesh 内`);
    if (!spatial.anchorGrounded[anchorId]) errors.push(`互动锚点 ${anchorId} 未可靠落在 walkable_ground`);
  }
  return errors;
};

/** 正式根节点启用前，从实际 GLB 解析全部空间语义；任何错误都会让调用方销毁导入结果。 */
export const inspectDay1SceneRuntimeContract = (scene: Scene, slotId: string, imported: Day1SceneImportedNodes, nodeNames: string[]): Day1SceneRuntimeInspection => {
  const errors: string[] = [];
  if (!isDay1FormalSceneId(slotId)) return { errors: [`未知 Day 1 正式场景槽：${slotId}`], helperMeshes: [] };
  const contract: Day1FormalSceneContract = DAY1_FORMAL_SCENE_BY_ID[slotId];
  const resolved = resolveFormalDay1SceneBinding(slotId, nodeNames);
  errors.push(...resolved.errors.map((id) => `语义节点未解析：${id}`));
  const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
  const available = new Map(importedNodes.map((node) => [normalized(node.name), node]));
  const node = (semanticId: string): TransformNode | undefined => {
    const name = resolved.binding?.[semanticId];
    return name ? available.get(normalized(name)) : undefined;
  };
  const semanticRoot = node("root");
  const walkableRoot = node("walkableRoot");
  const collisionRoot = node("collisionRoot");
  const spawnNode = node("playerSpawn");
  const cameraBoundsRoot = node("cameraBounds");
  const navmeshRoot = node("navmesh");
  const interactionNodes = Object.fromEntries(Object.keys(contract.interactionAnchors).map((anchorId) => [anchorId, node(`interaction:${anchorId}`)]));
  let helperMeshes = imported.meshes.filter((mesh) => isDay1SceneHelperMesh(mesh.name));
  if (!semanticRoot || !walkableRoot || !collisionRoot || !spawnNode || !cameraBoundsRoot || !navmeshRoot || Object.values(interactionNodes).some((anchor) => !anchor)) {
    errors.push(`${slotId} 运行时语义对象不完整`);
    return { errors, semanticRoot, helperMeshes };
  }

  const walkableMeshes = imported.meshes.filter((mesh) => mesh === walkableRoot || mesh.isDescendantOf(walkableRoot));
  const collisionMeshes = imported.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && (mesh === collisionRoot || mesh.isDescendantOf(collisionRoot) || mesh.name.toLowerCase().startsWith("collision_")));
  helperMeshes = Array.from(new Set([...helperMeshes, ...collisionMeshes]));
  const navigationBounds = aggregateBounds(navmeshRoot, imported.meshes);
  const cameraBounds = aggregateBounds(cameraBoundsRoot, imported.meshes);
  if (!walkableMeshes.length) errors.push("walkable_ground 没有可射线检测的网格");
  if (!navigationBounds) errors.push("navmesh 没有有效边界");
  if (!cameraBounds) errors.push("camera_bounds 没有有效边界");
  if (errors.length || !navigationBounds || !cameraBounds) return { errors, semanticRoot, helperMeshes };

  const groundAt = (position: Vector3): number | null => {
    const ray = new Ray(position.add(new Vector3(0, 4, 0)), Vector3.Down(), 12);
    const hit = scene.pickWithRay(ray, (mesh) => walkableMeshes.includes(mesh));
    return hit?.hit && hit.pickedPoint ? hit.pickedPoint.y : null;
  };
  const authoredSpawn = spawnNode.getAbsolutePosition().clone();
  const spawnGroundY = groundAt(authoredSpawn);
  const spawn = new Vector3(authoredSpawn.x, spawnGroundY ?? authoredSpawn.y, authoredSpawn.z);
  const anchors: Record<string, Vector3> = {};
  const anchorGrounded: Record<string, boolean> = {};
  const interactionRadii: Record<string, number> = {};
  for (const [anchorId, rawNode] of Object.entries(interactionNodes)) {
    const anchorNode = rawNode!;
    const authored = anchorNode.getAbsolutePosition().clone();
    const groundY = groundAt(authored);
    anchors[anchorId] = new Vector3(authored.x, groundY ?? authored.y, authored.z);
    anchorGrounded[anchorId] = groundY !== null;
    interactionRadii[anchorId] = radiusOf(anchorNode, contract.interactionAnchors[anchorId].radiusMeters);
  }
  const collisionBounds = collisionMeshes.map((mesh) => aggregateBounds(mesh, imported.meshes)).filter((bounds): bounds is Day1SceneWorldBounds => Boolean(bounds));
  errors.push(...validateDay1SceneSpatialContract({ navigationBounds, cameraBounds, spawn, spawnGroundY, anchors, anchorGrounded, collisionBounds, minimumCollisionMeshes: contract.minimumCollisionMeshes }));
  if (errors.length) return { errors, semanticRoot, helperMeshes };
  return {
    errors,
    semanticRoot,
    helperMeshes,
    runtime: {
      slotId,
      spawn,
      navigation: createNavigationRuntime({ mode: "NAVMESH", bounds: navigationBounds, blockedZones: collisionBounds, slopeLimitDegrees: 28 }),
      cameraBounds,
      anchors,
      interactionRadii,
    },
  };
};
