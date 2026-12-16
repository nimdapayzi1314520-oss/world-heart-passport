import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { validateCandidateManifest, validateFormalInventory, validatePackageGitState } from "./lib/r3-package-integrity.mjs";

const execFileAsync = promisify(execFile);
const projectRoot = resolve(import.meta.dirname, "..");
const publicRoot = resolve(projectRoot, "dist/public");
const expectedBranch = "codex/nyc-day1-product-alignment-r2";
const outputDir = resolve(process.env.WHP_PACKAGE_OUTPUT_DIR || resolve(projectRoot, ".."));
const outputZip = resolve(outputDir, "WORLD_HEART_PASSPORT_NYC_DAY1_R3_PLAYABLE.zip");
const candidateManifestRelative = "assets/3d/dev/players/r3-player-candidate-manifest.json";
const lobbyRelative = "assets/dev-candidates/heartline_lobby_candidate.glb";
const expectedLobbySha256 = "6cc7780e45ca18a9f1ad323372f96c2240c1abec9a82ae3df823f27379c52c13";
const lockedCinematicIds = ["BUTLER_INTRO_FINAL", "NEW_YORK_DAY1_ARRIVAL_FINAL"];

const sha256 = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");
const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const existsAsFile = async (path) => {
  try { return (await stat(path)).isFile(); } catch { return false; }
};
const git = async (args) => (await execFileAsync("git", args, { cwd: projectRoot })).stdout.trim();

if (!(await existsAsFile(resolve(publicRoot, "index.html")))) {
  throw new Error("dist/public/index.html is missing; run pnpm build:review with the R3 candidates installed first");
}

const branch = await git(["branch", "--show-current"]);
await execFileAsync("git", ["fetch", "--quiet", "origin", expectedBranch], { cwd: projectRoot });
const head = await git(["rev-parse", "HEAD"]);
const remoteHead = await git(["rev-parse", `origin/${expectedBranch}`]);
const dirty = await git(["status", "--porcelain", "--untracked-files=all"]);
validatePackageGitState({ branch, expectedBranch, head, remoteHead, dirty });

const formalManifest = await json(resolve(publicRoot, "config/formal-assets.json"));
const formal = validateFormalInventory(formalManifest);
const readyInventory = [];
for (const asset of formal.ready) {
  const path = resolve(publicRoot, asset.logicalPath);
  if (!(await existsAsFile(path))) throw new Error(`READY asset missing from build: ${asset.logicalPath}`);
  const digest = await sha256(path);
  if (digest !== asset.sha256) throw new Error(`READY asset hash mismatch: ${asset.id}`);
  const bytes = (await stat(path)).size;
  if (bytes !== asset.bytes) throw new Error(`READY asset byte mismatch: ${asset.id}`);
  readyInventory.push({ id: asset.id, logicalPath: asset.logicalPath, bytes, sha256: digest });
}
for (const id of lockedCinematicIds) {
  if (!readyInventory.some((asset) => asset.id === id)) throw new Error(`locked cinematic is not packaged: ${id}`);
}

const candidateManifest = await json(resolve(publicRoot, candidateManifestRelative));
const candidates = validateCandidateManifest(candidateManifest);
const candidateInventory = [];
for (const asset of candidates) {
  const path = resolve(publicRoot, asset.relative);
  if (!(await existsAsFile(path))) throw new Error(`R3 candidate missing from build: ${asset.relative}`);
  const bytes = (await stat(path)).size;
  const digest = await sha256(path);
  if (bytes !== asset.bytes || digest !== asset.sha256) throw new Error(`R3 candidate integrity mismatch: ${asset.id}`);
  candidateInventory.push({ ...asset, bytes, sha256: digest });
}

const lobbyPath = resolve(publicRoot, lobbyRelative);
if (!(await existsAsFile(lobbyPath))) throw new Error("Lobby DEV_REVIEW_CANDIDATE is missing from build");
const lobbySha256 = await sha256(lobbyPath);
if (lobbySha256 !== expectedLobbySha256) throw new Error("Lobby DEV_REVIEW_CANDIDATE hash mismatch");

