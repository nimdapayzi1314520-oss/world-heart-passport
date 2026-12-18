import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { resolveBlenderExecutable } from "./lib/resolve-blender-executable.mjs";

const root = process.cwd();
const production = process.argv.includes("--production");
const sourcePath = resolve(root, "assets/3d/source/scenes/times_square_day1/times_square_day1_source.blend");
const candidatePath = resolve(root, "assets/3d/source/scenes/times_square_day1/times_square_day1_candidate.glb");
const finalPath = resolve(root, "assets/3d/scenes/times_square_day1.glb");
const provenanceDir = resolve(root, "assets/3d/source/scenes/times_square_day1/TIMES_SQUARE_CANDIDATE_PROVENANCE");
const evidenceDir = resolve(root, "M3.5_EVIDENCE/STAGE_4_TIMES_SQUARE_CANDIDATE");
const requiredSemantics = ["M3_5_TIMES_SQUARE_ROOT", "walkable_ground", "collision_static", "player_spawn", "davis_anchor", "camera_bounds", "interaction_davis", "navmesh"];
const requiredProvenance = ["SOURCE_URL.txt", "LICENSE.txt", "PURCHASE_OR_DOWNLOAD_RECORD.txt", "ORIGINAL_FILE_SHA256.txt", "CANDIDATE_GLTF_SHA256.txt", "MODIFICATION_LOG.md", "GENERATED_TEXTURE_MANIFEST.json"];
const errors = [];
let promotionInstalled = false;

const fileBytes = async (path, label) => {
  try {
    const info = await stat(path);
    if (!info.isFile() || !info.size) throw new Error("missing or empty");
    return readFile(path);
  } catch {
    errors.push(`${label} is missing or empty`);
    return null;
  }
};

const source = await fileBytes(sourcePath, "editable Times Square source");
const candidate = await fileBytes(candidatePath, "Times Square review candidate");
let gltf;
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
if (gltf) {
  const nodeNames = new Set((gltf.nodes ?? []).map((node) => node.name));
  requiredSemantics.filter((name) => !nodeNames.has(name)).forEach((name) => errors.push(`missing semantic node: ${name}`));
  if ((gltf.meshes?.length ?? 0) < 35) errors.push("candidate mesh set is structurally too sparse");
  if ((gltf.materials?.length ?? 0) < 20) errors.push("candidate material family is incomplete");
  if ((gltf.images?.length ?? 0) < 20 || (gltf.textures?.length ?? 0) < 20) errors.push("candidate texture family is incomplete");
  if (/DEV_PROXY|PLACEHOLDER|TOOLCHAIN_TEMPORARY/i.test(JSON.stringify(gltf))) errors.push("proxy or temporary marker detected");
  const semanticRoot = (gltf.nodes ?? []).find((node) => node.name === "M3_5_TIMES_SQUARE_ROOT");
  if (semanticRoot?.extras?.assetStatus !== "FORMAL_CANDIDATE") errors.push("review asset must remain FORMAL_CANDIDATE");
}

try {
  const formal = await readFile(finalPath);
  if (!candidate || !formal.equals(candidate)) errors.push("formal Times Square differs from the accepted Stage 4A candidate");
  else promotionInstalled = true;
} catch { /* Valid Stage 4A candidate-only state before later promotion. */ }

for (const name of requiredProvenance) {
  try {
    const content = (await readFile(resolve(provenanceDir, name), "utf8")).trim();
    if (!content) errors.push(`empty provenance file: ${name}`);
  } catch { errors.push(`missing provenance file: ${name}`); }
}
for (let index = 1; index <= 8; index += 1) {
  const prefix = String(index).padStart(2, "0");
  try {
    const entries = await import("node:fs/promises").then(({ readdir }) => readdir(evidenceDir));
    if (!entries.some((name) => name.startsWith(`${prefix}_`) && name.endsWith(".png"))) errors.push(`missing evidence view ${prefix}`);
  } catch {
    errors.push("Stage 4A evidence directory is missing");
    break;
  }
}

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
if (source) {
  const recorded = (await readFile(resolve(provenanceDir, "ORIGINAL_FILE_SHA256.txt"), "utf8").catch(() => "")).trim().split(/\s+/)[0];
  if (recorded !== sha256(source)) errors.push("ORIGINAL_FILE_SHA256 does not match editable source");
}
if (candidate) {
  const recorded = (await readFile(resolve(provenanceDir, "CANDIDATE_GLTF_SHA256.txt"), "utf8").catch(() => "")).trim().split(/\s+/)[0];
  if (recorded !== sha256(candidate)) errors.push("CANDIDATE_GLTF_SHA256 does not match review GLB");
}

if (production && !errors.length) {
  const blender = resolveBlenderExecutable();
  const runner = resolve(root, "tools/blender/run_headless_with_pty.py");
  const validator = resolve(root, "tools/blender/world/validate_times_square_candidate.py");
  const result = spawnSync("python3", [runner, blender, "--", "--background", "--factory-startup", "--python", validator, "--", "--input", candidatePath], { cwd: root, encoding: "utf8" });
  if (result.error || result.status !== 0) errors.push(`Blender clean re-import failed:\n${result.stdout}\n${result.stderr || result.error?.message || ""}`);
  else console.log(result.stdout.trim());
}

if (errors.length) {
  console.error(`STAGE_4A_WORLD_KIT_CANDIDATE_GATE: FAIL\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}
console.log(`STAGE_4A_WORLD_KIT_CANDIDATE_GATE: PASS\nCANDIDATE_SHA256: ${sha256(candidate)}\nFORMAL_TIMES_SQUARE_SLOT: ${promotionInstalled ? "PROMOTED_IDENTICAL_HASH" : "MISSING_FORMAL"}\nPRODUCTION_VISUAL_PASS: ${promotionInstalled ? "REQUIRES_LATER_STAGE_GATES" : "BLOCKED"}`);
