/** M3.0：工程导航在正式NavMesh交付前提供边界、阻挡体、路线节点和坡度合同。 */
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { BoundsDefinition, NavigationDefinition } from "./scenes/SceneManifest";

export const DEFAULT_NAVIGATION_AGENT_RADIUS = .38;
const CONTACT_EPSILON = .00001;
const MAX_SLIDE_ITERATIONS = 4;

export type NavigationRuntime = Required<Pick<NavigationDefinition, "bounds" | "slopeLimitDegrees" | "agentRadius" | "blockedZones" | "routeNodes">>;
type Point2 = { x: number; z: number };
type SweepHit = { time: number; normal: Point2 };

const effectiveRadius = (bounds: BoundsDefinition, requested: number): number => {
  const maximum = Math.max(0, Math.min((bounds.maxX - bounds.minX) / 2, (bounds.maxZ - bounds.minZ) / 2) - CONTACT_EPSILON);
  return Math.min(Math.max(0, requested), maximum);
};

const expanded = (zone: BoundsDefinition, radius: number): BoundsDefinition => ({
  minX: zone.minX - radius,
  maxX: zone.maxX + radius,
  minZ: zone.minZ - radius,
  maxZ: zone.maxZ + radius,
});

const clampToBounds = (bounds: BoundsDefinition, radius: number, point: Point2): Point2 => ({
  x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, point.x)),
  z: Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, point.z)),
});

const strictlyContains = (zone: BoundsDefinition, point: Point2): boolean =>
  point.x > zone.minX + CONTACT_EPSILON && point.x < zone.maxX - CONTACT_EPSILON && point.z > zone.minZ + CONTACT_EPSILON && point.z < zone.maxZ - CONTACT_EPSILON;

/** Sweeps a point against an already radius-expanded XZ box. */
const sweepPointAgainstBox = (start: Point2, delta: Point2, box: BoundsDefinition): SweepHit | null => {
  let entry = Number.NEGATIVE_INFINITY;
  let exit = Number.POSITIVE_INFINITY;
  let normal: Point2 = { x: 0, z: 0 };

  const axes = [
    { key: "x" as const, minimum: box.minX, maximum: box.maxX },
    { key: "z" as const, minimum: box.minZ, maximum: box.maxZ },
  ];
  for (const axis of axes) {
    const origin = start[axis.key];
    const movement = delta[axis.key];
    if (Math.abs(movement) <= CONTACT_EPSILON) {
      if (origin < axis.minimum || origin > axis.maximum) return null;
      continue;
    }
    const first = (axis.minimum - origin) / movement;
    const second = (axis.maximum - origin) / movement;
    const near = Math.min(first, second);
    const far = Math.max(first, second);
    if (near > entry) {
      entry = near;
      normal = axis.key === "x"
        ? { x: movement > 0 ? -1 : 1, z: 0 }
        : { x: 0, z: movement > 0 ? -1 : 1 };
    }
    exit = Math.min(exit, far);
    if (entry > exit) return null;
  }

  if (entry < 0 || entry > 1 || exit < 0) return null;
  return { time: entry, normal };
};

export const createNavigationRuntime = (navigation: NavigationDefinition): NavigationRuntime => ({
  bounds: navigation.bounds,
  slopeLimitDegrees: navigation.slopeLimitDegrees ?? 28,
  agentRadius: effectiveRadius(navigation.bounds, navigation.agentRadius ?? DEFAULT_NAVIGATION_AGENT_RADIUS),
  blockedZones: navigation.blockedZones ?? [],
  routeNodes: navigation.routeNodes ?? [],
});

/** A walkable point represents the center of the player capsule, not a dimensionless root transform. */
export const isWalkable = (runtime: NavigationRuntime, point: Pick<Vector3, "x" | "z">): boolean => {
  const radius = effectiveRadius(runtime.bounds, runtime.agentRadius);
  const withinBounds = point.x >= runtime.bounds.minX + radius && point.x <= runtime.bounds.maxX - radius
    && point.z >= runtime.bounds.minZ + radius && point.z <= runtime.bounds.maxZ - radius;
  return withinBounds && !runtime.blockedZones.some((zone) => strictlyContains(expanded(zone, radius), point));
};

/**
 * Swept-circle navigation prevents tunnelling through thin blockers and projects
 * the remaining movement along the first free axis so walls do not feel sticky.
 */
export const clampWalkable = (runtime: NavigationRuntime, current: Pick<Vector3, "x" | "z">, proposed: Pick<Vector3, "x" | "z">): Point2 => {
  const radius = effectiveRadius(runtime.bounds, runtime.agentRadius);
  let position = clampToBounds(runtime.bounds, radius, current);
  const target = clampToBounds(runtime.bounds, radius, proposed);
  let remaining: Point2 = { x: target.x - position.x, z: target.z - position.z };
  const obstacles = runtime.blockedZones.map((zone) => expanded(zone, radius));

  // An authored spawn is validated before use. If a legacy position nevertheless
  // starts inside a blocker, only permit a one-frame move that exits it.
  const containing = obstacles.find((zone) => strictlyContains(zone, position));
  if (containing) return strictlyContains(containing, target) ? position : target;

  for (let iteration = 0; iteration < MAX_SLIDE_ITERATIONS; iteration += 1) {
    if (Math.hypot(remaining.x, remaining.z) <= CONTACT_EPSILON) break;
    let firstHit: SweepHit | null = null;
    for (const obstacle of obstacles) {
      const hit = sweepPointAgainstBox(position, remaining, obstacle);
      if (hit && (!firstHit || hit.time < firstHit.time)) firstHit = hit;
    }
    if (!firstHit) {
      position = { x: position.x + remaining.x, z: position.z + remaining.z };
      break;
    }

    const travel = Math.max(0, firstHit.time - CONTACT_EPSILON);
    position = { x: position.x + remaining.x * travel, z: position.z + remaining.z * travel };
    const untraveled = 1 - firstHit.time;
    remaining = { x: remaining.x * untraveled, z: remaining.z * untraveled };
    const intoSurface = remaining.x * firstHit.normal.x + remaining.z * firstHit.normal.z;
    if (intoSurface < 0) {
      remaining.x -= firstHit.normal.x * intoSurface;
      remaining.z -= firstHit.normal.z * intoSurface;
    }
  }

  return clampToBounds(runtime.bounds, radius, position);
};
