import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { resolveBlenderExecutable } from "./lib/resolve-blender-executable.mjs";

const projectRoot = process.cwd();
const production = process.argv.includes("--production");
const readJson = async (relative) => JSON.parse(await readFile(resolve(projectRoot, relative), "utf8"));
const optionalJson = async (relative) => { try { return await readJson(relative); } catch { return null; } };
const fileInfo = async (relative) => { try { const info = await stat(resolve(projectRoot, relative)); return info.isFile() && info.size > 0 ? info : null; } catch { return null; } };
const sha256 = async (relative) => createHash("sha256").update(await readFile(resolve(projectRoot, relative))).digest("hex");

const m35 = await readJson("assets/3d/FORMAL_ASSET_MANIFEST.json");
const release = await readJson("assets/DAY1_RELEASE_ASSET_CONTRACT.json");
const provenance = await optionalJson("assets/3d/ASSET_PROVENANCE.json");
const audioProvenance = await optionalJson("assets/audio/DAY1_AUDIO_PROVENANCE.json");
const issues = [];
const records = [];

const acceptedProvenance = async (asset, requireRuntimeEvidence) => {
  const info = await fileInfo(asset.path);
  if (!info) {
    issues.push(`${asset.id}: missing ${asset.path}`);
    records.push({ id: asset.id, kind: asset.type ?? "asset", state: "MISSING_FORMAL", path: asset.path });
    return;
  }
  const digest = await sha256(asset.path);
  const entry = provenance?.assets?.find((candidate) => candidate.id === asset.id && candidate.targetPath === asset.path);
  if (!entry || entry.formalAssetState !== "FORMAL_ACCEPTED" || entry.finalSha256 !== digest) issues.push(`${asset.id}: FORMAL_ACCEPTED provenance/hash is missing or mismatched`);
  let evidenceReady = !requireRuntimeEvidence;
  if (requireRuntimeEvidence) {
    const evidence = await optionalJson(asset.runtimeEvidencePath);
    evidenceReady = Boolean(evidence && evidence.assetId === asset.id && evidence.sha256 === digest && evidence.formalAssetReady === true && /^PASS(?:_|$)/.test(evidence.result ?? ""));
    if (!evidenceReady) issues.push(`${asset.id}: runtime acceptance evidence is missing or does not match ${digest}`);
  }
  const ready = Boolean(entry && entry.formalAssetState === "FORMAL_ACCEPTED" && entry.finalSha256 === digest && evidenceReady);
  records.push({ id: asset.id, kind: asset.type ?? "asset", state: ready ? "FORMAL_ACCEPTED" : "UNACCEPTED_FORMAL_FILE", path: asset.path, sha256: digest });
};

for (const asset of Object.values(m35.required)) await acceptedProvenance(asset, false);
for (const asset of Object.values(release.requiredScenes)) await acceptedProvenance(asset, true);
for (const asset of Object.values(release.requiredCharacters)) await acceptedProvenance(asset, true);

for (const asset of Object.values(release.requiredAudio)) {
  const info = await fileInfo(asset.path);
  if (!info) {
    issues.push(`${asset.id}: missing ${asset.path}`);
    records.push({ id: asset.id, kind: "audio", state: "MISSING_FORMAL", path: asset.path });
    continue;
  }
  const digest = await sha256(asset.path);
  const entry = audioProvenance?.assets?.find((candidate) => candidate.id === asset.id && candidate.path === asset.path);
  const ready = Boolean(entry && entry.formalAssetState === "FORMAL_ACCEPTED" && entry.finalSha256 === digest && entry.license && entry.evidencePath);
  if (!ready) issues.push(`${asset.id}: accepted audio provenance, license or evidence is missing/mismatched`);
  records.push({ id: asset.id, kind: "audio", state: ready ? "FORMAL_ACCEPTED" : "UNACCEPTED_FORMAL_FILE", path: asset.path, sha256: digest });
}

const requiredStageReports = [4, 6, 7, 8, 9, 10, 11, 15, 16].map((stage) => `docs/checkpoints/STAGE_${stage}_REPORT.md`);
for (const reportPath of requiredStageReports) {
  try {
    const report = await readFile(resolve(projectRoot, reportPath), "utf8");
    if (!/^Status:\s*`?PASS(?:\s|`|—|-|$)/mi.test(report)) issues.push(`${reportPath}: stage status is not PASS`);
  } catch { issues.push(`${reportPath}: required release report is missing`); }
}

const audioAcceptance = await optionalJson("DAY1_RELEASE_EVIDENCE/STAGE_15_AUDIO/FORMAL_AUDIO_ACCEPTANCE.json");
if (!audioAcceptance || audioAcceptance.result !== "PASS" || audioAcceptance.formalAudioReady !== true) issues.push("Stage 15 formal audio runtime/mix acceptance evidence is missing");

if (!issues.length) {
  const blender = resolveBlenderExecutable();
  const validator = resolve(projectRoot, "tools/blender/validate_formal_assets.py");
  const ptyRunner = resolve(projectRoot, "tools/blender/run_headless_with_pty.py");
  const executable = process.platform === "darwin" ? "python3" : blender;
  const validationArgs = process.platform === "darwin"
    ? [ptyRunner, blender, "--", "--background", "--factory-startup", "--python", validator, "--", "--manifest", resolve(projectRoot, "assets/DAY1_RELEASE_ASSET_CONTRACT.json")]
    : ["--background", "--factory-startup", "--python", validator, "--", "--manifest", resolve(projectRoot, "assets/DAY1_RELEASE_ASSET_CONTRACT.json")];
  const validation = spawnSync(executable, validationArgs, { cwd: projectRoot, encoding: "utf8" });
  if (validation.error || validation.status !== 0) issues.push(`Day 1 formal Blender validation failed:\n${validation.stdout}\n${validation.stderr || validation.error?.message || ""}`);
  else console.log(validation.stdout.trim());
}

console.log(`DAY1_RELEASE_GATE: ${issues.length ? "BLOCKED" : "PASS"}`);
for (const record of records) console.log(`${record.id}: ${record.state}${record.sha256 ? ` (${record.sha256})` : ""}`);
if (issues.length) {
  console.log("BLOCKERS:");
  for (const issue of issues) console.log(`- ${issue}`);
  console.log("No DEV_PROXY, panorama or merely-present file is counted as a formal release asset.");
  if (production) process.exitCode = 1;
} else {
  console.log("DAY1_GOLD_ASSET_AND_STAGE_GATE: PASS");
}
