#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { inspectFormalAssetCandidate } from "./lib/formal-asset-intake.mjs";

const valueAfter = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
};
const assetId = valueAfter("--asset-id");
const filePath = valueAfter("--file");
if (!assetId || !filePath) {
  console.error("Usage: pnpm formal:intake --asset-id <id> --file <candidate> [--target <logicalPath>] [--provenance <json>] [--approval-evidence <json>]");
  process.exit(2);
}

const projectRoot = process.cwd();
const manifest = JSON.parse(await readFile(resolve(projectRoot, "client/public/config/formal-assets.json"), "utf8"));
const acceptanceContracts = JSON.parse(await readFile(resolve(projectRoot, "docs/M3.5_FORMAL_ASSET_ACCEPTANCE_CONTRACTS.json"), "utf8"));
try {
  const report = await inspectFormalAssetCandidate({
    assetId,
    filePath,
    targetLogicalPath: valueAfter("--target"),
    provenancePath: valueAfter("--provenance"),
    approvalEvidencePath: valueAfter("--approval-evidence"),
    manifest,
    acceptanceContracts,
  });
  console.log(JSON.stringify(report, null, 2));
  if (report.staticValidation.status !== "PASS") process.exitCode = 1;
} catch (error) {
  console.error(`FORMAL_ASSET_INTAKE_ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
