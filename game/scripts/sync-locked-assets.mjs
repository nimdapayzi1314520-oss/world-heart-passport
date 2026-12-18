import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const projectRoot = process.cwd();
const identity = JSON.parse(await readFile(resolve(projectRoot, "CANONICAL_BRAND_ASSETS.json"), "utf8"));
const legacyPaths = new Set(identity.legacyReferences.filter((entry) => entry.classification === "REFERENCE_LEGACY").map((entry) => entry.path));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const manifest = await readFile(resolve(projectRoot, "ASSET_SHA256SUMS.txt"), "utf8");
const records = manifest.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
  const match = line.match(/^([a-f0-9]{64})\s+(.+)$/);
  if (!match) throw new Error(`无效资产哈希记录：${line}`);
  return { expected: match[1], relative: match[2] };
});

for (const record of records) {
  if (legacyPaths.has(record.relative)) {
    console.log(`ARCHIVED REFERENCE (not a runtime dependency)  ${record.relative}`);
    continue;
  }
  const source = resolve(projectRoot, record.relative);
  const destination = resolve(projectRoot, "client/public", record.relative);
  const sourceBytes = await readFile(source);
  const sourceHash = hash(sourceBytes);
  if (sourceHash !== record.expected) throw new Error(`权威资产哈希不匹配：${record.relative}`);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
  const destinationHash = hash(await readFile(destination));
  if (destinationHash !== record.expected) throw new Error(`审核副本同步失败：${record.relative}`);
  console.log(`SYNCED  ${record.relative}`);
}
