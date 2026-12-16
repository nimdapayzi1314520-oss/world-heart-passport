import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { resolveBlenderExecutable } from "./lib/resolve-blender-executable.mjs";

const root = process.cwd();
const production = process.argv.includes("--production");
const relativeGlb = "assets/3d/characters/davis_rig.glb";
const relativeSourceBlend = "assets/3d/source/characters/davis/davis_source.blend";
const glbPath = resolve(root, relativeGlb);
const sourceBlendPath = resolve(root, relativeSourceBlend);
const provenanceDir = resolve(root, "assets/3d/characters/DAVIS_ASSET_PROVENANCE");
const requiredProvenance = ["SOURCE_URL.txt", "LICENSE.txt", "PURCHASE_OR_DOWNLOAD_RECORD.txt", "ORIGINAL_FILE_SHA256.txt", "MODIFICATION_LOG.md", "FINAL_GLTF_SHA256.txt"];
const requiredAnimations = ["Idle", "Dialogue"];
const requiredNodes = ["M3_5_DAVIS_ROOT", "DAVIS_GAME_ENGINE_RIG", "DAVIS_PHOTOGRAPHER_OUTFIT", "DAVIS_CAMERA_BODY", "DAVIS_CAMERA_LENS_GLASS", "DAVIS_CAMERA_NECK_STRAP"];
const pending = /PENDING|MISSING_FORMAL|NOT[_ -]?SUPPLIED|UNASSIGNED/i;

const fail = (message) => {
  if (production) throw new Error(message);
  console.warn(`${message}\nStage 3 remains blocked; development keeps DEV_PROXY_DAVIS.`);
};

let info;
try { info = await stat(glbPath); } catch { /* handled below */ }
if (!info?.isFile() || !info.size) {
  fail(`Stage 3 formal Davis is missing: ${relativeGlb}`);
  process.exit(0);
}

const errors = [];
const bytes = await readFile(glbPath);
if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "glTF") errors.push("file is not a binary GLB");
let gltf;
if (!errors.length) {
  try {
    const jsonLength = bytes.readUInt32LE(12);
    if (bytes.toString("ascii", 16, 20) !== "JSON") throw new Error("first GLB chunk is not JSON");
    gltf = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength).replace(/\u0000+$/g, "").trim());
  } catch (error) { errors.push(`GLB JSON parse failed: ${error instanceof Error ? error.message : String(error)}`); }
}

if (gltf) {
  if (!(gltf.meshes?.length >= 15)) errors.push("expected Davis character and camera mesh set is incomplete");
  if (!(gltf.skins?.length > 0)) errors.push("humanoid skin/skeleton is missing");
  if (!(gltf.materials?.length >= 13)) errors.push("Davis material set is incomplete");
  if (!(gltf.textures?.length > 0 && gltf.images?.length > 0)) errors.push("textures/images are missing");
  const animationNames = (gltf.animations ?? []).map((animation) => animation.name).sort();
  if (JSON.stringify(animationNames) !== JSON.stringify([...requiredAnimations].sort())) errors.push(`animation set must be exactly Idle, Dialogue; found: ${animationNames.join(", ")}`);
  const nodeNames = new Set((gltf.nodes ?? []).map((node) => node.name));
  requiredNodes.filter((name) => !nodeNames.has(name)).forEach((name) => errors.push(`required node is missing: ${name}`));
  if (/DEV_PROXY|TOOLCHAIN_TEMPORARY|PLACEHOLDER|PRIMITIVE_HUMANOID/i.test(JSON.stringify(gltf))) errors.push("known proxy/placeholder marker detected");
  const rootNode = gltf.nodes?.find((node) => node.name === "M3_5_DAVIS_ROOT");
  if (rootNode) {
    const [x, y, z, w] = rootNode.rotation ?? [0, 0, 0, 1];
    const magnitude = Math.hypot(x, y, z, w) || 1;
    const qx = x / magnitude, qy = y / magnitude, qz = z / magnitude;
    const upDot = 1 - 2 * (qx * qx + qz * qz);
    const forwardDot = -(1 - 2 * (qx * qx + qy * qy));
    if (upDot < .98) errors.push(`semantic root up axis violates glTF +Y: dot=${upDot}`);
    if (forwardDot < .98) errors.push(`semantic root forward axis violates glTF -Z: dot=${forwardDot}`);
  }
}

for (const name of requiredProvenance) {
  try {
    const content = (await readFile(resolve(provenanceDir, name), "utf8")).trim();
    if (!content || pending.test(content)) errors.push(`provenance is incomplete: ${name}`);
  } catch { errors.push(`provenance file is missing: ${name}`); }
}

const finalHash = createHash("sha256").update(bytes).digest("hex");
try {
  const recorded = (await readFile(resolve(provenanceDir, "FINAL_GLTF_SHA256.txt"), "utf8")).trim().split(/\s+/)[0];
  if (recorded !== finalHash) errors.push("FINAL_GLTF_SHA256 does not match davis_rig.glb");
} catch { /* already reported */ }
try {
  const original = (await readFile(resolve(provenanceDir, "ORIGINAL_FILE_SHA256.txt"), "utf8")).trim().split(/\s+/)[0];
  const sourceBytes = await readFile(sourceBlendPath);
  const sourceHash = createHash("sha256").update(sourceBytes).digest("hex");
  if (!/^[a-f0-9]{64}$/i.test(original) || original !== sourceHash) errors.push(`ORIGINAL_FILE_SHA256 does not match ${relativeSourceBlend}`);
} catch { errors.push(`editable source is missing: ${relativeSourceBlend}`); }

if (errors.length) {
  fail(`Stage 3 formal Davis gate failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(0);
}

if (production) {
  const blender = resolveBlenderExecutable();
  const validator = resolve(root, "tools/blender/player/validate_player_glb.py");
  const ptyRunner = resolve(root, "tools/blender/run_headless_with_pty.py");
  const executable = process.platform === "darwin" ? "python3" : blender;
  const args = process.platform === "darwin"
    ? [ptyRunner, blender, "--", "--background", "--factory-startup", "--python", validator, "--", "--role", "davis", "--input", glbPath]
    : ["--background", "--factory-startup", "--python", validator, "--", "--role", "davis", "--input", glbPath];
  const result = spawnSync(executable, args, { cwd: root, encoding: "utf8" });
  if (result.error || result.status !== 0) throw new Error(`Blender clean re-import rejected davis_rig.glb:\n${result.stdout}\n${result.stderr || result.error?.message || ""}`);
  console.log(result.stdout.trim());
}

console.log(`STAGE_3_DAVIS_GATE: PASS\nGLB_SHA256: ${finalHash}`);
