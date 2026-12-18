import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { CameraObstructionController, safeCameraRadius } from "../src/game/CameraObstruction";
import { cameraProfileForStage } from "../src/game/CameraProfile";
import { clampWalkable, createNavigationRuntime, isWalkable } from "../src/game/NavigationSystem";
import { PlayerController } from "../src/game/PlayerController";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { bearingTo, cameraRelativeMove, viewHeading } from "../src/game/DayOneGuidance";
import { followRoute, walkingRoute } from "../src/game/DayOneWalk";
import { DayOneTrail } from "../src/game/DayOneTrail";
import { buildMidtownStreet } from "../src/game/scenes/times-square/MidtownStreet";
import { createDevProxyContext } from "../src/game/WorldFactory";
import { getDay1Manifest } from "../src/game/scenes/SceneRegistry";

describe("R3 swept player collision", () => {
  const navigation = () => createNavigationRuntime({
    mode: "ENGINEERING_BOUNDS" as const,
    bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 },
    agentRadius: .5,
    blockedZones: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }],
  });

  it("keeps the player capsule inside world bounds", () => {
    expect(clampWalkable(navigation(), { x: 0, z: 0 }, { x: 20, z: -20 })).toEqual({ x: 4.5, z: -4.5 });
  });

  it("sweeps across a blocker instead of tunnelling through it", () => {
    const runtime = navigation();
    const stopped = clampWalkable(runtime, { x: -4, z: 0 }, { x: 4, z: 0 });
    expect(stopped.x).toBeCloseTo(-1.5, 3);
    expect(stopped.z).toBe(0);
    expect(isWalkable(runtime, stopped)).toBe(true);
    expect(isWalkable(runtime, { x: -1.25, z: 0 })).toBe(false);
  });

  it("slides the remaining movement along a wall", () => {
    const slid = clampWalkable(navigation(), { x: -4, z: -3 }, { x: 0, z: 3 });
    expect(slid.x).toBeCloseTo(-1.5, 3);
    expect(slid.z).toBeCloseTo(3, 3);
  });
});

describe("R3 calm travel locomotion", () => {
  it("keeps preview street architecture batched under the disposable scene root", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode("test", scene);
    const ctx = createDevProxyContext(scene, root);
    buildMidtownStreet(ctx);
    const mesh = scene.getMeshByName("midtown_architecture")!;
    expect(mesh.isDescendantOf(root)).toBe(true);
    expect(mesh.getTotalVertices()).toBeLessThan(65536);
    expect(mesh.getTotalIndices() / 3).toBeLessThan(25000);
    expect(mesh.getBoundingInfo().boundingBox.maximum.z).toBeGreaterThan(25);
    expect(mesh.getBoundingInfo().boundingBox.minimum.z).toBeLessThan(-20);
    ctx.dispose();
    root.dispose();
    expect(scene.meshes).toHaveLength(0);
    scene.dispose();
    engine.dispose();
  });

  it("reuses one non-blocking floor trail and removes passed arrows and level resources", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const nav = createNavigationRuntime(getDay1Manifest("times_square").navigation);
    const trail = new DayOneTrail(scene, nav);
    const from = { x: 0, z: 16 }, to = { x: 0, z: -4 };
    const route = walkingRoute(nav, from, to, 2);
    trail.update(from, to, 2, true, false, route);
    const mesh = scene.meshes[0];
    expect(mesh.isPickable).toBe(false);
    const count = mesh.subMeshes[0].indexCount;
    trail.update({ x: 0, z: 15 }, to, 2, true, false, route);
    expect(mesh.subMeshes[0].indexCount).toBeLessThan(count);
    expect(mesh.subMeshes[0].getBoundingInfo()?.boundingSphere.radius).toBeGreaterThan(0);
    trail.update(from, to, 2, false, true, []);
    expect(mesh.isEnabled()).toBe(false);
    trail.update(from, to, 2, false, false, []);
    expect(scene.meshes).toHaveLength(1);
    expect(mesh.subMeshes[0].indexCount).toBe(count);
    trail.update(to, to, 2, false, false, []);
    expect(mesh.isEnabled()).toBe(false);
    trail.dispose();
    expect(scene.meshes).toHaveLength(0);
    expect(scene.materials.find(m => m.name === "day1_guidance_gold")).toBeUndefined();
    scene.dispose();
    engine.dispose();
  });

  it("projects movement and bearings onto the same screen axes at every camera angle", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const camera = new ArcRotateCamera("orbit", 0, 1.2, 8, Vector3.Zero(), scene);
    for (const alpha of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 2.73]) {
      camera.alpha = alpha;
      const from = { x: 0, z: 0, heading: viewHeading(alpha) };
      const right = cameraRelativeMove({ x: 1, z: 0 }, alpha);
      const forward = cameraRelativeMove({ x: 0, z: -1 }, alpha);
      const view = camera.getViewMatrix(true);
      expect(Vector3.TransformCoordinates(new Vector3(right.x, 0, right.z), view).x).toBeCloseTo(1);
      expect(Vector3.TransformCoordinates(new Vector3(forward.x, 0, forward.z), view).y).toBeGreaterThan(0);
      expect(bearingTo(from, right)).toBeCloseTo(Math.PI / 2);
      expect(bearingTo(from, forward)).toBeCloseTo(0);
    }
    scene.dispose();
    engine.dispose();
  });

  it("walks all four scenes around obstacles and stops without sliding at 20 and 60 fps", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const player = new PlayerController(scene, defaultAvatar(), async () => ({ status: "failed", readiness: "MISSING", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], dispose: () => undefined }));
    for (const fps of [20, 60]) {
      for (const [stage, ids] of [
        ["harbor", ["manhattan"]],
        ["times_square", ["davis_day1_first_encounter_trigger", "hotel"]],
        ["hotel_lobby", ["checkin", "elevator"]],
        ["hotel_room", ["settle", "window", "exit"]],
      ] as const) {
        const manifest = getDay1Manifest(stage);
        const nav = createNavigationRuntime(manifest.navigation);
        const spawn = manifest.playerSpawn;
        player.place(new Vector3(spawn.x, spawn.y, spawn.z));
        const pos = player.root.position;
        for (const id of ids) {
          const node = [...manifest.interactionNodes, ...manifest.triggerVolumes].find(n => n.id === id)!;
          const route = walkingRoute(nav, pos, node.position, node.radius);
          for (let i = 0; route.length && i < fps * 18; i++) {
            followRoute(player, nav, route, 1 / fps);
            expect(isWalkable(nav, pos)).toBe(true);
          }
          expect(route, id).toHaveLength(0);
          expect(Math.hypot(pos.x - node.position.x, pos.z - node.position.z), id).toBeLessThan(node.radius);
          expect(player.locomotionSpeed).toBe(0);
          const stopped = pos.clone();
          player.update(1 / fps, { x: 0, z: 0 }, nav);
          expect([pos.x, pos.z]).toEqual([stopped.x, stopped.z]);
        }
      }
    }
    await player.whenPlayerAssetSettled();
    player.dispose();
    scene.dispose();
    engine.dispose();
  });

  it("accelerates, normalizes diagonal input and decelerates into Idle", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const player = new PlayerController(scene, defaultAvatar(), async () => ({ status: "failed", readiness: "MISSING", playerAssetReady: false, assetStatus: "DEV_PROXY_PLAYER", formalAssetReady: false, animationGroups: [], dispose: () => undefined }));
    const navigation = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 } });

    for (let frame = 0; frame < 60; frame += 1) player.update(1 / 60, { x: 1, z: -1 }, navigation);
    const diagonalDistance = Math.hypot(player.root.position.x, player.root.position.z);
    expect(player.locomotionSpeed).toBeCloseTo(3.25, 2);
    expect(diagonalDistance).toBeGreaterThan(2.4);
    expect(diagonalDistance).toBeLessThan(3.25);
    expect(player.animationState).toBe("Walk");
    const before = player.root.position.clone();
    player.update(1 / 60, { x: -1, z: 1 }, navigation);
    expect(player.root.position.x).toBeLessThan(before.x);
    expect(player.root.position.z).toBeGreaterThan(before.z);

    for (let frame = 0; frame < 30; frame += 1) player.update(1 / 60, { x: 0, z: 0 }, navigation);
    expect(player.locomotionSpeed).toBe(0);
    expect(player.animationState).toBe("Idle");
    await player.whenPlayerAssetSettled();
    player.dispose();
    scene.dispose();
    engine.dispose();
  });
});

