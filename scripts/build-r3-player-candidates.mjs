import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const blender = process.env.BLENDER_EXECUTABLE;
if (!blender || !existsSync(blender)) {
  throw new Error("Set BLENDER_EXECUTABLE to Blender 5.2 before building R3 player candidates");
}

const external = join(project, "assets/3d/source/external");
const makeHumanArchive = join(external, "makehuman_system_assets_cc0.zip");
const makeHumanAssets = join(external, "makehuman_system_assets_cc0");
const ualArchive = join(external, "Universal Animation Library[Standard].zip");
const ualRoot = join(external, "Universal Animation Library[Standard]");
const ual = join(ualRoot, "Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb");

const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const readGlbJson = (path) => {
  const bytes = readFileSync(path);
  if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "glTF" || bytes.toString("ascii", 16, 20) !== "JSON") {
    throw new Error(`Candidate is not a valid binary GLB: ${path}`);
  }
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.toString("utf8", 20, 20 + length).replace(/\u0000+$/g, "").trim());
};
const assertCandidateExtras = (path) => {
  const gltf = readGlbJson(path);
  const root = gltf.nodes?.find((node) => node.name === "M3_5_PLAYER_ROOT");
  if (root?.extras?.assetStatus !== "DEV_REVIEW_CANDIDATE" || root?.extras?.formalAssetReady !== false) {
    throw new Error(`Candidate GLB lost its non-formal root metadata: ${path}`);
  }
  if (!Number.isFinite(root.extras.triangleCount) || root.extras.triangleCount > 50000) {
    throw new Error(`Candidate GLB exceeds the 50k LOD0 triangle ceiling: ${path}`);
  }
};
const assertSha = (path, expected, label) => {
  if (!existsSync(path)) throw new Error(`${label} is missing: ${path}`);
  const actual = sha256(path);
  if (actual !== expected) throw new Error(`${label} SHA-256 mismatch: ${actual}`);
};
const run = (command, args, label) => {
  const result = spawnSync(command, args, { cwd: project, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  const combinedOutput = `${result.stdout || ""}\n${result.stderr || ""}`;
  if (result.error || result.signal || result.status !== 0 || /Traceback \(most recent call last\):/.test(combinedOutput)) {
    throw new Error(`${label} failed (${result.error?.message || result.signal || `exit ${result.status}`})`);
  }
};

assertSha(makeHumanArchive, "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107", "MakeHuman CC0 system archive");
assertSha(ualArchive, "cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724", "Quaternius Standard archive");
if (!existsSync(join(makeHumanAssets, "skins/young_asian_male/young_lightskinned_male_diffuse3.png"))) {
  mkdirSync(makeHumanAssets, { recursive: true });
  run("unzip", ["-q", "-o", makeHumanArchive, "-d", makeHumanAssets], "MakeHuman source extraction");
}
if (!existsSync(ual)) {
  mkdirSync(ualRoot, { recursive: true });
  run("unzip", ["-q", "-o", ualArchive, "-d", ualRoot], "Quaternius source extraction");
}
assertSha(ual, "69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997", "Quaternius no-root-motion GLB");

const variants = [
  ...["short_clean", "side_part"].flatMap((hair) => ["travel_denim", "smart_casual", "street_layer"].map((outfit) => ({ gender: "male", hair, outfit }))),
  ...["soft_bob", "tied_back"].flatMap((hair) => ["travel_denim", "smart_casual", "street_layer"].map((outfit) => ({ gender: "female", hair, outfit }))),
];
const sourceRoot = join(project, "assets/3d/source/characters/player/r3-candidates");
const publicRoot = join(project, "client/public/assets/3d/dev/players");
mkdirSync(sourceRoot, { recursive: true });
mkdirSync(publicRoot, { recursive: true });

const manifestAssets = [];
for (const variant of variants) {
  const stem = `${variant.gender}-${variant.hair}-${variant.outfit}`;
  const blend = join(sourceRoot, `${stem}.blend`);
  const output = join(publicRoot, variant.gender, variant.hair, `${variant.outfit}.glb`);
  mkdirSync(dirname(output), { recursive: true });
  run(blender, [
    "--background",
    "--python", "tools/blender/player/build_formal_player.py",
    "--", "--project", project,
    "--candidate-gender", variant.gender,
    "--candidate-hair", variant.hair,
    "--candidate-outfit", variant.outfit,
    "--output", blend,
  ], `R3 source build ${stem}`);
  run(blender, [
    "--background", blend,
    "--python", "tools/blender/player/export_r3_player_candidate.py",
    "--", "--output", output,
  ], `R3 GLB export ${stem}`);
  assertCandidateExtras(output);
  run(blender, [
    "--background", "--factory-startup",
    "--python", "tools/blender/player/validate_player_glb.py",
    "--", "--input", output,
  ], `R3 clean re-import ${stem}`);
  manifestAssets.push({
    id: stem,
    gender: variant.gender,
    hairId: variant.hair,
    outfitId: variant.outfit,
    relative: `assets/3d/dev/players/${variant.gender}/${variant.hair}/${variant.outfit}.glb`,
    bytes: statSync(output).size,
    sha256: sha256(output),
    assetStatus: "DEV_REVIEW_CANDIDATE",
    formalAssetReady: false,
    faceVariants: ["face_a", "face_b"],
    requiredAnimations: ["Idle", "Walk", "Run", "Interact", "Dialogue"],
  });
}

const manifestPath = join(publicRoot, "r3-player-candidate-manifest.json");
writeFileSync(manifestPath, `${JSON.stringify({
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sourcePolicy: "CC0 development candidates; never formal promotion",
  sourceArchives: {
    makeHumanSystemAssetsSha256: sha256(makeHumanArchive),
    quaterniusStandardSha256: sha256(ualArchive),
    quaterniusNoRootMotionGlbSha256: sha256(ual),
  },
  assets: manifestAssets,
}, null, 2)}\n`);
console.log(JSON.stringify({
  status: "R3_PLAYER_CANDIDATES_READY",
  manifest: relative(project, manifestPath),
  count: manifestAssets.length,
  bytes: manifestAssets.reduce((total, asset) => total + asset.bytes, 0),
  formalInventoryChanged: false,
}, null, 2));
