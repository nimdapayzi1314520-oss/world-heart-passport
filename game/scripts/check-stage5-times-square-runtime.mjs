import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const candidatePath = resolve(root, "assets/3d/source/scenes/times_square_day1/times_square_day1_candidate.glb");
const formalPath = resolve(root, "assets/3d/scenes/times_square_day1.glb");
const provenanceDir = resolve(root, "assets/3d/source/scenes/times_square_day1/TIMES_SQUARE_CANDIDATE_PROVENANCE");
const evidenceDir = resolve(root, "M3.5_EVIDENCE/STAGE_5_TIMES_SQUARE_RUNTIME");
const evidencePath = resolve(evidenceDir, "RUNTIME_ACCEPTANCE.json");
const errors = [];
let promotionInstalled = false;

const requiredText = async (path, label) => {
  try {
    const value = await readFile(path, "utf8");
    if (!value.trim()) throw new Error("empty");
    return value;
  } catch {
    errors.push(`${label} is missing or empty`);
    return "";
  }
};

const requiredBytes = async (path, label) => {
  try {
    const info = await stat(path);
    if (!info.isFile() || !info.size) throw new Error("empty");
    return readFile(path);
  } catch {
    errors.push(`${label} is missing or empty`);
    return null;
  }
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const candidate = await requiredBytes(candidatePath, "Stage 5 Times Square candidate");
let gltf = null;
if (candidate) {
  if (candidate.toString("ascii", 0, 4) !== "glTF") errors.push("candidate is not a binary GLB");
  else {
    try {
      const jsonLength = candidate.readUInt32LE(12);
      gltf = JSON.parse(candidate.toString("utf8", 20, 20 + jsonLength).replace(/\u0000+$/g, "").trim());
    } catch (error) {
      errors.push(`candidate GLB JSON parse failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

const requiredSemantics = ["M3_5_TIMES_SQUARE_ROOT", "walkable_ground", "collision_static", "player_spawn", "davis_anchor", "camera_bounds", "interaction_davis", "navmesh"];
if (gltf) {
  const nodes = gltf.nodes ?? [];
  const names = new Set(nodes.map((node) => node.name));
  requiredSemantics.filter((name) => !names.has(name)).forEach((name) => errors.push(`missing semantic node: ${name}`));
  const semanticRoot = nodes.find((node) => node.name === "M3_5_TIMES_SQUARE_ROOT");
  if (semanticRoot?.extras?.assetStatus !== "FORMAL_CANDIDATE") errors.push("Stage 5 input must remain FORMAL_CANDIDATE");
  if (semanticRoot?.extras?.formalAssetReady !== false) errors.push("Stage 5 candidate must keep formalAssetReady false");
  if (semanticRoot?.extras?.productionStage !== "STAGE_4B_WORLD_KIT") errors.push("unexpected candidate productionStage");
}

try {
  const formal = await readFile(formalPath);
  if (!candidate || !formal.equals(candidate)) errors.push("promoted formal Times Square is not byte-identical to the Stage 5 reviewed candidate");
  else promotionInstalled = true;
} catch { /* Valid historical Stage 5 state before formal promotion. */ }

const recordedHash = (await requiredText(resolve(provenanceDir, "CANDIDATE_GLTF_SHA256.txt"), "candidate hash record")).trim().split(/\s+/)[0];
if (candidate && recordedHash !== sha256(candidate)) errors.push("candidate hash record does not match the reviewed GLB");

let evidence = null;
try {
  evidence = JSON.parse(await requiredText(evidencePath, "Stage 5 runtime evidence"));
} catch (error) {
  errors.push(`Stage 5 runtime evidence JSON is invalid: ${error instanceof Error ? error.message : String(error)}`);
}

if (evidence) {
  const assert = (condition, message) => { if (!condition) errors.push(message); };
  assert(evidence.candidateSha256 === recordedHash, "runtime evidence references a different candidate hash");
  assert(evidence.runtime?.state === "READY", "Babylon Stage 5 runtime did not reach READY");
  assert(evidence.runtime?.assetClass === "FORMAL_CANDIDATE" && evidence.runtime?.formalAssetReady === false, "runtime candidate classification is invalid");
  assert(evidence.runtime?.developmentOnly === true, "Stage 5 review path must remain development-only");
  assert(evidence.runtime?.roots?.review === true && evidence.runtime?.roots?.formal === false && evidence.runtime?.roots?.proxy === false, "atomic review-root swap evidence is invalid");
  assert(evidence.spatial?.spawnGround === "PASS", "spawn/ground runtime acceptance did not pass");
  assert(evidence.spatial?.navigation === "PASS", "navigation runtime acceptance did not pass");
  assert(evidence.spatial?.majorCollision === "PASS", "major-collision runtime acceptance did not pass");
  assert(evidence.spatial?.cameraBounds === "PASS", "camera-bound runtime acceptance did not pass");
  assert(evidence.davis?.anchor === "PASS" && evidence.davis?.grounded === "PASS" && evidence.davis?.trigger === "PASS", "Davis environment binding did not pass");
  assert(evidence.dialogue?.canonicalLine === "PASS" && evidence.dialogue?.checkpointBefore === 5 && evidence.dialogue?.checkpointAfter === 6, "Davis dialogue/checkpoint evidence is invalid");
  assert(evidence.saveLoad?.davisCheckpoint === "PASS", "Davis save/load checkpoint regression did not pass");
  assert(evidence.performance?.samples >= 180, "desktop performance capture is shorter than 180 samples");
  assert(evidence.performance?.averageFps >= 55 && evidence.performance?.minimumFps >= 45, "desktop FPS acceptance threshold failed");
  assert(evidence.performance?.maximumDrawCalls <= 180, "Times Square draw-call budget exceeded");
  assert(evidence.browserConsole?.warnings === 0 && evidence.browserConsole?.errors === 0, "clean runtime browser console is not error-free");
  assert(evidence.productionIsolation?.build === "PASS" && evidence.productionIsolation?.stage5QueryIgnored === true && evidence.productionIsolation?.stage5InspectorPresent === false, "production build does not fully isolate the Stage 5 review path");
  assert(evidence.productionIsolation?.candidateAssetHeadersPresent === false, "production preview exposed candidate asset headers");
  assert(evidence.formalTimesSquareSlot === "MISSING_FORMAL", "formal Times Square slot status is not preserved");
  assert(evidence.productionVisualPass === "BLOCKED", "Stage 5 evidence must not claim Production Visual PASS");
}

for (const name of ["01_spawn_runtime.jpg", "02_davis_dialogue.jpg", "03_checkpoint_performance.jpg", "04_davis_checkpoint.jpg"]) {
  await requiredBytes(resolve(evidenceDir, name), `Stage 5 screenshot ${name}`);
}

const stage5Source = await requiredText(resolve(root, "client/src/game/Stage5TimesSquareReview.ts"), "Stage 5 runtime loader");
const sceneLoaderSource = await requiredText(resolve(root, "client/src/game/SceneLoader.ts"), "scene loader");
const viteSource = await requiredText(resolve(root, "vite.config.ts"), "Vite configuration");
const performanceSource = await requiredText(resolve(root, "client/src/game/PerformanceSampler.ts"), "performance sampler");
if (!stage5Source.includes("if (!development) return false")) errors.push("Stage 5 query gate is not explicitly development-only");
if (!viteSource.includes("configureServer") || !viteSource.includes("X-WHP-Formal-Asset-Ready\": \"false")) errors.push("development candidate endpoint contract is missing");
if (!sceneLoaderSource.includes("formalRoot.setEnabled(false)") || !sceneLoaderSource.includes("reviewRoot.setEnabled(ready)")) errors.push("review/formal atomic root isolation is missing");
if (!performanceSource.includes("SceneInstrumentation") || !performanceSource.includes("drawCallsCounter.current")) errors.push("performance capture is not using Babylon draw-call instrumentation");

if (errors.length) {
  console.error(`STAGE_5_TIMES_SQUARE_RUNTIME_GATE: FAIL\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log([
  "STAGE_5_TIMES_SQUARE_RUNTIME_GATE: PASS",
  `CANDIDATE_SHA256: ${recordedHash}`,
  `RUNTIME_STATE: ${evidence.runtime.state}`,
  `VISIBLE_MESHES: ${evidence.import.visibleMeshes}`,
  `VISIBLE_TRIANGLES: ${evidence.import.triangles}`,
  `PERFORMANCE_SAMPLES: ${evidence.performance.samples}`,
  `AVERAGE_FPS: ${evidence.performance.averageFps}`,
  `MINIMUM_FPS: ${evidence.performance.minimumFps}`,
  `MAXIMUM_DRAW_CALLS: ${evidence.performance.maximumDrawCalls}`,
  "PRODUCTION_STAGE5_QUERY: DISABLED",
  `FORMAL_TIMES_SQUARE_SLOT: ${promotionInstalled ? "PROMOTED_IDENTICAL_HASH" : "MISSING_FORMAL"}`,
  `CANDIDATE_STATE: ${promotionInstalled ? "STAGE5_RUNTIME_ACCEPTED_AND_PROMOTED" : "STAGE5_RUNTIME_ACCEPTED_PROMOTION_REVIEW_REQUIRED"}`,
  `PRODUCTION_VISUAL_PASS: ${promotionInstalled ? "REQUIRES_SEPARATE_PROMOTION_GATE" : "BLOCKED"}`,
].join("\n"));
