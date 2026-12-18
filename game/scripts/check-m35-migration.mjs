import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const readSource = (relativePath) => readFile(resolve(projectRoot, relativePath), "utf8");
const assert = (condition, message) => {
  if (!condition) throw new Error(`M3.5 migration contract failed: ${message}`);
};
const includesAll = (source, labels, relativePath) => {
  labels.forEach((label) => assert(source.includes(label), `${relativePath} is missing ${label}`));
};

const preloaderPath = "client/src/game/ScenePreloader.ts";
const leasePath = "client/src/game/LevelAssetLease.ts";
const sceneLoaderPath = "client/src/game/SceneLoader.ts";
const templatePath = "client/src/game/PlayerAssetTemplate.ts";
const playerPath = "client/src/game/PlayerController.ts";
const worldPath = "client/src/game/GameWorld.ts";

const [preloader, lease, sceneLoader, template, player, world] = await Promise.all([
  readSource(preloaderPath),
  readSource(leasePath),
  readSource(sceneLoaderPath),
  readSource(templatePath),
  readSource(playerPath),
  readSource(worldPath),
]);

includesAll(preloader, [
  'method: "HEAD"',
  'Range: "bytes=0-11"',
  "ranged.status !== 206",
  "AbortController",
  "generation",
  "response.body.cancel",
], preloaderPath);
[
  ".blob()",
  ".arrayBuffer()",
  "ImportMeshAsync",
  "AssetContainer",
  "createImageBitmap",
].forEach((forbidden) => assert(!preloader.includes(forbidden), `${preloaderPath} must not use ${forbidden}`));

includesAll(lease, [
  "class LevelAssetLease",
  "acquireShared",
  "references",
  "entries.clear()",
  "if (this.released) return []",
], leasePath);
includesAll(sceneLoader, [
  "levelAssetLease",
  "levelAssetLease.release()",
  "root.dispose(false, false)",
], sceneLoaderPath);

includesAll(template, [
  "class PlayerAssetTemplateManager",
  "private active",
  "instanceCount",
  "invalidate()",
  "record.root",
  "result.dispose()",
], templatePath);
includesAll(player, ["PlayerAssetTemplateManager", "this.formalLoadResult?.dispose()", "playerTemplateInstance"], playerPath);
includesAll(world, ["playerAssetTemplates", "playerAssetTemplates.dispose()"], worldPath);

console.log("M3.5_MIGRATION_CONTRACT: PASS");
console.log("ScenePreloader: lightweight probe + cancellation/stale guards present");
console.log("LevelAssetLease: explicit ownership + shared reference counting present");
console.log("Player template: single active template + instance release/final disposal present");
