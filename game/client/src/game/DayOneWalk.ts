import { clampWalkable, isWalkable, type NavigationRuntime } from "./NavigationSystem";
import type { PlayerController } from "./PlayerController";

type Point = { x: number; z: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const neighbors = [[0, -1], [1, 0], [-1, 0], [0, 1]];

// Search only on request. Use the same swept capsule for shortcuts and manual movement.
export function walkingRoute(nav: NavigationRuntime, start: Point, end: Point, radius: number): Point[] {
  const length = distance(start, end);
  if (length < radius || !length) return [];
  const clear = (a: Point, b: Point) => isWalkable(nav, b) && distance(clampWalkable(nav, a, b), b) < .00001;
  const standOff = Math.min(1.5, radius * .8);
  const approach = {
    x: end.x + (start.x - end.x) * standOff / length,
    z: end.z + (start.z - end.z) * standOff / length,
  };
  if (clear(start, approach)) return [approach];

  const queue = [{ x: start.x, z: start.z, col: 0, row: 0, parent: -1 }];
  const visited = new Set(["0,0"]);
  const step = Math.min(.5, radius / 2);
  for (let i = 0; i < queue.length && i < 16000; i++) {
    const point = queue[i];
    if (distance(point, end) < radius - Math.min(.25, radius * .2)) {
      const path: Point[] = [];
      for (let j = i; j > 0; j = queue[j].parent) path.push({ x: queue[j].x, z: queue[j].z });
      // Keep bends around obstacles, skip redundant half-metre grid steps.
      const route: Point[] = [];
      let from = start;
      for (let remaining = path.length; remaining > 0;) {
        const j = path.findIndex((p, index) => index < remaining && clear(from, p));
        if (j < 0) return [];
        from = path[j];
        route.push(from);
        remaining = j;
      }
      return route;
    }
    for (const [dx, dz] of neighbors) {
      const col = point.col + dx, row = point.row + dz;
      const key = col + "," + row;
      if (visited.has(key)) continue;
      const next = { x: start.x + col * step, z: start.z + row * step, col, row, parent: i };
      if (!clear(point, next)) continue;
      visited.add(key);
      queue.push(next);
    }
  }
  return [];
}

export function followRoute(player: PlayerController, nav: NavigationRuntime, route: Point[], delta: number): void {
  const next = route[0];
  if (!next) return;
  const pos = player.root.position;
  const move = { x: next.x - pos.x, z: next.z - pos.z };
  const length = Math.hypot(move.x, move.z);
  if (length > .001) player.update(delta, { x: move.x / length, z: move.z / length }, nav, false, length);
  if (distance(pos, next) <= .001) {
    route.shift();
    if (!route.length) player.stopWalking();
  }
}
