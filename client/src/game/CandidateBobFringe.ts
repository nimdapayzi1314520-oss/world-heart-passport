import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

function smooth(lo: number, hi: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// R3 bob02, in bind-pose metres. Sweep the low fringe up toward the
// hairline, tapering to zero at the temples, crown and back of the head.
export function sweepFringe(positions: Float32Array): void {
  for (let offset = 0; offset < positions.length; offset += 3) {
    const x = positions[offset], y = positions[offset + 1], z = positions[offset + 2];
    const front = smooth(.105, .138, -z);
    const side = smooth(-.046, -.007, x) * (1 - smooth(.042, .078, x));
    const weight = front * side * smooth(1.49, 1.555, y) * (1 - smooth(1.63, 1.707, y));
    if (!weight) continue;
    const lift = .092 * weight * smooth(0, .13, 1.69 - y);
    positions[offset] += .23 * lift;
    positions[offset + 1] += lift;
    positions[offset + 2] += .12 * lift;
  }
}

// Exact position buffer fingerprint shared by the three audited R3 outfits.
// A re-authored mesh or already corrected instance must be left untouched.
export function fitCandidateBob(mesh: AbstractMesh): boolean {
  if (mesh.name !== "PLAYER_HAIR" || mesh.getTotalVertices() !== 1688 || mesh.morphTargetManager) return false;
  const positions = mesh.getVerticesData("position");
  const indices = mesh.getIndices();
  if (!positions || !indices) return false;
  const updated = new Float32Array(positions);
  let hash = 0x811c9dc5;
  const bytes = new Uint8Array(updated.buffer);
  for (let i = 0; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 0x01000193);
  if ((hash >>> 0) !== 0xa1d11f18) return false;
  sweepFringe(updated);
  const normals = new Float32Array(updated.length);
  VertexData.ComputeNormals(updated, indices, normals, { useRightHandedSystem: true });
  mesh.setVerticesData("position", updated);
  mesh.setVerticesData("normal", normals);
  return true;
}
