import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { extname, join, relative, resolve } from "node:path";

const projectRoot = process.cwd();
const manifestPath = resolve(projectRoot, "docs/CLOUD_BROWSER_CHECKPOINT_MANIFEST.json");
const manifestRelativePath = "docs/CLOUD_BROWSER_CHECKPOINT_MANIFEST.json";

const ignoredRoots = [".git", ".manus-logs", ".pnpm-store", "node_modules", "dist"];
const importantAssetRoots = [
  "assets/3d/characters",
  "assets/3d/scenes",
  "assets/3d/source/characters",
  "assets/3d/source/scenes",
  "client/public/assets/3d",
];
const importantAssetExtensions = new Set([".blend", ".glb", ".gltf", ".png", ".jpg", ".jpeg", ".webp", ".ktx2", ".basis"]);
const sourceRoots = ["client/src", "client/tests", "server", "shared", "scripts", "tools/blender", "docs"];
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".css", ".html", ".py", ".sh", ".command", ".yaml", ".yml", ".toml"]);
const rootSourceFiles = new Set([
  ".prettierignore",
  ".prettierrc",
  ".project-config.json",
  "components.json",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "template.json",
  "tsconfig.json",
  "tsconfig.node.json",
  "vite.config.ts",
]);

const normalized = (path) => path.split("\\").join("/");
const isAtOrBelow = (path, root) => path === root || path.startsWith(`${root}/`);
const ignored = (path) => ignoredRoots.some((root) => isAtOrBelow(path, root));
const isImportantAsset = (path) => importantAssetRoots.some((root) => isAtOrBelow(path, root)) && importantAssetExtensions.has(extname(path).toLowerCase());
const isSourceStateFile = (path) => {
  if (path === manifestRelativePath || isAtOrBelow(path, "assets/3d/source/external")) return false;
  if (rootSourceFiles.has(path)) return true;
  if (!sourceExtensions.has(extname(path).toLowerCase())) return false;
  return sourceRoots.some((root) => isAtOrBelow(path, root)) || !path.includes("/");
};

const sha256 = (path) => new Promise((resolveHash, reject) => {
  const digest = createHash("sha256");
  const stream = createReadStream(path);
  stream.on("data", (chunk) => digest.update(chunk));
  stream.on("error", reject);
  stream.on("end", () => resolveHash(digest.digest("hex")));
});

const inventory = [];
const walk = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    const projectRelative = normalized(relative(projectRoot, absolute));
    if (ignored(projectRelative)) continue;
    if (entry.isDirectory()) {
      await walk(absolute);
      continue;
    }
    if (!entry.isFile()) continue;
    const info = await stat(absolute);
    inventory.push({ path: projectRelative, bytes: info.size });
  }
};

await walk(projectRoot);

const importantAssets = [];
const sourceFiles = [];
for (const file of inventory) {
  if (!isImportantAsset(file.path) && !isSourceStateFile(file.path)) continue;
  const digest = await sha256(resolve(projectRoot, file.path));
  const record = { ...file, sha256: digest };
  if (isImportantAsset(file.path)) importantAssets.push(record);
  if (isSourceStateFile(file.path)) sourceFiles.push(record);
}

const aggregateDigest = (files) => {
  const digest = createHash("sha256");
  for (const file of files) digest.update(`${file.sha256}  ${file.path}\n`);
  return digest.digest("hex");
};

const summarize = (keyFor) => Object.fromEntries(
  [...inventory.reduce((groups, file) => {
    const key = keyFor(file);
    const current = groups.get(key) ?? { files: 0, bytes: 0 };
    current.files += 1;
    current.bytes += file.bytes;
    groups.set(key, current);
    return groups;
  }, new Map())].sort(([a], [b]) => a.localeCompare(b)),
);

const provenance = JSON.parse(await readFile(resolve(projectRoot, "assets/3d/ASSET_PROVENANCE.json"), "utf8"));
const acceptedFormalAssets = (provenance.assets ?? [])
  .filter((asset) => asset.formalAssetState === "FORMAL_ACCEPTED")
  .map((asset) => ({
    id: asset.id,
    state: asset.formalAssetState,
    sourcePath: asset.sourcePath,
    targetPath: asset.targetPath,
    sourceSha256: asset.sourceSha256,
    finalSha256: asset.finalSha256,
  }));

const manifest = {
  schemaVersion: 2,
  createdAt: new Date().toISOString(),
  projectRoot: "<PROJECT_ROOT>",
  checkpointMode: "MANIFEST_ONLY_NO_ARCHIVE_NO_BINARY_COPY",
  archiveCreated: false,
  preservationPolicy: {
    importantAssetsReadOnly: true,
    lockedFormalMediaModified: false,
    blenderExecuted: false,
    excludedReproducibleRoots: ignoredRoots,
    note: "This checkpoint inventories files and streams hashes only. It does not copy, move, regenerate, package or modify any 3D/media asset.",
  },
  sourceState: {
    fileCount: sourceFiles.length,
    bytes: sourceFiles.reduce((sum, file) => sum + file.bytes, 0),
    aggregateSha256: aggregateDigest(sourceFiles),
    files: sourceFiles,
  },
  importantAssets: {
    fileCount: importantAssets.length,
    bytes: importantAssets.reduce((sum, file) => sum + file.bytes, 0),
    aggregateSha256: aggregateDigest(importantAssets),
    files: importantAssets,
  },
  reusableFormalAssets: acceptedFormalAssets,
  pendingFormalAssets: [
    { id: "heartline_lobby", state: "FORMAL_CANDIDATE", path: "assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb", formalAssetReady: false },
    { id: "heartline_room", state: "MISSING_FORMAL", path: "assets/3d/scenes/heartline_room.glb", formalAssetReady: false },
    { id: "npc_archetypes", state: "MISSING_FORMAL", path: "assets/3d/characters/npc_archetypes.glb", formalAssetReady: false },
  ],
  inventory: {
    fileCount: inventory.length,
    bytes: inventory.reduce((sum, file) => sum + file.bytes, 0),
    byTopLevelPath: summarize((file) => file.path.split("/")[0]),
    byExtension: summarize((file) => extname(file.path).toLowerCase() || "[none]"),
    files: inventory,
  },
};

await mkdir(resolve(projectRoot, "docs"), { recursive: true });
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(JSON.stringify({
  manifestPath,
  archiveCreated: false,
  inventoryFiles: manifest.inventory.fileCount,
  sourceFiles: manifest.sourceState.fileCount,
  importantAssetFiles: manifest.importantAssets.fileCount,
  sourceAggregateSha256: manifest.sourceState.aggregateSha256,
  importantAssetAggregateSha256: manifest.importantAssets.aggregateSha256,
}, null, 2));