describe("R3 third-person camera containment", () => {
  it("uses tighter profiles in both hotel interiors", () => {
    const outdoor = cameraProfileForStage("times_square");
    const lobby = cameraProfileForStage("hotel_lobby");
    const room = cameraProfileForStage("hotel_room");
    expect(lobby.radius).toBeLessThan(outdoor.radius);
    expect(lobby.upperRadiusLimit).toBeLessThan(outdoor.upperRadiusLimit);
    expect(room.upperRadiusLimit).toBeLessThan(lobby.upperRadiusLimit);
    expect(room.lowerBetaLimit).toBeGreaterThan(outdoor.lowerBetaLimit);
  });

  it("computes a padded obstruction radius without crossing the player-safe minimum", () => {
    expect(safeCameraRadius(10, null, 1.5)).toBe(10);
    expect(safeCameraRadius(10, 4, 1.5)).toBeCloseTo(3.66, 5);
    expect(safeCameraRadius(10, .5, 1.5)).toBe(1.5);
  });

  it("pulls the orbit in front of environment geometry and restores it when clear", () => {
    const engine = new NullEngine({ renderWidth: 128, renderHeight: 128 });
    const scene = new Scene(engine);
    const root = new TransformNode("environment", scene);
    const wall = MeshBuilder.CreateBox("camera_wall", { width: 4, height: 4, depth: .5 }, scene);
    wall.position.z = 4;
    wall.parent = root;
    wall.computeWorldMatrix(true);
    const camera = new ArcRotateCamera("camera", Math.PI / 2, Math.PI / 2, 10, Vector3.Zero(), scene);
    const profile = cameraProfileForStage("times_square");
    const obstruction = new CameraObstructionController();
    obstruction.reset(camera, profile);
    camera.radius = 10;

    const blocked = obstruction.update(scene, camera, Vector3.Zero(), [root], 1 / 60);
    expect(blocked.obstructed).toBe(true);
    expect(blocked.appliedRadius).toBeLessThan(4);
    expect(camera.lowerRadiusLimit).toBeLessThan(profile.lowerRadiusLimit);

    wall.setEnabled(false);
    let clear = blocked;
    for (let frame = 0; frame < 120; frame += 1) clear = obstruction.update(scene, camera, Vector3.Zero(), [root], 1 / 60);
    expect(clear.obstructed).toBe(false);
    expect(clear.appliedRadius).toBeCloseTo(10, 3);
    expect(camera.lowerRadiusLimit).toBeCloseTo(profile.lowerRadiusLimit, 3);

    scene.dispose();
    engine.dispose();
  });
});
