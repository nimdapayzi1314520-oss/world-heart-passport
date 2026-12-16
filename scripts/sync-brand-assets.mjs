import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const projectRoot = process.cwd();
const identity = JSON.parse(await readFile(resolve(projectRoot, "CANONICAL_BRAND_ASSETS.json"), "utf8"));
const sourcePath = resolve(projectRoot, identity.sourcePath);
const runtimePath = resolve(projectRoot, identity.runtimeMirrorPath);
const source = await readFile(sourcePath);
const digest = createHash("sha256").update(source).digest("hex");

if (identity.status !== "CANONICAL_LOCKED") throw new Error("Canonical emblem is not identity-locked");
if (digest !== identity.hash) throw new Error(`Canonical emblem hash mismatch: ${digest}`);

await mkdir(dirname(runtimePath), { recursive: true });
await copyFile(sourcePath, runtimePath);
console.log(`SYNCED CANONICAL BRAND  ${identity.sourcePath} -> ${identity.runtimeMirrorPath}  ${digest}`);

for (const relative of identity.derivativePaths ?? []) {
  const derivativeSource = resolve(projectRoot, relative);
  const derivativeRuntime = resolve(projectRoot, "client/public", relative);
  await mkdir(dirname(derivativeRuntime), { recursive: true });
  await copyFile(derivativeSource, derivativeRuntime);
  const derivativeDigest = createHash("sha256").update(await readFile(derivativeSource)).digest("hex");
  console.log(`SYNCED BRAND DERIVATIVE ${relative} -> client/public/${relative}  ${derivativeDigest}`);
}
