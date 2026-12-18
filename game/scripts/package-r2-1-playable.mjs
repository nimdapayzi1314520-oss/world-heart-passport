import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { cp, mkdtemp, readFile, rm, stat, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const execFileAsync = promisify(execFile);
const projectRoot = resolve(import.meta.dirname, "..");
const publicRoot = resolve(projectRoot, "dist/public");
const outputZip = resolve(projectRoot, "..", "WORLD_HEART_PASSPORT_NYC_DAY1_PLAYABLE.zip");
const candidateRelativePath = "assets/dev-candidates/heartline_lobby_candidate.glb";
const expectedCandidateSha256 = "6cc7780e45ca18a9f1ad323372f96c2240c1abec9a82ae3df823f27379c52c13";

const sha256 = async (path) => {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest("hex");
};
const requiredJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const existsAsFile = async (path) => {
  try { return (await stat(path)).isFile(); } catch { return false; }
};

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
exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$PACKAGE_ROOT"
`;

if (!(await existsAsFile(resolve(publicRoot, "index.html")))) {
  throw new Error("dist/public/index.html is missing; run pnpm build:day1-playable first");
}

const buildInfo = await requiredJson(resolve(publicRoot, "whp-build-info.json"));
if (buildInfo.assetMode !== "review" || buildInfo.day1DevArtifact !== true) {
  throw new Error("Playable packaging requires the review build with VITE_DAY1_DEV_ARTIFACT=1; run pnpm build:day1-playable");
}

const assetConfig = await requiredJson(resolve(publicRoot, "config/formal-assets.json"));
const readyAssets = assetConfig.assets.filter((asset) => asset.deliveryStatus === "READY");
if (readyAssets.length !== 14) throw new Error(`expected 14 READY assets, found ${readyAssets.length}`);

const readyInventory = [];
for (const asset of readyAssets) {
  const path = resolve(publicRoot, asset.logicalPath);
  if (!(await existsAsFile(path))) throw new Error(`READY asset missing from build: ${asset.logicalPath}`);
  const digest = await sha256(path);
  if (digest !== asset.sha256) throw new Error(`READY asset hash mismatch: ${asset.id}`);
  const bytes = (await stat(path)).size;
  if (bytes !== asset.bytes) throw new Error(`READY asset byte mismatch: ${asset.id}`);
  readyInventory.push({ id: asset.id, logicalPath: asset.logicalPath, bytes, sha256: digest });
}

const candidatePath = resolve(publicRoot, candidateRelativePath);
if (!(await existsAsFile(candidatePath))) throw new Error("Lobby DEV_REVIEW_CANDIDATE is missing from build");
const candidateSha256 = await sha256(candidatePath);
if (candidateSha256 !== expectedCandidateSha256) throw new Error("Lobby DEV_REVIEW_CANDIDATE hash mismatch");

const stageRoot = await mkdtemp(join(tmpdir(), "whp-r2-1-package-"));
try {
  await cp(publicRoot, stageRoot, { recursive: true, dereference: true });
  await unlink(join(stageRoot, ".gitkeep")).catch(() => undefined);
  await writeFile(join(stageRoot, "START_WORLD_HEART_PASSPORT.command"), launcher, { mode: 0o755 });
  await writeFile(join(stageRoot, "PACKAGE_MANIFEST.json"), `${JSON.stringify({
    package: "WORLD_HEART_PASSPORT_NYC_DAY1_PLAYABLE",
    buildMode: buildInfo.assetMode,
    day1DevArtifact: true,
    releaseStatus: "DEVELOPMENT_REVIEW_NOT_FORMAL_RELEASE",
    formalStatus: { total: assetConfig.assets.length, ready: readyAssets.length, missing: assetConfig.assets.length - readyAssets.length },
    missingAssets: assetConfig.assets.filter((asset) => asset.deliveryStatus !== "READY").map((asset) => ({ id: asset.id, logicalPath: asset.logicalPath })),
    readyAssets: readyInventory,
    lobbyCandidate: { path: candidateRelativePath, status: "DEV_REVIEW_CANDIDATE", formalAssetReady: false, sha256: candidateSha256 },
    excluded: [".git", "node_modules", "source asset packs", "Blender caches", "render outputs"],
  }, null, 2)}\n`);
  await writeFile(join(stageRoot, "试玩说明.txt"), `世界心动护照 · 纽约 Day 1 开发试玩\n\n解压后，在 Mac 上双击 START_WORLD_HEART_PASSPORT.command。需要 Python 3。\n也可在本文件所在目录运行：python3 -m http.server 4173 --bind 127.0.0.1\n然后打开 http://127.0.0.1:4173/ 。请勿直接双击 index.html。\n\n键盘 WASD / 方向键移动，按 E 互动；也可使用画面中的触控方向键。\n若手机或浏览器阻止自动播放，点“播放”；“跳过”保留原定剧情顺序。\n进度自动保存在当前浏览器；继续试玩请使用同一浏览器和地址。\n\n本包包含 14 项已验收素材，已接入最新开场与存档修复。\n仍缺酒店大堂、客房、NPC 及 6 项正式音频。大堂使用待验收候选，客房等保留开发内容。\n本包是开发试玩，不是 3D 完整版；Day 2–30 尚未开放。\n`);

  let commit = process.env.WHP_SOURCE_COMMIT || "UNKNOWN";
  if (commit !== "UNKNOWN" && !/^[a-f0-9]{40}$/.test(commit)) throw new Error("WHP_SOURCE_COMMIT must be a full Git commit SHA");
  if (commit === "UNKNOWN") {
    try { commit = (await execFileAsync("git", ["rev-parse", "HEAD"], { cwd: projectRoot })).stdout.trim(); } catch { /* package remains usable outside a Git checkout */ }
  }
  await writeFile(join(stageRoot, "BUILD_COMMIT.txt"), `${commit}\n`);

  await unlink(outputZip).catch(() => undefined);
  await execFileAsync("/usr/bin/zip", ["-q", "-r", outputZip, "."], { cwd: stageRoot, maxBuffer: 1024 * 1024 });
} finally {
  await rm(stageRoot, { recursive: true, force: true });
}

const zipBytes = (await stat(outputZip)).size;
console.log(`PLAYABLE_PACKAGE: ${outputZip}`);
console.log(`PACKAGE_BYTES: ${zipBytes}`);
console.log(`READY_ASSETS_PACKAGED: ${readyInventory.length}`);
console.log(`LOBBY_CANDIDATE_SHA256: ${candidateSha256}`);
