import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Ray } from "@babylonjs/core/Culling/ray";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { CameraProfile } from "./CameraProfile";

const CAMERA_SKIN = .34;
const TARGET_CLEARANCE = .55;
const RADIUS_EPSILON = .001;
const RELEASE_DELAY = .12;

export type CameraObstructionState = { obstructed: boolean; boundaryClamped: boolean; preferredRadius: number; appliedRadius: number; hitDistance: number | null };

// The walking proxy animates its root vertically. Follow the walking plane
// independently of that animation, keeping the authored shoulder height.
export function followCameraTarget(current: Vector3, position: Vector3, groundY: number, dt: number): Vector3 {
  return Vector3.Lerp(current, new Vector3(position.x, groundY + 1.25, position.z), 1 - Math.exp(-4.5 * Math.max(0, dt)));
}

export const safeCameraRadius = (preferredRadius: number, hitDistance: number | null, minimumRadius: number, skin = CAMERA_SKIN): number =>
  hitDistance === null ? preferredRadius : Math.max(minimumRadius, Math.min(preferredRadius, hitDistance - skin));

const belongsToEnvironment = (mesh: AbstractMesh, roots: readonly TransformNode[]): boolean => roots.some((root) => mesh === root || mesh.isDescendantOf(root));
const canObstructCamera = (mesh: AbstractMesh, roots: readonly TransformNode[]): boolean => {
  if (!mesh.isEnabled() || !mesh.isVisible || mesh.visibility <= .05 || !mesh.isPickable || !belongsToEnvironment(mesh, roots)) return false;
  if (mesh.material && mesh.material.alpha < .25) return false;
  // A rail or light post has two narrow axes. Even a paper-thin facade
  // spans two wide axes and must still be picked behind the detail.
  mesh.computeWorldMatrix();
  const { x, y, z } = mesh.getBoundingInfo().boundingBox.extendSizeWorld;
  const narrowAxes = Number(x <= .16) + Number(y <= .16) + Number(z <= .16);
  return narrowAxes < 2 && Math.max(x, y, z) > .32;
};

/**
 * Keeps the user's requested orbit radius while temporarily bringing the camera
 * forward when scene geometry lies between the player and the desired position.
 */
export class CameraObstructionController {
  private preferredRadius = 10.5;
  private lastAppliedRadius: number | null = null;
  private releaseDelay = 0;
  private profile: CameraProfile | null = null;

  get requestedRadius(): number { return this.preferredRadius; }

  // Dialogue animates the requested zoom, never the compressed wall distance.
  approachRadius(radius: number, dt: number): boolean {
    this.preferredRadius += (radius - this.preferredRadius) * (1 - Math.exp(-5 * dt));
    if (Math.abs(radius - this.preferredRadius) >= .01) return false;
    this.preferredRadius = radius;
    return true;
  }

  reset(camera: ArcRotateCamera, profile: CameraProfile): void {
    this.profile = profile;
    this.preferredRadius = profile.radius;
    this.lastAppliedRadius = null;
    this.releaseDelay = 0;
    camera.lowerRadiusLimit = profile.lowerRadiusLimit;
    camera.upperRadiusLimit = profile.upperRadiusLimit;
    camera.lowerBetaLimit = profile.lowerBetaLimit;
    camera.upperBetaLimit = profile.upperBetaLimit;
  }

  update(scene: Scene, camera: ArcRotateCamera, target: Vector3, environmentRoots: readonly TransformNode[], deltaSeconds: number, outerRadiusLimit = Number.POSITIVE_INFINITY): CameraObstructionState {
    const profile = this.profile;
    if (!profile) throw new Error("Camera obstruction controller must be reset with a stage profile before update");

    if (this.lastAppliedRadius === null) {
      this.preferredRadius = Math.max(profile.lowerRadiusLimit, Math.min(profile.upperRadiusLimit, camera.radius));
    } else {
      const externalRadiusDelta = camera.radius - this.lastAppliedRadius;
      if (Math.abs(externalRadiusDelta) > RADIUS_EPSILON) {
        this.preferredRadius = Math.max(profile.lowerRadiusLimit, Math.min(profile.upperRadiusLimit, this.preferredRadius + externalRadiusDelta));
      }
    }

    // Preserve alpha/beta/radius while moving the target with the traveler. The
    // default ArcRotateCamera.setTarget overload rebuilds the orbit from the old
    // world position, which otherwise makes a follow camera lag behind.
    camera.setTarget(target, false, false, true);

    const sinBeta = Math.sin(camera.beta) || .0001;
    const direction = new Vector3(Math.cos(camera.alpha) * sinBeta, Math.cos(camera.beta), Math.sin(camera.alpha) * sinBeta).normalize();
    const rayLength = Math.max(0, this.preferredRadius + CAMERA_SKIN - TARGET_CLEARANCE);
    const ray = new Ray(target.add(direction.scale(TARGET_CLEARANCE)), direction, rayLength);
    const pick = rayLength > 0 && environmentRoots.some((root) => root.isEnabled())
      ? scene.pickWithRay(ray, (mesh) => canObstructCamera(mesh, environmentRoots), false)
      : null;
    const hitDistance = pick?.hit ? pick.distance + TARGET_CLEARANCE : null;
    const geometrySafeRadius = safeCameraRadius(this.preferredRadius, hitDistance, profile.obstructionMinimumRadius);
    const safeOuterRadius = Number.isFinite(outerRadiusLimit) ? Math.max(0, outerRadiusLimit) : Number.POSITIVE_INFINITY;
    const safeRadius = Math.min(geometrySafeRadius, safeOuterRadius);
    const boundaryClamped = safeOuterRadius < geometrySafeRadius - RADIUS_EPSILON;
    const obstructed = safeRadius < this.preferredRadius - RADIUS_EPSILON;
    const current = this.lastAppliedRadius ?? camera.radius;
    // Clamp immediately on contact. Bridge short gaps at wall edges, then
    // follow the next safe distance even while a farther wall is still hit.
    const dt = Math.max(0, deltaSeconds);
    const releaseTime = Math.max(0, dt - this.releaseDelay);
    this.releaseDelay = obstructed && safeRadius <= current + RADIUS_EPSILON
      ? RELEASE_DELAY : Math.max(0, this.releaseDelay - dt);
    const appliedRadius = safeRadius <= current + RADIUS_EPSILON
      ? safeRadius
      : current + (safeRadius - current) * (1 - Math.exp(-7 * releaseTime));

    // Allow a temporary radius below the user's zoom floor only while the
    // obstruction resolver owns it, then restore the normal limit smoothly.
    camera.lowerRadiusLimit = Math.min(profile.lowerRadiusLimit, appliedRadius);
    camera.upperRadiusLimit = profile.upperRadiusLimit;
    camera.radius = appliedRadius;
    this.lastAppliedRadius = appliedRadius;
    return { obstructed, boundaryClamped, preferredRadius: this.preferredRadius, appliedRadius, hitDistance };
  }
}
