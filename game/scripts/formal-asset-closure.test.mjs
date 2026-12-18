import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateFormalAssetClosure } from "./check-formal-asset-closure.mjs";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

test("Day 1 formal asset manifest, readiness matrix, contracts and upload inventory stay aligned", async () => {
  const [manifest, matrix, contracts, inventory] = await Promise.all([
    readJson("client/public/config/formal-assets.json"),
    readJson("docs/M3.5_DAY1_PRODUCTION_READINESS_MATRIX.json"),
    readJson("docs/M3.5_FORMAL_ASSET_ACCEPTANCE_CONTRACTS.json"),
    readJson("docs/M3.5_STEP4C_READY_ASSET_UPLOAD_INVENTORY.json"),
  ]);
  const report = validateFormalAssetClosure({ manifest, matrix, contracts, inventory });
  assert.equal(report.status, "PASS", report.failures.join("\n"));
  assert.deepEqual(report.counts, { total: 23, ready: 14, missing: 9, contracts: 9 });
  assert.equal(report.policy.automaticPromotion, false);
});
