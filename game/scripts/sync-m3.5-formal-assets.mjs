import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const projectRoot = process.cwd();
const formalManifest = JSON.parse(await readFile(resolve(projectRoot, "assets/3d/FORMAL_ASSET_MANIFEST.json"), "utf8"));
const assets = Object.values(formalManifest.required).map((asset) => ({ id: asset.id, relative: asset.path }));

const records = [];
for (const asset of assets) {
  const source = resolve(projectRoot, asset.relative);
  const destination = resolve(projectRoot, "client/public", asset.relative);
  let formalAssetReady = false;
  try {
    const info = await stat(source);
    if (info.isFile() && info.size > 0) {
      await mkdir(dirname(destination), { recursive: true });
      await copyFile(source, destination);
      formalAssetReady = true;
      console.log(`SYNCED FORMAL  ${asset.relative}`);
    }
  } catch { /* Development intentionally keeps the M3.4 proxy when a formal file is absent. */ }
  if (!formalAssetReady) console.log(`MISSING FORMAL ${asset.relative}`);
  records.push({ ...asset, formalAssetReady });
}

const manifestPath = resolve(projectRoot, "client/public/assets/3d/m3.5-formal-asset-manifest.json");
await mkdir(dirname(manifestPath), { recursive: true });
await writeFile(manifestPath, `${JSON.stringify({ schemaVersion: 1, assets: records }, null, 2)}\n`);
