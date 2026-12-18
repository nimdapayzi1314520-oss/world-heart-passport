import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it, onTestFinished } from "vitest";
import { CameraObstructionController, followCameraTarget } from "../src/game/CameraObstruction";
import { cameraProfileForStage } from "../src/game/CameraProfile";

function orbit() {
  const engine = new NullEngine();
  onTestFinished(() => engine.dispose());
  const scene = new Scene(engine);
  // Without a triangle material Babylon can fall back to the bounds centre.
  const material = new StandardMaterial("environment", scene);
  const root = new TransformNode("harbor", scene);
  const target = new Vector3(0, 1.25, 0);
  const profile = cameraProfileForStage("harbor");
  const camera = new ArcRotateCamera("orbit", Math.PI / 2, 1.45, profile.radius, target, scene);
  const controller = new CameraObstructionController();
  controller.reset(camera, profile);
  const box = (name: string, z: number, width = 6, height = 5, depth = .1) => {
    const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.material = material;
    mesh.parent = root;
    mesh.position.set(0, target.y + z / Math.tan(camera.beta), z);
    mesh.computeWorldMatrix(true);
    return mesh;
  };
  const frame = (dt = 1 / 60, outerRadiusLimit = Number.POSITIVE_INFINITY) => controller.update(scene, camera, target, [root], dt, outerRadiusLimit);
  return { camera, controller, profile, box, frame, target };
}

describe("mobile third-person obstruction", () => {
  it("filters the walking bob without changing the ground height or frame-time response", () => {
    const follow = (fps: number) => {
      let target = new Vector3(0, 1.3, 0);
      for (let i = 0; i < fps / 2; i++) {
        target = followCameraTarget(target, new Vector3(2, .05 + .025 * Math.sin(i), 3), .05, 1 / fps);
        expect(target.y).toBeCloseTo(1.3, 8);
      }
      return target;
    };
    const low = follow(20);
    expect(low.x).toBeGreaterThan(1.5);
    expect(Vector3.Distance(low, follow(120))).toBeLessThan(.00001);
  });

  it("returns from dialogue to the requested zoom even when a wall compressed the orbit", () => {
    const { camera, controller, box, frame } = orbit();
    camera.radius = 9.5;
    const wall = box("wall", 4);
    const compressed = frame().appliedRadius;
    const requested = controller.requestedRadius;
    for (let i = 0; i < 30; i++) {
      controller.approachRadius(7, 1 / 30);
      expect(frame(1 / 30).appliedRadius).toBe(compressed);
    }
    expect(controller.requestedRadius).toBeCloseTo(7, 1);
    wall.setEnabled(false);
    for (let i = 0; i < 60; i++) {
      controller.approachRadius(requested, 1 / 30);
      frame(1 / 30);
    }
    expect(camera.radius).toBeCloseTo(9.5, 2);
  });

  it("keeps the orbit inside an authored camera-volume radius without losing the requested zoom", () => {
    const { camera, controller, frame } = orbit();
    camera.radius = 9.2;
    const first = frame(1 / 60, 2);
    expect(first.boundaryClamped).toBe(true);
    expect(first.appliedRadius).toBe(2);
    expect(controller.requestedRadius).toBeCloseTo(9.2, 5);

    const next = frame(1 / 60, 2);
    expect(next.appliedRadius).toBe(2);
    expect(controller.requestedRadius).toBeCloseTo(9.2, 5);
  });

  it("keeps the harbor orbit across thin posts, rails and small props, but still finds a thin wall behind them", () => {
    const { camera, profile, box, frame } = orbit();
    box("harbor_light_post", 3, .1, 3.66, .1);
    box("harbor_gallery_pillar_1", 4, .25, 6.1, .29);
    box("harbor_rail", 5, 2.7, .08, .1);
    box("small_prop", 6, .38, .45, .32);
    const player = box("traveler_formal", 2);
    player.parent = null;
    expect(frame().appliedRadius).toBe(profile.radius);
    const wall = box("wall", 7, 8, 4, .06);
    const hit = frame();
    expect(hit.hitDistance).toBeCloseTo(6.97 / Math.sin(camera.beta), 4);
    expect(hit.appliedRadius).toBeCloseTo(hit.hitDistance! - .34);
    expect(wall.visibility).toBe(1);
    expect(player.visibility).toBe(1);
  });

  it("holds through brief gaps, then eases out even with a second wall still in view", () => {
    const { box, frame } = orbit();
    const near = box("front_wall", 3);
    box("back_wall", 7);
    const inside = frame().appliedRadius;
    for (let i = 0; i < 6; i++) {
      near.setEnabled(false);
      expect(frame(.05).appliedRadius).toBe(inside);
      near.setEnabled(true);
      expect(frame(.05).appliedRadius).toBe(inside);
    }
    near.setEnabled(false);
    let state = frame();
    for (let i = 0; i < 60; i++) {
      const next = frame();
      expect(next.appliedRadius).toBeGreaterThanOrEqual(state.appliedRadius);
      expect(next.appliedRadius).toBeLessThanOrEqual(next.hitDistance! - .34);
      state = next;
    }
    expect(state.appliedRadius).toBeCloseTo(state.hitDistance! - .34, 1);
  });

  it("avoids wall-edge pumping and restores the user's zoom at the same rate across frame times", () => {
    const { camera, controller, profile, box, frame } = orbit();
    const wall = box("wall", 4);
    const samples = [20, 60, 120].map(fps => {
      camera.radius = 9;
      controller.reset(camera, profile);
      wall.setEnabled(true);
      const blocked = frame(1 / fps);
      wall.setEnabled(false);
      expect(frame(1 / fps).appliedRadius).toBe(blocked.appliedRadius);
      let state = blocked;
      for (let i = 1; i < fps * .25; i++) state = frame(1 / fps);
      expect(state.preferredRadius).toBe(9);
      expect(state.appliedRadius).toBeGreaterThan(blocked.appliedRadius);
      return state.appliedRadius;
    });
    expect(Math.max(...samples) - Math.min(...samples)).toBeLessThan(.001);
  });
});
