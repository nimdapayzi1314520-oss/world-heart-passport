// Node >= 20. Run "node validate-lh.mjs <file-or-directory> [...]" with
// @babylonjs/core & loaders 9.22.2 and gltf-validator 2.0.0-dev.3.10.
// Headless technical checks only. No texture rendering or release approval.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { Logger, NullEngine, Scene, LoadAssetContainerAsync, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import validator from "gltf-validator";

const sceneRanges = {
  new_york_harbor_day1: [25, 350],
  times_square_day1: [20, 500],
  butler_study: [8, 80],
};

function list(path) {
  if (!statSync(path).isDirectory()) return /_lh\.glb$/i.test(path) ? [path] : [];
  return readdirSync(path, { withFileTypes: true })
    .filter((d) => !d.isSymbolicLink() && d.name !== "node_modules" && !d.name.startsWith("."))
    .flatMap((d) => list(join(path, d.name)));
}

const round = (x) => Number(x.toFixed(6));
function checkScene(scene) {
  const nodes = {};
  for (const name of ["WALKABLE", "COLLISION_ROOT", "PLAYER_SPAWN", "INTERACTION_ANCHOR"]) {
    const node = scene.getNodeByName(name);
    assert(node, "Missing " + name);
    node.computeWorldMatrix(true);
    const pos = node.getAbsolutePosition().asArray();
    assert(pos.every(Number.isFinite), "Bad position for " + name);
    nodes[name] = pos.map(round);
    if (name === "WALKABLE" || name === "COLLISION_ROOT") {
      const count = [node, ...node.getChildMeshes()].filter((m) => m.getTotalVertices?.() > 0).length;
      assert(count, "No geometry in " + name);
      nodes[name] = { meshes: count };
    }
  }
  return nodes;
}

function checkCharacter(scene, meshes) {
  const skins = meshes.filter((m) => m.skeleton?.bones.length && m.isVerticesDataPresent("matricesWeights")
    && m.isVerticesDataPresent("matricesIndices"));
  assert(skins.length, "No mesh with bones, joints and skin weights");
  const result = { bones: scene.skeletons.map((s) => s.bones.length), skinnedMeshes: skins.length,
    clips: scene.animationGroups.map((g) => g.name), peakVertexDistanceMeters: {} };
  for (const clip of ["idle", "walk"]) {
    const group = scene.animationGroups.find((g) => g.name.toLowerCase() === clip);
    assert(group && group.to > group.from, "Missing or empty clip " + clip);
    group.start(false);
    group.pause();
    let peak = 0;
    const bind = [];
    for (let step = 0; step <= 8; step++) {
      group.goToFrame(group.from + (group.to - group.from) * step / 8);
      for (const skeleton of scene.skeletons) skeleton.prepare(true);
      skins.forEach((mesh, k) => {
        const p = mesh.getPositionData(true);
        if (!step) bind[k] = p.slice();
        const first = bind[k];
        for (let i = 0; i < p.length; i += 3) {
          const x = p[i] - first[i], y = p[i + 1] - first[i + 1], z = p[i + 2] - first[i + 2];
          peak = Math.max(peak, x*x + y*y + z*z);
        }
      });
    }
    group.stop();
    assert(Number.isFinite(peak) && peak > 1e-10, "No finite skinned vertex motion in " + clip);
    result.peakVertexDistanceMeters[clip] = round(Math.sqrt(peak));
  }
  return result;
}

async function inspect(path, engine) {
  const result = { file: basename(path) };
  const scene = new Scene(engine);
  try {
    const bytes = new Uint8Array(readFileSync(path));
    result.sha256 = createHash("sha256").update(bytes).digest("hex");
    const { issues } = await validator.validateBytes(bytes, { format: "glb", maxIssues: 1000 });
    result.khronos = { errors: issues.numErrors, warnings: issues.numWarnings, truncated: issues.truncated,
      examples: issues.messages.filter((m) => m.severity < 2).slice(0, 3) };
    assert(!issues.numErrors && !issues.truncated, "Khronos validation failed or was truncated");
    const container = await LoadAssetContainerAsync(bytes, scene, {
      pluginExtension: ".glb", pluginOptions: { gltf: { animationStartMode: 0 } },
    });
    container.addAllToScene();
    assert(!scene.useRightHandedSystem, "Expected Babylon left-handed scene");
    const id = basename(path).replace(/_lh\.glb$/i, "");
    const low = new Vector3(Infinity, Infinity, Infinity);
    const high = low.scale(-1);
    const meshes = scene.meshes.filter((m) => m.getTotalVertices() > 0);
    for (const m of meshes) {
      m.computeWorldMatrix(true);
      const box = m.getBoundingInfo().boundingBox;
      low.minimizeInPlace(box.minimumWorld);
      high.maximizeInPlace(box.maximumWorld);
    }
    result.meshes = meshes.length;
    const d = Vector3.Distance(low, high);
    const [min, max] = sceneRanges[id] ?? [0.8, 4];
    result.boundsMeters = [low.asArray().map(round), high.asArray().map(round)];
    assert(d >= min && d <= max, 'Unexpected bounding diagonal ' + d);
    if (sceneRanges[id]) result.nodes = checkScene(scene);
    else result.character = checkCharacter(scene, meshes);
  } catch (error) {
    result.failure = error.message;
    process.exitCode = 1;
  } finally {
    scene.dispose();
  }
  return result;
}

const paths = [...new Set(process.argv.slice(2).flatMap(list))].sort();
assert(paths.length, "Pass one or more *_lh.glb files or directories");
Logger.LogLevels = Logger.ErrorLogLevel;
const engine = new NullEngine();
const assets = [];
try {
  for (const path of paths) assets.push(await inspect(path, engine));
} finally {
  engine.dispose();
}
console.log(JSON.stringify({ babylon: NullEngine.Version, gltfValidator: validator.version(),
  mode: "NullEngine LH", assets }, null, 2));
