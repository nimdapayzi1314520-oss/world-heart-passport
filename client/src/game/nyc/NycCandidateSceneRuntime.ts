import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { NavigationRuntime } from "../NavigationSystem";
import { createNavigationRuntime } from "../NavigationSystem";

export type NycCandidateSceneId = "day2" | "day3";
export type NycSceneBounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export type NycCandidateAnchor = { id: string; name: string; title: string; position: Vector3; interactionRadius: number };
export type NycCameraSafeRange = NycSceneBounds & { minY: number; maxY: number; farPlaneMin: number };
export type NycCandidateSceneRuntime = {
  sceneId: NycCandidateSceneId;
  spawn: Vector3;
  navigation: NavigationRuntime;
  cameraSafeRange: NycCameraSafeRange;
  anchors: NycCandidateAnchor[];
  collisionCount: number;
};
export type NycCandidateSceneInspection = { errors: string[]; runtime?: NycCandidateSceneRuntime };

// 5-degree code-level sweep over the current candidate meshes plus CAMERA_SAFE_RANGE.
// These are review defaults only; they require rendered/browser confirmation.
const REVIEW_CAMERA_YAW_DEGREES: Record<NycCandidateSceneId, number> = { day2: 235, day3: 180 };
export const nycCandidateReviewCameraAlpha = (sceneId: NycCandidateSceneId): number => REVIEW_CAMERA_YAW_DEGREES[sceneId] * Math.PI / 180;

const REQUIRED_ANCHORS: Record<NycCandidateSceneId, string[]> = {
  day2: ["ANCHOR_studio_editing_desk", "ANCHOR_studio_schedule", "ANCHOR_studio_release_folder", "ANCHOR_davis_workstation"],
  day3: ["ANCHOR_screening_projection", "ANCHOR_screening_notes", "ANCHOR_screening_consent_file"],
};

const extrasOf = (node: TransformNode): Record<string, unknown> => {
  const metadata = node.metadata as { gltf?: { extras?: Record<string, unknown> }; extras?: Record<string, unknown> } | null;
  return metadata?.gltf?.extras ?? metadata?.extras ?? {};
};

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const readBounds = (value: Record<string, unknown>): NycSceneBounds | null => {
  const { minX, maxX, minZ, maxZ } = value;
  if (![minX, maxX, minZ, maxZ].every(finite) || (minX as number) >= (maxX as number) || (minZ as number) >= (maxZ as number)) return null;
  return { minX: minX as number, maxX: maxX as number, minZ: minZ as number, maxZ: maxZ as number };
};

const nodePosition = (node: TransformNode): Vector3 => {
  node.computeWorldMatrix(true);
  return node.getAbsolutePosition().clone();
};

const contains = (bounds: NycSceneBounds, point: Vector3, margin = 0): boolean =>
  point.x >= bounds.minX + margin && point.x <= bounds.maxX - margin && point.z >= bounds.minZ + margin && point.z <= bounds.maxZ - margin;

const insideBlocker = (point: Vector3, bounds: NycSceneBounds, margin = 0): boolean =>
  point.x > bounds.minX - margin && point.x < bounds.maxX + margin && point.z > bounds.minZ - margin && point.z < bounds.maxZ + margin;

