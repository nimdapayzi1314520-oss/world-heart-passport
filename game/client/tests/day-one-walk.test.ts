import { describe, expect, it } from "vitest";
import { walkingRoute } from "../src/game/DayOneWalk";
import { clampWalkable, createNavigationRuntime, isWalkable } from "../src/game/NavigationSystem";
import { getDay1Manifest } from "../src/game/scenes/SceneRegistry";

describe("Day 1 walking directions", () => {
  it("keeps the Times Square crossing open while blocking the parked taxis", () => {
    const nav = createNavigationRuntime(getDay1Manifest("times_square").navigation);
    expect(clampWalkable(nav, { x: 0, z: 5 }, { x: 0, z: -1 })).toEqual({ x: 0, z: -1 });
    const stopped = clampWalkable(nav, { x: -13, z: 5 }, { x: -13, z: 0 });
    expect(stopped.z).toBeGreaterThan(2.9);
  });
  it("keeps street furniture solid and routes around the harbor bench", () => {
    const harbor = createNavigationRuntime(getDay1Manifest("harbor").navigation);
    expect(isWalkable(harbor, { x: 0, z: 5.4 })).toBe(false);
    expect(isWalkable(harbor, { x: 11.3, z: 6.2 })).toBe(false);
    const route = walkingRoute(harbor, { x: 0, z: 9 }, { x: 15, z: 4 }, 2.7);
    expect(route.length).toBeGreaterThan(1);
    expect(route.length).toBeLessThan(6);
    const square = createNavigationRuntime(getDay1Manifest("times_square").navigation);
    expect(isWalkable(square, { x: 7.2, z: 9 })).toBe(false);
    expect(isWalkable(square, { x: 18, z: 7.2 })).toBe(false);
    expect(isWalkable(square, { x: 16.2, z: 7.2 })).toBe(true);
    const room = createNavigationRuntime(getDay1Manifest("hotel_room").navigation);
    expect(isWalkable(room, { x: 4.55, z: 2 })).toBe(false);
  });
  for (const [stage, targets] of [
    ["harbor", ["manhattan"]],
    ["times_square", ["davis_day1_first_encounter_trigger", "hotel"]],
    ["hotel_lobby", ["checkin", "elevator"]],
    ["hotel_room", ["settle", "exit"]],
  ] as const) {
    it(stage + " can reach every required interaction in order and after resume", () => {
      const scene = getDay1Manifest(stage);
      const nav = createNavigationRuntime(scene.navigation);
      let previous: {x:number;z:number} = scene.playerSpawn;
      for (const id of targets) {
        const node = [...scene.interactionNodes, ...scene.triggerVolumes].find(n => n.id === id)!;
        for (let p of [scene.playerSpawn, previous]) {
          for (const step of walkingRoute(nav,p,node.position,node.radius)) {
            const reached = clampWalkable(nav, p, step);
            expect(reached.x).toBeCloseTo(step.x, 8);
            expect(reached.z).toBeCloseTo(step.z, 8);
            p = step;
          }
          expect(Math.hypot(p.x-node.position.x,p.z-node.position.z)).toBeLessThan(node.radius);
          previous = p;
        }
      }
    });
  }
});
