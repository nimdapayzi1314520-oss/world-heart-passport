import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { NavigationRuntime } from "./NavigationSystem";
import { walkingRoute } from "./DayOneWalk";

type Point = { x: number; z: number };

// A single, depth-tested navigation overlay for the flat Day 1 preview floors.
// Recalculate on destination changes or after manual travel, never per frame.
export class DayOneTrail {
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private destination?: Point;
  private origin?: Point;
  private marks: { point: Point; index: number }[] = [];
  private cursor = 0;
  private moving = false;

  constructor(scene: Scene, private readonly nav: NavigationRuntime) {
    this.mesh = new Mesh("day1_ground_guidance", scene);
    this.mesh.isPickable = false;
    this.mesh.setEnabled(false);
    this.material = new StandardMaterial("day1_guidance_gold", scene);
    this.material.disableLighting = true;
    this.material.emissiveColor = Color3.FromHexString("#FFDB8A");
    this.material.backFaceCulling = false;
    this.material.alpha = .86;
    this.mesh.material = this.material;
  }

  update(start: Point, end: Point, radius: number, walking: boolean, manual: boolean, route: Point[]): void {
    if (manual || Math.hypot(start.x - end.x, start.z - end.z) < radius) {
      if (this.destination) this.mesh.setEnabled(false);
      this.destination = undefined;
      return;
    }
    if (this.destination !== end || walking !== this.moving ||
      (!walking && this.origin && Math.hypot(start.x - this.origin.x, start.z - this.origin.z) > .4)) {
      this.destination = end;
      this.origin = { x: start.x, z: start.z };
      this.moving = walking;
      this.draw(start, walking ? route : walkingRoute(this.nav, start, end, radius));
    }
    if (!walking) return;
    while (this.cursor < this.marks.length) {
      const mark = this.marks[this.cursor];
      if (Math.hypot(mark.point.x - start.x, mark.point.z - start.z) > .65) break;
      this.cursor++;
      const sub = this.mesh.subMeshes[0];
      sub.indexStart = mark.index;
      sub.indexCount = this.mesh.getTotalIndices() - mark.index;
      // A partial index range no longer inherits the parent mesh's bounds.
      // Transparent sorting requires its own bounding sphere on this same frame.
      sub.refreshBoundingInfo();
    }
  }

  private draw(start: Point, route: Point[]): void {
    this.marks.length = this.cursor = 0;
    this.mesh.setEnabled(route.length > 0);
    if (!route.length) return;
    const positions: number[] = [], indices: number[] = [];
    const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d);
    let from = start;
    for (const to of route) {
      const dx = to.x - from.x, dz = to.z - from.z;
      const length = Math.hypot(dx, dz);
      const ux = dx / length, uz = dz / length;
      for (let at = .95; at < length - .7; at += 1.45) {
        const x = from.x + ux * at, z = from.z + uz * at;
        const base = positions.length / 3;
        for (const [across, along] of [[-.24, -.1], [0, .14], [.24, -.1], [.24, -.21], [0, .01], [-.24, -.21]]) {
          positions.push(x + ux * along + uz * across, .066, z + uz * along - ux * across);
        }
        quad(base, base + 1, base + 4, base + 5);
        quad(base + 1, base + 2, base + 3, base + 4);
        this.marks.push({ point: { x, z }, index: indices.length });
      }
      from = to;
    }
    const offset = positions.length / 3;
    for (let i = 0; i <= 32; i++) {
      const angle = i * Math.PI / 16;
      for (const radius of [.29, .36]) positions.push(from.x + radius * Math.cos(angle), .066, from.z + radius * Math.sin(angle));
      const n = offset + i * 2;
      if (i) quad(n - 2, n - 1, n + 1, n);
    }
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.applyToMesh(this.mesh);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.marks.length = 0;
    this.destination = this.origin = undefined;
  }
}
