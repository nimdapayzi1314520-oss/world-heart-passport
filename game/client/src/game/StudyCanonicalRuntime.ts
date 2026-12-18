/** M3.5B-REV2：地球仪激活只允许旋转当前场景中唯一的 Earth sphere。 */
import { Space } from "@babylonjs/core/Maths/math.axis";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

const CANONICAL_EARTH_NAMES = new Set(["canonical_globe_earth", "STUDY_CANONICAL_GLOBE"]);

export const activeCanonicalGlobeEarths = (root: TransformNode): TransformNode[] =>
  root.getDescendants(false).filter((node): node is TransformNode => {
    const metadata = node.metadata as { canonicalRole?: string } | null;
    return node.isEnabled() && (metadata?.canonicalRole === "GLOBE_EARTH" || CANONICAL_EARTH_NAMES.has(node.name));
  });

export const resolveCanonicalGlobeEarth = (root: TransformNode): TransformNode | null => {
  const candidates = activeCanonicalGlobeEarths(root);
  return candidates.length === 1 ? candidates[0] : null;
};

export const rotateCanonicalGlobeEarth = (root: TransformNode, radians: number): boolean => {
  const earth = resolveCanonicalGlobeEarth(root);
  if (!earth || !Number.isFinite(radians)) return false;
  earth.rotate(Vector3.Up(), radians, Space.LOCAL);
  return true;
};

export const animateCanonicalGlobeEarth = (root: TransformNode, durationMs = 820, turns = 1): Promise<boolean> => {
  const earth = resolveCanonicalGlobeEarth(root);
  if (!earth || durationMs <= 0 || turns <= 0) return Promise.resolve(false);
  const scene = root.getScene();
  let elapsedMs = 0;
  return new Promise((resolve) => {
    const observer = scene.onBeforeRenderObservable.add(() => {
      const deltaMs = Math.min(50, scene.getEngine().getDeltaTime());
      elapsedMs += deltaMs;
      earth.rotate(Vector3.Up(), Math.PI * 2 * turns * (deltaMs / durationMs), Space.LOCAL);
      if (elapsedMs >= durationMs) {
        scene.onBeforeRenderObservable.remove(observer);
        resolve(true);
      }
    });
  });
};
