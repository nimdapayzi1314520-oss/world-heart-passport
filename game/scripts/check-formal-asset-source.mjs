import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateFormalAssetDelivery } from "./lib/formal-asset-delivery.mjs";

const projectRoot = process.cwd();
const argumentIndex = process.argv.indexOf("--base-url");
const configuredBase = (process.env.WHP_ASSET_BASE_URL || (argumentIndex >= 0 ? process.argv[argumentIndex + 1] : "") || "").trim();
const localManifest = JSON.parse(await readFile(resolve(projectRoot, "client/public/config/formal-assets.json"), "utf8"));

if (!configuredBase) {
  console.log("FORMAL_ASSET_SOURCE: NOT_CONFIGURED");
  console.log("BLOCKED_BY_FORMAL_ASSETS: WHP_ASSET_BASE_URL is required for cloud delivery validation.");
  process.exit(0);
}

const results = await validateFormalAssetDelivery({ baseUrl: configuredBase, localManifest });
for (const result of results) {
  console.log(`FORMAL_ASSET ${result.id}: ${result.status} | impact=${result.day1Impact} | ${result.detail}`);
}

const counts = Object.groupBy(results, ({ status }) => status);
const failures = results.filter(({ status }) => status !== "VALID");
console.log(`FORMAL_ASSET_COUNTS: VALID=${counts.VALID?.length || 0} MISSING=${counts.MISSING?.length || 0} SIZE_MISMATCH=${counts.SIZE_MISMATCH?.length || 0} HASH_MISMATCH=${counts.HASH_MISMATCH?.length || 0} NETWORK_ERROR=${counts.NETWORK_ERROR?.length || 0}`);
console.log("SHA256_VALIDATION: STREAMED_GET_INCREMENTAL (no Blob, ArrayBuffer, or asset cache is created)");
if (failures.length) {
  console.error(`FORMAL_ASSET_SOURCE: FAIL (${failures.length}/${results.length} required assets are not VALID)`);
  process.exitCode = 1;
} else {
  console.log(`FORMAL_ASSET_SOURCE: PASS (${results.length} required assets VALID)`);
}