const launcher = `#!/bin/zsh
set -euo pipefail
PACKAGE_ROOT="$(cd -- "$(dirname -- "$0")" && pwd)"
PORT="\${WHP_PORT:-4173}"
cd "$PACKAGE_ROOT"
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to launch the local World Heart Passport build." >&2
  exit 1
fi
(sleep 1; open "http://127.0.0.1:\${PORT}/") >/dev/null 2>&1 &
exec python3 -m http.server "$PORT" --directory "$PACKAGE_ROOT"
`;

await mkdir(outputDir, { recursive: true });
const stageRoot = await mkdtemp(join(tmpdir(), "whp-r3-package-"));
try {
  await cp(publicRoot, stageRoot, { recursive: true, dereference: true });
  await unlink(join(stageRoot, ".gitkeep")).catch(() => undefined);
  await writeFile(join(stageRoot, "START_WORLD_HEART_PASSPORT.command"), launcher, { mode: 0o755 });
  const packageManifest = {
    package: "WORLD_HEART_PASSPORT_NYC_DAY1_R3_PLAYABLE",
    buildMode: "R3_DEV_REVIEW",
    buildCommit: head,
    branch,
    formalStatus: { total: formal.total, ready: formal.ready.length, missing: formal.missing.length },
    readyAssets: readyInventory,
    lockedCinematics: lockedCinematicIds,
    playerCandidates: { status: "DEV_REVIEW_CANDIDATE", formalAssetReady: false, manifest: candidateManifestRelative, assets: candidateInventory },
    lobbyCandidate: { path: lobbyRelative, status: "DEV_REVIEW_CANDIDATE", formalAssetReady: false, sha256: lobbySha256 },
    excluded: [".git", "node_modules", "source asset packs", "Blender authoring files", "render caches"],
  };
  await writeFile(join(stageRoot, "PACKAGE_MANIFEST.json"), `${JSON.stringify(packageManifest, null, 2)}\n`);
  await writeFile(join(stageRoot, "BUILD_COMMIT.txt"), `${head}\n`);
  await unlink(outputZip).catch(() => undefined);
  await execFileAsync("/usr/bin/zip", ["-X", "-q", "-r", outputZip, "."], { cwd: stageRoot, maxBuffer: 1024 * 1024 });
} finally {
  await rm(stageRoot, { recursive: true, force: true });
}

await execFileAsync("/usr/bin/unzip", ["-tqq", outputZip]);
const packagedCommit = (await execFileAsync("/usr/bin/unzip", ["-p", outputZip, "BUILD_COMMIT.txt"])).stdout.trim();
const packagedManifest = JSON.parse((await execFileAsync("/usr/bin/unzip", ["-p", outputZip, "PACKAGE_MANIFEST.json"])).stdout);
if (packagedCommit !== head || packagedManifest.buildCommit !== head) throw new Error("delivered ZIP BUILD_COMMIT does not equal final Git HEAD");
if (packagedManifest.readyAssets.length !== 14 || packagedManifest.playerCandidates.assets.length !== 12) throw new Error("delivered ZIP inventory verification failed");
const entries = (await execFileAsync("/usr/bin/unzip", ["-Z1", outputZip], { maxBuffer: 16 * 1024 * 1024 })).stdout.split(/\r?\n/);
for (const asset of [...readyInventory.map((item) => item.logicalPath), ...candidateInventory.map((item) => item.relative), lobbyRelative]) {
  if (!entries.includes(asset)) throw new Error(`delivered ZIP is missing ${asset}`);
}

const result = {
  package: outputZip,
  buildCommit: head,
  bytes: (await stat(outputZip)).size,
  sha256: await sha256(outputZip),
  formalStatus: { total: 23, ready: 14, missing: 9 },
  playerCandidates: 12,
  lobbyCandidateSha256: lobbySha256,
  reopenedAndVerified: true,
};
console.log(`R3_PLAYABLE_PACKAGE=${JSON.stringify(result, null, 2)}`);
