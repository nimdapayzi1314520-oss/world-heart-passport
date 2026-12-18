/** M3.5：正式 Times Square 的语义、空间安全与运行时导航只有这一份合同。 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Ray } from "@babylonjs/core/Culling/ray";
import type { Scene } from "@babylonjs/core/scene";
import { FORMAL_3D_BY_ID, missingSemanticNodeIds, resolveSemanticNodeName } from "./assets/formal3DContract";
import { createNavigationRuntime, type NavigationRuntime } from "./NavigationSystem";
import type { BoundsDefinition } from "./scenes/SceneManifest";

export const TIMES_SQUARE_DEV_SAFE_SPAWN = { x: 0, y: 0, z: 16 } as const;
// Approach between the plaza bollards, under the Heartline marquee.
export const HEARTLINE_APPROACH = { x: 0, z: -11.8 } as const;
export const TIMES_SQUARE_CAMERA_LIMITS = { minRadius: 7, maxRadius: 14, minBeta: .92, maxBeta: 1.52 } as const;
export type FormalTimesSquareBinding = { root: string; walkableRoot: string; collisionRoot: string; playerSpawn: string; davisAnchor: string; cameraBounds: string; interactionDavis: string; navmesh: string };
export type TimesSquareWorldBounds = BoundsDefinition & { minY: number; maxY: number };
export type TimesSquareSpatialContract = {
  navigationBounds: BoundsDefinition;
  cameraBounds: TimesSquareWorldBounds;
  spawn: Vector3;
  groundY: number | null;
  davisAnchor: Vector3;
  interactionAnchor: Vector3;
  interactionRadius: number;
  collisionBounds: BoundsDefinition[];
  requiredRoutePoints: Array<{ id: string; x: number; z: number }>;
};
export type FormalTimesSquareRuntime = {
  spawn: Vector3;
  navigation: NavigationRuntime;
  cameraBounds: TimesSquareWorldBounds;
  davisAnchor: Vector3;
  interactionAnchor: Vector3;
  interactionRadius: number;
};
export type TimesSquareImportedNodes = { meshes: AbstractMesh[]; transformNodes: TransformNode[] };
export type TimesSquareRuntimeInspection = {
  errors: string[];
  runtime?: FormalTimesSquareRuntime;
  semanticRoot?: TransformNode;
  collisionMeshes: AbstractMesh[];
};

export const resolveFormalTimesSquareBinding = (nodeNames: string[]): { binding?: FormalTimesSquareBinding; errors: string[] } => {
  const contract = FORMAL_3D_BY_ID.times_square_day1;
  const errors = missingSemanticNodeIds(contract, nodeNames);
  if (errors.length) return { errors };
  const resolve = (semanticId: keyof FormalTimesSquareBinding) => resolveSemanticNodeName(contract, semanticId, nodeNames)!;
  return { binding: { root: resolve("root"), walkableRoot: resolve("walkableRoot"), collisionRoot: resolve("collisionRoot"), playerSpawn: resolve("playerSpawn"), davisAnchor: resolve("davisAnchor"), cameraBounds: resolve("cameraBounds"), interactionDavis: resolve("interactionDavis"), navmesh: resolve("navmesh") }, errors: [] };
};

export type SpawnSafetyInput = { requested?: { x: number; y: number; z: number }; hasGroundHit: boolean; overlapsCollision: boolean };
export const resolveTimesSquareSpawn = (input: SpawnSafetyInput): { position: { x: number; y: number; z: number }; usedDevelopmentFallback: boolean; reason?: string } => {
  const point = input.requested;
  const finite = Boolean(point) && [point!.x, point!.y, point!.z].every(Number.isFinite);
  if (finite && input.hasGroundHit && !input.overlapsCollision) return { position: point!, usedDevelopmentFallback: false };
  return { position: TIMES_SQUARE_DEV_SAFE_SPAWN, usedDevelopmentFallback: true, reason: "正式 PLAYER_SPAWN 未通过地面或碰撞安全检查；使用已定义的开发安全出生点。" };
};

const contains = (bounds: BoundsDefinition, x: number, z: number, margin = 0): boolean =>
  x >= bounds.minX + margin && x <= bounds.maxX - margin && z >= bounds.minZ + margin && z <= bounds.maxZ - margin;

const overlaps = (a: BoundsDefinition, b: BoundsDefinition): boolean =>
  a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;

const boundsOf = (mesh: AbstractMesh): TimesSquareWorldBounds => {
  mesh.computeWorldMatrix(true);
  const box = mesh.getBoundingInfo().boundingBox;
  return { minX: box.minimumWorld.x, maxX: box.maximumWorld.x, minY: box.minimumWorld.y, maxY: box.maximumWorld.y, minZ: box.minimumWorld.z, maxZ: box.maximumWorld.z };
};

export const extrasOfTimesSquareNode = (node: TransformNode): Record<string, unknown> => {
  const metadata = node.metadata as { gltf?: { extras?: Record<string, unknown> }; extras?: Record<string, unknown> } | null;
  return metadata?.gltf?.extras ?? metadata?.extras ?? {};
};

const numberExtra = (node: TransformNode, key: string, fallback: number): number => {
  const value = extrasOfTimesSquareNode(node)[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

export const isTimesSquareHelperMesh = (name: string): boolean => /^(collision_|navmesh$|camera_bounds$)/i.test(name);

export const validateTimesSquareSpatialContract = (contract: TimesSquareSpatialContract): string[] => {
  const errors: string[] = [];
  for (const point of contract.requiredRoutePoints) {
    if (!contains(contract.navigationBounds, point.x, point.z, .25)) errors.push(`导航面未覆盖路线点 ${point.id}`);
  }
  if (contract.groundY === null || Math.abs(contract.spawn.y - contract.groundY) > .12) errors.push("出生点未可靠落在 walkable_ground");
  if (contract.collisionBounds.some((bounds) => contains(bounds, contract.spawn.x, contract.spawn.z, .05))) errors.push("出生点与静态碰撞体重叠");
  if (Vector3.Distance(contract.davisAnchor, contract.interactionAnchor) > contract.interactionRadius + .05) errors.push("Davis 锚点不在声明的互动半径内");
  const expandedNavigation: BoundsDefinition = {
    minX: contract.navigationBounds.minX - TIMES_SQUARE_CAMERA_LIMITS.maxRadius,
    maxX: contract.navigationBounds.maxX + TIMES_SQUARE_CAMERA_LIMITS.maxRadius,
    minZ: contract.navigationBounds.minZ - TIMES_SQUARE_CAMERA_LIMITS.maxRadius,
    maxZ: contract.navigationBounds.maxZ + TIMES_SQUARE_CAMERA_LIMITS.maxRadius,
  };
  if (!contains(contract.cameraBounds, expandedNavigation.minX, expandedNavigation.minZ) || !contains(contract.cameraBounds, expandedNavigation.maxX, expandedNavigation.maxZ)) {
    errors.push("camera_bounds 未覆盖导航区域和最大镜头半径");
  }
  const majorCollisionCoverage = contract.collisionBounds.some((bounds) => !overlaps(bounds, contract.navigationBounds));
  if (!majorCollisionCoverage || contract.collisionBounds.length < 4) errors.push("主要建筑碰撞体不完整");
  return errors;
};

/** 在启用 formalRoot 前，从实际导入的 GLB 解析并验证全部空间语义。 */
export const inspectTimesSquareRuntimeContract = (scene: Scene, imported: TimesSquareImportedNodes, nodeNames: string[]): TimesSquareRuntimeInspection => {
  const errors: string[] = [];
  const resolved = resolveFormalTimesSquareBinding(nodeNames);
  errors.push(...resolved.errors.map((id) => `语义节点未解析：${id}`));
  const importedNodes = [...imported.meshes, ...imported.transformNodes] as TransformNode[];
  const available = new Map(importedNodes.map((node) => [node.name.toLowerCase(), node]));
  const node = (name: string | undefined): TransformNode | undefined => name ? available.get(name.toLowerCase()) : undefined;
  const binding = resolved.binding;
  const semanticRoot = node(binding?.root);
  const walkable = node(binding?.walkableRoot) as AbstractMesh | undefined;
  const navmesh = node(binding?.navmesh) as AbstractMesh | undefined;
  const cameraBoundsMesh = node(binding?.cameraBounds) as AbstractMesh | undefined;
  const spawnNode = node(binding?.playerSpawn);
  const davisNode = node(binding?.davisAnchor);
  const interactionNode = node(binding?.interactionDavis);
  const collisionMeshes = imported.meshes.filter((mesh) => mesh.name.toLowerCase().startsWith("collision_"));
  if (!semanticRoot || !walkable || !navmesh || !cameraBoundsMesh || !spawnNode || !davisNode || !interactionNode) {
    errors.push("Times Square 运行时语义对象不完整");
    return { errors, semanticRoot, collisionMeshes };
  }

  const groundAt = (position: Vector3): number | null => {
    const ray = new Ray(position.add(new Vector3(0, 4, 0)), Vector3.Down(), 12);
    const hit = scene.pickWithRay(ray, (mesh) => mesh === walkable);
    return hit?.hit && hit.pickedPoint ? hit.pickedPoint.y : null;
  };
  const authoredSpawn = spawnNode.getAbsolutePosition().clone();
  const groundY = groundAt(authoredSpawn);
  const navigationBounds = boundsOf(navmesh);
  const cameraBounds = boundsOf(cameraBoundsMesh);
  const collisionBounds = collisionMeshes.map(boundsOf);
  const groundedSpawn = new Vector3(authoredSpawn.x, groundY ?? authoredSpawn.y, authoredSpawn.z);
  const authoredDavisAnchor = davisNode.getAbsolutePosition().clone();
  const authoredInteractionAnchor = interactionNode.getAbsolutePosition().clone();
  const davisGroundY = groundAt(authoredDavisAnchor);
  const interactionGroundY = groundAt(authoredInteractionAnchor);
  if (davisGroundY === null) errors.push("Davis 锚点未可靠落在 walkable_ground");
  if (interactionGroundY === null) errors.push("Davis 互动锚点未可靠落在 walkable_ground");
  const davisAnchor = new Vector3(authoredDavisAnchor.x, davisGroundY ?? authoredDavisAnchor.y, authoredDavisAnchor.z);
  const interactionAnchor = new Vector3(authoredInteractionAnchor.x, interactionGroundY ?? authoredInteractionAnchor.y, authoredInteractionAnchor.z);
  const interactionRadius = numberExtra(interactionNode, "radiusMeters", 2.9);
  const spatial: TimesSquareSpatialContract = {
    navigationBounds,
    cameraBounds,
    spawn: groundedSpawn,
    groundY,
    davisAnchor,
    interactionAnchor,
    interactionRadius,
    collisionBounds,
    requiredRoutePoints: [
      { id: "player_spawn", x: groundedSpawn.x, z: groundedSpawn.z },
      { id: "city_coordinate", x: 7.2, z: 9 },
      { id: "hotel", ...HEARTLINE_APPROACH },
      { id: "davis_interaction", x: interactionAnchor.x, z: interactionAnchor.z },
      { id: "davis_anchor", x: davisAnchor.x, z: davisAnchor.z },
    ],
  };
  errors.push(...validateTimesSquareSpatialContract(spatial));
  const resolvedSpawn = resolveTimesSquareSpawn({
    requested: { x: groundedSpawn.x, y: groundedSpawn.y, z: groundedSpawn.z },
    hasGroundHit: groundY !== null,
    overlapsCollision: collisionBounds.some((bounds) => contains(bounds, groundedSpawn.x, groundedSpawn.z)),
  });
  if (resolvedSpawn.usedDevelopmentFallback) errors.push(resolvedSpawn.reason ?? "出生点安全检查失败");
  if (errors.length) return { errors, semanticRoot, collisionMeshes };
  return {
    errors,
    semanticRoot,
    collisionMeshes,
    runtime: {
      spawn: new Vector3(resolvedSpawn.position.x, resolvedSpawn.position.y, resolvedSpawn.position.z),
      navigation: createNavigationRuntime({ mode: "NAVMESH", bounds: navigationBounds, blockedZones: collisionBounds, slopeLimitDegrees: 28 }),
      cameraBounds,
      davisAnchor,
      interactionAnchor,
      interactionRadius,
    },
  };
};
