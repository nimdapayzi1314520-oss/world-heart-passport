import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it, vi } from "vitest";
import { createDevProxyContext } from "../src/game/WorldFactory";
import { createNavigationRuntime, isWalkable } from "../src/game/NavigationSystem";
import { GameStateStore } from "../src/game/GameState";
import { walkingRoute } from "../src/game/DayOneWalk";
import { approachRouteHeading, bearingTo, viewHeading } from "../src/game/DayOneGuidance";
import { createTravelerShadow } from "../src/game/TravelerShadow";

describe("Local Day 1 playable environments", () => {
  it("turns toward the actual destination without spinning across the orbit seam", () => {
    const from = { x: 0, z: 0 };
    for (const target of [{ x: 15, z: 4 }, { x: 7.2, z: -5.6 }, { x: 0, z: 4.6 }]) {
      let alpha = -Math.PI + .01;
      for (let i = 0; i < 180; i++) {
        const next = approachRouteHeading(alpha, from, target, 1 / 60);
        expect(Math.abs(next - alpha)).toBeLessThan(.037);
        alpha = next;
      }
      expect(bearingTo({ ...from, heading: viewHeading(alpha) }, target)).toBeCloseTo(0, 3);
      expect(approachRouteHeading(alpha, from, from, 1 / 60)).toBe(alpha);
    }
  });

  it("keeps one immutable frame view until a save changes without exposing the rest of the campaign", () => {
    const state = new GameStateStore();
    const first = state.progress;
    expect(first).toBe(state.progress);
    expect(Object.isFrozen(first.day1)).toBe(true);
    expect(first).not.toHaveProperty("foundation");
    state.setStage("harbor");
    state.completeArrival();
    expect(state.recordHarborMoment()).toBe(true);
    expect(state.progress.day1.harborMomentSeen).toBe(true);
    expect(first.day1.harborMomentSeen).toBe(false);
    state.reset();
    expect(state.progress.day1.harborMomentSeen).toBe(false);
  });

  it("releases contact shading when the traveler or lease exits first", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    for (const parentFirst of [true, false]) {
      const parent = new TransformNode("player", scene);
      const patch = createTravelerShadow(scene, parent, .03);
      expect(patch.isPickable).toBe(false);
      if (parentFirst) parent.dispose();
      patch.dispose();
      if (!parentFirst) parent.dispose();
      expect(scene.materials.find(m => m.name.includes("shadow_ink"))).toBeUndefined();
      expect(scene.meshes).toHaveLength(0);
    }
    scene.dispose();
    engine.dispose();
  });

  it("keeps the local tour below the geometry limits and releases every level batch", async () => {
    vi.stubEnv("VITE_LOCAL_DAY1", "1");
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
      const { harborManifest: dock } = await import("../src/game/scenes/harbor/harbor.manifest");
      const { hotelLobbyManifest: lobby } = await import("../src/game/scenes/hotel-lobby/hotel-lobby.manifest");
      const { hotelRoomManifest: room } = await import("../src/game/scenes/hotel-room/hotel-room.manifest");
      for (const [manifest, batch, path, solid] of [
        [dock, "harbor_timber_pier", ["harbor_imprint", "manhattan"], { x: 2, z: -5.4 }],
        [lobby, "heartline_reception_detail", ["checkin", "elevator"], { x: 7.2, z: -5.6 }],
        [room, "heartline_bedroom_detail", ["settle", "window", "exit"], { x: -6.1, z: -3.3 }],
      ] as const) {
        const root = new TransformNode("preview", scene);
        const ctx = createDevProxyContext(scene, root);
        manifest.buildDevProxy(ctx);
        const focus = scene.getMeshByName(batch)!;
        expect(focus.isDescendantOf(root)).toBe(true);
        expect(focus.isPickable).toBe(false);
        expect(scene.meshes.length).toBeLessThan(manifest.performanceBudget.drawCalls);
        expect(scene.meshes.reduce((sum, mesh) => sum + mesh.getTotalIndices() / 3, 0)).toBeLessThan(manifest.performanceBudget.triangles);
        for (const mesh of scene.meshes) {
          expect(mesh.getTotalVertices()).toBeLessThan(65536);
          expect(mesh.getBoundingInfo().boundingSphere.radius).toBeGreaterThan(0);
          expect(mesh.getBoundingInfo().boundingSphere.radius).toBeLessThan(350);
        }
        expect(scene.meshes.some(m => /harbor_horizon|lobby_window_city_view|room_window_night_sky/.test(m.name))).toBe(false);
        const nav = createNavigationRuntime(manifest.navigation);
        expect(isWalkable(nav, solid)).toBe(false);
        let pos: { x: number; z: number } = manifest.playerSpawn;
        for (const id of path) {
          const target = manifest.interactionNodes.find(n => n.id === id)!;
          for (const next of walkingRoute(nav, pos, target.position, target.radius)) {
            expect(isWalkable(nav, next)).toBe(true);
            pos = next;
          }
          expect(Math.hypot(pos.x - target.position.x, pos.z - target.position.z)).toBeLessThan(target.radius);
        }
        ctx.dispose();
        root.dispose();
        expect(scene.meshes).toHaveLength(0);
        expect(scene.materials.filter(m => m.name !== "default material").map(m => m.name)).toEqual([]);
        expect(scene.transformNodes).toHaveLength(0);
      }
    } finally {
      scene.dispose();
      engine.dispose();
      vi.unstubAllEnvs();
    }
  });
});
