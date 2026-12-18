import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const paths = {
  candidate: resolve(root, "assets/3d/source/scenes/times_square_day1/times_square_day1_candidate.glb"),
  formal: resolve(root, "assets/3d/scenes/times_square_day1.glb"),
  publicFormal: resolve(root, "client/public/assets/3d/scenes/times_square_day1.glb"),
  candidateHash: resolve(root, "assets/3d/source/scenes/times_square_day1/TIMES_SQUARE_CANDIDATE_PROVENANCE/CANDIDATE_GLTF_SHA256.txt"),
  provenance: resolve(root, "assets/3d/ASSET_PROVENANCE.json"),
  publicManifest: resolve(root, "client/public/assets/3d/m3.5-formal-asset-manifest.json"),
  candidateEvidence: resolve(root, "M3.5_EVIDENCE/STAGE_5_TIMES_SQUARE_RUNTIME/RUNTIME_ACCEPTANCE.json"),
  formalEvidence: resolve(root, "M3.5_EVIDENCE/STAGE_5_FORMAL_PROMOTION/FORMAL_RUNTIME_ACCEPTANCE.json"),
};

const errors = [];
const readBytes = async (path, label) => {
  try {
    const info = await stat(path);
    if (!info.isFile() || info.size === 0) throw new Error("empty");
    return await readFile(path);
  } catch {
    errors.push(`${label} is missing or empty`);
    return null;
  }
};
const readJson = async (path, label) => {
  const bytes = await readBytes(path, label);
  if (!bytes) return null;
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    errors.push(`${label} is invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
};
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const expect = (condition, message) => { if (!condition) errors.push(message); };
const hasFile = async (relative) => Boolean(await readBytes(resolve(root, relative), relative));

const candidate = await readBytes(paths.candidate, "reviewed Times Square candidate");
const formal = await readBytes(paths.formal, "formal Times Square GLB");
const publicFormal = await readBytes(paths.publicFormal, "public formal Times Square GLB");
let candidateHash = "";
try {
  candidateHash = (await readFile(paths.candidateHash, "utf8")).trim().split(/\s+/)[0] || "";
} catch {
  errors.push("reviewed candidate hash record is missing or empty");
}
const candidateActualHash = candidate ? sha256(candidate) : "";
const formalActualHash = formal ? sha256(formal) : "";
const publicActualHash = publicFormal ? sha256(publicFormal) : "";
expect(Boolean(candidate), "reviewed candidate GLB must exist before promotion");
expect(Boolean(formal), "formal Times Square GLB must exist");
expect(Boolean(publicFormal), "public formal Times Square GLB must exist");
expect(candidateActualHash === candidateHash, "candidate hash record does not match reviewed candidate");
expect(formalActualHash === candidateActualHash, "formal Times Square GLB is not byte-identical to the reviewed candidate");
expect(publicActualHash === formalActualHash, "public formal Times Square GLB is not byte-identical to the formal slot");

if (candidate && candidate.toString("ascii", 0, 4) === "glTF") {
  try {
    const jsonLength = candidate.readUInt32LE(12);
    const gltf = JSON.parse(candidate.toString("utf8", 20, 20 + jsonLength).replace(/\u0000+$/g, "").trim());
    const nodes = gltf.nodes ?? [];
    const names = new Set(nodes.map((node) => node.name));
    for (const required of ["M3_5_TIMES_SQUARE_ROOT", "walkable_ground", "collision_static", "player_spawn", "davis_anchor", "camera_bounds", "interaction_davis", "navmesh"]) {
      expect(names.has(required), `promoted GLB is missing semantic node: ${required}`);
    }
    const rootNode = nodes.find((node) => node.name === "M3_5_TIMES_SQUARE_ROOT");
    expect(rootNode?.extras?.assetStatus === "FORMAL_CANDIDATE", "reviewed candidate root classification changed unexpectedly");
    expect(rootNode?.extras?.formalAssetReady === false, "reviewed candidate formalAssetReady must remain false in the immutable source candidate");
  } catch (error) {
    errors.push(`reviewed candidate GLB semantic parse failed: ${error instanceof Error ? error.message : String(error)}`);
  }
} else if (candidate) {
  errors.push("reviewed candidate is not a binary GLB");
}

const provenance = await readJson(paths.provenance, "formal asset provenance");
if (provenance) {
  const timesSquare = provenance.assets?.find((asset) => asset.id === "times_square_day1");
  expect(Boolean(timesSquare), "formal Times Square provenance entry is missing from delivered assets");
  if (timesSquare) {
    expect(timesSquare.targetPath === "assets/3d/scenes/times_square_day1.glb", "formal Times Square provenance target path is wrong");
    expect(timesSquare.formalAssetState === "FORMAL_ACCEPTED", "formal Times Square provenance state is not FORMAL_ACCEPTED");
    expect(timesSquare.candidateSha256 === candidateActualHash, "formal Times Square provenance candidate hash is wrong");
    expect(timesSquare.finalSha256 === formalActualHash, "formal Times Square provenance final hash is wrong");
    expect(timesSquare.sourcePath === "assets/3d/source/scenes/times_square_day1/times_square_day1_source.blend", "formal Times Square source path is wrong");
    expect(timesSquare.runtimeEvidencePath === "M3.5_EVIDENCE/STAGE_5_FORMAL_PROMOTION", "formal Times Square runtime evidence path is wrong");
  }
  expect(!provenance.requiredSlotsAwaitingDelivery?.some((asset) => asset.id === "times_square_day1"), "promoted Times Square remains in requiredSlotsAwaitingDelivery");
}

const publicManifest = await readJson(paths.publicManifest, "public formal asset manifest");
if (publicManifest) {
  const timesSquare = publicManifest.assets?.find((asset) => asset.id === "times_square_day1");
  expect(timesSquare?.formalAssetReady === true, "public formal asset manifest does not mark Times Square ready");
  expect(timesSquare?.relative === "assets/3d/scenes/times_square_day1.glb", "public formal asset manifest path is wrong");
}

const candidateEvidence = await readJson(paths.candidateEvidence, "historical Stage 5 candidate evidence");
if (candidateEvidence) {
  expect(candidateEvidence.candidateSha256 === candidateActualHash, "historical Stage 5 evidence references a different candidate hash");
  expect(candidateEvidence.runtime?.assetClass === "FORMAL_CANDIDATE" && candidateEvidence.runtime?.formalAssetReady === false, "historical Stage 5 evidence no longer preserves candidate classification");
  expect(candidateEvidence.runtime?.developmentOnly === true, "historical Stage 5 candidate route is not explicitly development-only");
  expect(candidateEvidence.runtime?.roots?.review === true && candidateEvidence.runtime?.roots?.formal === false && candidateEvidence.runtime?.roots?.proxy === false, "historical Stage 5 atomic review-root evidence changed");
  expect(candidateEvidence.formalTimesSquareSlot === "MISSING_FORMAL", "historical Stage 5 evidence must remain an immutable pre-promotion record");
  expect(candidateEvidence.productionVisualPass === "BLOCKED", "historical Stage 5 evidence must not claim Production Visual PASS");
}

const formalEvidence = await readJson(paths.formalEvidence, "formal Times Square promotion evidence");
if (formalEvidence) {
  expect(formalEvidence.schemaVersion === 1, "formal promotion evidence schema version is unsupported");
  expect(formalEvidence.stage === "5_FORMAL_PROMOTION", "formal promotion evidence stage is wrong");
  expect(formalEvidence.candidateSha256 === candidateActualHash, "formal evidence candidate hash is wrong");
  expect(formalEvidence.formalSha256 === formalActualHash && formalEvidence.publicSha256 === publicActualHash, "formal evidence does not bind both installed GLB copies");
  expect(formalEvidence.assetClass === "FORMAL_ACCEPTED" && formalEvidence.formalAssetReady === true, "formal evidence classification is not accepted/ready");
  expect(formalEvidence.runtime?.environmentMode === "FORMAL" && formalEvidence.runtime?.formal3DReady === true, "formal runtime evidence did not reach FORMAL/READY");
  expect(formalEvidence.runtime?.roots?.formal === true && formalEvidence.runtime?.roots?.review === false && formalEvidence.runtime?.roots?.proxy === false, "formal runtime did not preserve atomic formal-root isolation");
  expect(formalEvidence.runtime?.player === "READY" && formalEvidence.runtime?.davis === "READY" && formalEvidence.runtime?.timesSquare === "READY", "formal runtime evidence is missing a ready slot");
  expect(formalEvidence.runtime?.navigation === "PASS" && formalEvidence.runtime?.majorCollision === "PASS" && formalEvidence.runtime?.cameraBounds === "PASS" && formalEvidence.runtime?.davisAnchor === "PASS" && formalEvidence.runtime?.interactionTrigger === "PASS", "formal spatial runtime checks are incomplete");
  expect(formalEvidence.runtime?.spawn?.deterministic === true, "formal spawn is not recorded deterministic");
  expect(formalEvidence.dialogue?.canonicalLine === "PASS" && formalEvidence.dialogue?.checkpointBefore === 5 && formalEvidence.dialogue?.checkpointAfter === 6, "formal Davis dialogue/checkpoint evidence is incomplete");
  expect(formalEvidence.saveLoad?.nonDemoReload === "PASS", "formal non-demo save/load evidence is incomplete");
  expect(formalEvidence.flow?.introToMidtown === "PASS" && formalEvidence.flow?.manualReplay === "PASS", "formal intro-to-Midtown manual replay is incomplete");
  expect(formalEvidence.performance?.samples >= 180 && formalEvidence.performance?.averageFps >= 55 && formalEvidence.performance?.minimumFps >= 45 && formalEvidence.performance?.maximumDrawCalls <= 180, "formal performance evidence does not meet the agreed threshold");
  expect(formalEvidence.browserConsole?.warnings === 0 && formalEvidence.browserConsole?.errors === 0, "formal browser evidence contains warnings or errors");
  expect(formalEvidence.productionBuild === "PASS", "formal production build evidence is incomplete");
  expect(formalEvidence.productionIsolation?.stage5QueryIgnored === true && formalEvidence.productionIsolation?.stage5InspectorPresent === false && formalEvidence.productionIsolation?.candidateAssetHeadersPresent === false, "production Stage 5 isolation evidence is incomplete");
  expect(formalEvidence.lockedCinematics?.butlerIntroSha256 === "f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82", "locked Butler cinematic hash is not preserved in formal evidence");
  expect(formalEvidence.lockedCinematics?.arrivalSha256 === "b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9", "locked arrival cinematic hash is not preserved in formal evidence");
  expect(formalEvidence.productionVisualPass === "NOT_CLAIMED", "formal evidence must not claim overall Production Visual PASS");
  for (const relative of formalEvidence.screenshots ?? []) expect(await hasFile(relative), `formal promotion screenshot is missing: ${relative}`);
}

for (const relative of ["assets/cinematics/butler_intro_final.mp4", "assets/cinematics/new_york_day1_arrival_final.mp4"]) expect(await hasFile(relative), `locked cinematic is missing: ${relative}`);
const lockedHashes = {
  "assets/cinematics/butler_intro_final.mp4": "f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82",
  "assets/cinematics/new_york_day1_arrival_final.mp4": "b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9",
};
for (const [relative, expectedHash] of Object.entries(lockedHashes)) {
  const bytes = await readBytes(resolve(root, relative), relative);
  if (bytes) expect(sha256(bytes) === expectedHash, `locked cinematic hash changed: ${relative}`);
}

if (errors.length) {
  console.error(`STAGE_5_TIMES_SQUARE_FORMAL_PROMOTION_GATE: FAIL\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log([
  "STAGE_5_TIMES_SQUARE_FORMAL_PROMOTION_GATE: PASS",
  `FORMAL_SHA256: ${formalActualHash}`,
  `PUBLIC_SHA256: ${publicActualHash}`,
  "FORMAL_RUNTIME: FORMAL / READY",
  "ATOMIC_ROOTS: formal=ON review=OFF proxy=OFF",
  "NON_DEMO_FLOW: PASS",
  "LOCKED_CINEMATICS: UNCHANGED",
  "AGGREGATE_RELEASE_VISUAL_PASS: NOT_CLAIMED",
].join("\n"));
