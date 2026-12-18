import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

// The preview level floors are planar. A feathered contact patch grounds the feet
// without a shadow map, texture allocation, extra lights or a per-frame observer.
export function createTravelerShadow(scene: Scene, parent: TransformNode, floor: number): Mesh {
  const shadow = new Mesh("traveler_floor_shadow", scene);
  const mat = new StandardMaterial("traveler_floor_shadow_ink", scene);
  mat.disableLighting = true;
  mat.backFaceCulling = false;
  mat.emissiveColor.set(.036, .02, .071);
  shadow.parent = parent;
  shadow.position.y = floor;
  shadow.isPickable = false;
  shadow.material = mat;
  shadow.onDisposeObservable.addOnce(() => mat.dispose());
  shadow.hasVertexAlpha = true;
  const positions = [0, 0, 0], colors = [1, 1, 1, .56], indices: number[] = [];
  const steps = 20;
  for (const [r, alpha] of [[.3, .45], [.69, .18], [1, 0]]) {
    const start = positions.length / 3;
    for (let i = 0; i < steps; i++) {
      const a = Math.PI * 2 * i / steps;
      positions.push(.54 * r * Math.cos(a), 0, .37 * r * Math.sin(a));
      colors.push(1, 1, 1, alpha);
      const u = start + i, v = start + (i + 1) % steps;
      if (start === 1) indices.push(0, u, v);
      else indices.push(u - steps, u, v, u - steps, v, v - steps);
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.colors = colors;
  data.applyToMesh(shadow);
  return shadow;
}