/** Reads Muse's candidate metadata without promoting or mutating any asset status. */
export const inspectNycCandidateSceneRuntime = (
  sceneId: NycCandidateSceneId,
  nodes: Array<TransformNode | AbstractMesh>,
): NycCandidateSceneInspection => {
  const errors: string[] = [];
  const byName = new Map(nodes.map((node) => [node.name.toLowerCase(), node]));
  const asTransform = (name: string): TransformNode | undefined => byName.get(name.toLowerCase()) as TransformNode | undefined;
  const walkableNode = asTransform("WALKABLE");
  const spawnNode = asTransform("PLAYER_SPAWN") ?? asTransform("ANCHOR_spawn");
  if (!walkableNode) errors.push("缺少 WALKABLE 导航边界元数据");
  if (!spawnNode) errors.push("缺少 PLAYER_SPAWN / ANCHOR_spawn");
  if (!walkableNode || !spawnNode) return { errors };

  const walkBounds = readBounds(extrasOf(walkableNode));
  if (!walkBounds) errors.push("WALKABLE 边界值无效");
  const cameraNode = asTransform("CAMERA_SAFE_RANGE");
  const cameraExtras = cameraNode ? extrasOf(cameraNode) : {};
  const cameraBounds = readBounds(cameraExtras);
  const cameraSafeRange = cameraBounds && finite(cameraExtras.minY) && finite(cameraExtras.maxY) && finite(cameraExtras.farPlaneMin) && cameraExtras.minY < cameraExtras.maxY && cameraExtras.farPlaneMin > 0
    ? { ...cameraBounds, minY: cameraExtras.minY, maxY: cameraExtras.maxY, farPlaneMin: cameraExtras.farPlaneMin }
    : null;
  if (!cameraSafeRange) errors.push("CAMERA_SAFE_RANGE 缺失或无效");

  const collisionNodes = nodes.filter((node) => node.name.toUpperCase().startsWith("COLLIDER_"));
  const collisionBounds = collisionNodes.map((node) => readBounds(extrasOf(node))).filter((bounds): bounds is NycSceneBounds => Boolean(bounds));
  if (!collisionNodes.length || collisionBounds.length !== collisionNodes.length) errors.push("COLLIDER_* 缺失或有无效边界");

  const spawn = nodePosition(spawnNode);
  if (walkBounds && !contains(walkBounds, spawn, .38)) errors.push("出生点不在 WALKABLE 范围内（含玩家半径）");
  if (collisionBounds.some((bounds) => insideBlocker(spawn, bounds, .38))) errors.push("出生点与碰撞体重叠");

  const anchors: NycCandidateAnchor[] = [];
  for (const name of REQUIRED_ANCHORS[sceneId]) {
    const node = asTransform(name);
    if (!node) { errors.push(`缺少交互锚点 ${name}`); continue; }
    const position = nodePosition(node);
    const extras = extrasOf(node);
    if (walkBounds && !contains(walkBounds, position, .05)) errors.push(`交互锚点超出 WALKABLE 范围：${name}`);
    const overlapping = collisionBounds.some((bounds) => insideBlocker(position, bounds));
    if (overlapping) errors.push(`交互锚点位于碰撞体内部：${name}`);
    const id = typeof extras.id === "string" ? extras.id : name;
    const title = typeof extras.title === "string" ? extras.title : id;
    const interactionRadius = finite(extras.radiusMeters) && extras.radiusMeters > 0 ? extras.radiusMeters : 1.2;
    anchors.push({ id, name, title, position, interactionRadius });
  }

  if (errors.length || !walkBounds || !cameraSafeRange) return { errors };
  const navigation = createNavigationRuntime({
    mode: "NAVMESH",
    bounds: walkBounds,
    agentRadius: .38,
    slopeLimitDegrees: 28,
    blockedZones: collisionBounds,
    routeNodes: [],
  });
  return {
    errors: [],
    runtime: { sceneId, spawn, navigation, cameraSafeRange, anchors, collisionCount: collisionBounds.length },
  };
};

/** Clamps the follow target to the authored camera volume before obstruction ray tests. */
export const clampNycCandidateCameraTarget = (target: Vector3, range: NycCameraSafeRange, margin = .12): Vector3 => new Vector3(
  Math.min(range.maxX - margin, Math.max(range.minX + margin, target.x)),
  Math.min(range.maxY - margin, Math.max(range.minY + margin, target.y)),
  Math.min(range.maxZ - margin, Math.max(range.minZ + margin, target.z)),
);

/** Maximum orbit radius that keeps the camera position inside the authored 3D safe volume. */
export const maxNycCandidateCameraRadius = (target: Vector3, alpha: number, beta: number, range: NycCameraSafeRange, margin = .12): number => {
  const direction = new Vector3(Math.cos(alpha) * Math.sin(beta), Math.cos(beta), Math.sin(alpha) * Math.sin(beta)).normalize();
  const axes: Array<[number, number, number, number]> = [
    [target.x, direction.x, range.minX + margin, range.maxX - margin],
    [target.y, direction.y, range.minY + margin, range.maxY - margin],
    [target.z, direction.z, range.minZ + margin, range.maxZ - margin],
  ];
  let radius = Number.POSITIVE_INFINITY;
  for (const [position, heading, minimum, maximum] of axes) {
    if (position < minimum || position > maximum) return 0;
    if (heading > 1e-6) radius = Math.min(radius, (maximum - position) / heading);
    else if (heading < -1e-6) radius = Math.min(radius, (minimum - position) / heading);
  }
  return Number.isFinite(radius) ? Math.max(0, radius) : Number.POSITIVE_INFINITY;
};
