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

export type CameraObstructionState = { obstructed: boolean; preferredRadius: number; appliedRadius: number; hitDistance: number | null };

export const safeCameraRadius = (preferredRadius: number, hitDistance: number | null, minimumRadius: number, skin = CAMERA_SKIN): number =>
  hitDistance === null ? preferredRadius : Math.max(minimumRadius, Math.min(preferredRadius, hitDistance - skin));

const belongsToEnvironment = (mesh: AbstractMesh, roots: readonly TransformNode[]): boolean => roots.some((root) => mesh === root || mesh.isDescendantOf(root));
const canObstructCamera = (mesh: AbstractMesh, roots: readonly TransformNode[]): boolean => {
  if (!mesh.isEnabled() || !mesh.isVisible || mesh.visibility <= .05 || !mesh.isPickable || !belongsToEnvironment(mesh, roots)) return false;
  if (mesh.material && mesh.material.alpha < .25) return false;
  return true;
};

/**
 * Keeps the user's requested orbit radius while temporarily bringing the camera
 * forward when scene geometry lies between the player and the desired position.
 */
export class CameraObstructionController {
  private preferredRadius = 10.5;
  private lastAppliedRadius: number | null = null;
  private profile: CameraProfile | null = null;

  reset(camera: ArcRotateCamera, profile: CameraProfile): void {
    this.profile = profile;
    this.preferredRadius = profile.radius;
    this.lastAppliedRadius = null;
    camera.lowerRadiusLimit = profile.lowerRadiusLimit;
    camera.upperRadiusLimit = profile.upperRadiusLimit;
    camera.lowerBetaLimit = profile.lowerBetaLimit;
    camera.upperBetaLimit = profile.upperBetaLimit;
  }

  update(scene: Scene, camera: ArcRotateCamera, target: Vector3, environmentRoots: readonly TransformNode[], deltaSeconds: number): CameraObstructionState {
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
    const rayLength = Math.max(0, this.preferredRadius - TARGET_CLEARANCE);
    const ray = new Ray(target.add(direction.scale(TARGET_CLEARANCE)), direction, rayLength);
    const pick = rayLength > 0 && environmentRoots.some((root) => root.isEnabled())
      ? scene.pickWithRay(ray, (mesh) => canObstructCamera(mesh, environmentRoots), false)
      : null;
    const hitDistance = pick?.hit ? pick.distance + TARGET_CLEARANCE : null;
    const safeRadius = safeCameraRadius(this.preferredRadius, hitDistance, profile.obstructionMinimumRadius);
    const obstructed = safeRadius < this.preferredRadius - RADIUS_EPSILON;
    const current = this.lastAppliedRadius ?? camera.radius;
    const appliedRadius = obstructed
      ? Math.min(current, safeRadius)
      : current + (this.preferredRadius - current) * Math.min(1, Math.max(0, deltaSeconds) * 7);

    // Allow a temporary radius below the user's zoom floor only while the
    // obstruction resolver owns it, then restore the normal limit smoothly.
    camera.lowerRadiusLimit = Math.min(profile.lowerRadiusLimit, appliedRadius);
    camera.upperRadiusLimit = profile.upperRadiusLimit;
    camera.radius = appliedRadius;
    this.lastAppliedRadius = appliedRadius;
    return { obstructed, preferredRadius: this.preferredRadius, appliedRadius, hitDistance };
  }
}
