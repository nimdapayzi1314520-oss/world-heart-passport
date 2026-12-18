#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MANIFEST_PATH = "client/public/config/formal-assets.json";
const MATRIX_PATH = "docs/M3.5_DAY1_PRODUCTION_READINESS_MATRIX.json";
const CONTRACTS_PATH = "docs/M3.5_FORMAL_ASSET_ACCEPTANCE_CONTRACTS.json";
const INVENTORY_PATH = "docs/M3.5_STEP4C_READY_ASSET_UPLOAD_INVENTORY.json";
const REQUIRED_ASSET_COUNT = 23;
const REQUIRED_READY_COUNT = 14;
const REQUIRED_MISSING_COUNT = 9;
const ASSET_IMPACTS = new Set(["OPTIONAL", "BLOCKS_DAY1_FLOW", "DEGRADES_DAY1_BUT_NOT_BLOCKING"]);

const readJson = async (projectRoot, relativePath) => JSON.parse(await readFile(resolve(projectRoot, relativePath), "utf8"));
const mapById = (records, label, failures) => {
  const result = new Map();
  for (const record of records || []) {
    if (!record?.id) {
      failures.push(`${label} contains a record without an id`);
      continue;
    }
    if (result.has(record.id)) failures.push(`${label} contains duplicate id: ${record.id}`);
    result.set(record.id, record);
  }
  return result;
};
const equalFields = (left, right, fields, context, failures) => {
  for (const field of fields) {
    if (left?.[field] !== right?.[field]) failures.push(`${context} ${field} mismatch: ${left?.[field]} != ${right?.[field]}`);
  }
};

export function validateFormalAssetClosure({ manifest, matrix, contracts, inventory }) {
  const failures = [];
  const manifestAssets = Array.isArray(manifest?.assets) ? manifest.assets : [];
  const matrixAssets = Array.isArray(matrix?.assets) ? matrix.assets : [];
  const inventoryAssets = Array.isArray(inventory?.assets) ? inventory.assets : [];
  const manifestById = mapById(manifestAssets, "manifest", failures);
  const matrixById = mapById(matrixAssets, "readiness matrix", failures);
  const inventoryById = mapById(inventoryAssets, "ready inventory", failures);
  const contractById = contracts?.assets && typeof contracts.assets === "object" ? contracts.assets : {};

  if (manifestAssets.length !== REQUIRED_ASSET_COUNT) failures.push(`manifest asset count ${manifestAssets.length} != ${REQUIRED_ASSET_COUNT}`);
  if (matrixAssets.length !== manifestAssets.length) failures.push(`readiness matrix count ${matrixAssets.length} != manifest count ${manifestAssets.length}`);
  if (matrix?.status !== "PRE_PRODUCTION_NOT_RELEASE_READY") failures.push(`readiness matrix status must remain PRE_PRODUCTION_NOT_RELEASE_READY, found ${matrix?.status}`);
  if (matrix?.hostStatus !== "NOT_CONFIGURED") failures.push(`readiness matrix hostStatus must remain NOT_CONFIGURED, found ${matrix?.hostStatus}`);
  if (matrix?.remoteValidation !== "NOT_RUN") failures.push(`readiness matrix remoteValidation must remain NOT_RUN, found ${matrix?.remoteValidation}`);
  if (contracts?.promotionPolicy !== "No candidate becomes FORMAL_ACCEPTED without exact-hash asset-specific evidence and required human approval.") {
    failures.push("formal acceptance contract promotion policy is missing or changed");
  }

  for (const asset of manifestAssets) {
    const matrixRecord = matrixById.get(asset.id);
    if (!matrixRecord) {
      failures.push(`readiness matrix is missing manifest asset: ${asset.id}`);
      continue;
    }
    equalFields(asset, matrixRecord, ["id", "logicalPath", "required", "day1Impact"], `matrix ${asset.id}`, failures);
    if (!ASSET_IMPACTS.has(asset.day1Impact)) failures.push(`manifest ${asset.id} has unknown day1Impact: ${asset.day1Impact}`);
    if (matrixRecord.localStatus !== asset.deliveryStatus) failures.push(`matrix ${asset.id} localStatus ${matrixRecord.localStatus} != deliveryStatus ${asset.deliveryStatus}`);
    if (matrixRecord.formalAcceptance !== asset.status) failures.push(`matrix ${asset.id} formalAcceptance ${matrixRecord.formalAcceptance} != manifest status ${asset.status}`);

    if (asset.deliveryStatus === "READY") {
      const inventoryRecord = inventoryById.get(asset.id);
      if (!inventoryRecord) {
        failures.push(`ready inventory is missing manifest asset: ${asset.id}`);
      } else {
        equalFields(asset, inventoryRecord, ["id", "logicalPath", "bytes", "sha256", "day1Impact"], `ready inventory ${asset.id}`, failures);
        equalFields(asset, matrixRecord, ["bytes", "sha256"], `matrix ${asset.id}`, failures);
      }
      if (!Number.isInteger(asset.bytes) || !asset.sha256) failures.push(`READY asset ${asset.id} must have bytes and sha256`);
    } else if (asset.deliveryStatus === "MISSING") {
      if (matrixRecord.bytes !== null || matrixRecord.sha256 !== null) failures.push(`MISSING asset ${asset.id} must have null bytes and sha256 in the matrix`);
      if (asset.status !== "MISSING_FORMAL") failures.push(`MISSING asset ${asset.id} must remain MISSING_FORMAL`);
    } else {
      failures.push(`asset ${asset.id} has unsupported deliveryStatus: ${asset.deliveryStatus}`);
    }
  }

  for (const record of matrixAssets) if (!manifestById.has(record.id)) failures.push(`readiness matrix contains non-manifest asset: ${record.id}`);
  for (const record of inventoryAssets) {
    const manifestRecord = manifestById.get(record.id);
    if (!manifestRecord) failures.push(`ready inventory contains non-manifest asset: ${record.id}`);
    else if (manifestRecord.deliveryStatus !== "READY") failures.push(`ready inventory contains non-READY asset: ${record.id}`);
  }

  const missingAssets = manifestAssets.filter((asset) => asset.deliveryStatus === "MISSING");
  const readyAssets = manifestAssets.filter((asset) => asset.deliveryStatus === "READY");
  if (readyAssets.length !== REQUIRED_READY_COUNT) failures.push(`READY asset count ${readyAssets.length} != ${REQUIRED_READY_COUNT}`);
  if (missingAssets.length !== REQUIRED_MISSING_COUNT) failures.push(`MISSING asset count ${missingAssets.length} != ${REQUIRED_MISSING_COUNT}`);
  if (inventoryAssets.length !== readyAssets.length) failures.push(`ready inventory count ${inventoryAssets.length} != READY asset count ${readyAssets.length}`);

  const contractIds = Object.keys(contractById);
  if (contractIds.length !== missingAssets.length) failures.push(`contract count ${contractIds.length} != MISSING asset count ${missingAssets.length}`);
  for (const asset of missingAssets) {
    const contract = contractById[asset.id];
    if (!contract) {
      failures.push(`missing asset has no acceptance contract: ${asset.id}`);
      continue;
    }
    if (contract.expectedLogicalPath !== asset.logicalPath) failures.push(`contract ${asset.id} expectedLogicalPath mismatch`);
    if (!["MISSING_FORMAL", "FORMAL_CANDIDATE_ONLY"].includes(contract.currentStatus)) failures.push(`contract ${asset.id} currentStatus must be MISSING_FORMAL or FORMAL_CANDIDATE_ONLY`);
    if (contract.day1Impact !== asset.day1Impact) failures.push(`contract ${asset.id} day1Impact mismatch`);
    if (!contract.assetType) failures.push(`contract ${asset.id} has no assetType`);
    if (!Array.isArray(contract.humanApprovals) || contract.humanApprovals.length === 0) failures.push(`contract ${asset.id} has no human approval requirements`);
    if (!Array.isArray(contract.runtimeAcceptance) && !contract.audioSpec) failures.push(`contract ${asset.id} has no runtime acceptance or audio specification`);
  }
  for (const contractId of contractIds) if (!manifestById.has(contractId) || manifestById.get(contractId).deliveryStatus !== "MISSING") failures.push(`contract is not attached to a MISSING manifest asset: ${contractId}`);

  return {
    status: failures.length ? "FAIL" : "PASS",
    failures,
    counts: {
      total: manifestAssets.length,
      ready: readyAssets.length,
      missing: missingAssets.length,
      contracts: contractIds.length,
    },
    policy: {
      hostStatus: matrix?.hostStatus || null,
      remoteValidation: matrix?.remoteValidation || null,
      automaticPromotion: false,
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const projectRoot = process.cwd();
  try {
    const [manifest, matrix, contracts, inventory] = await Promise.all([
      readJson(projectRoot, MANIFEST_PATH),
      readJson(projectRoot, MATRIX_PATH),
      readJson(projectRoot, CONTRACTS_PATH),
      readJson(projectRoot, INVENTORY_PATH),
    ]);
    const report = validateFormalAssetClosure({ manifest, matrix, contracts, inventory });
    console.log(JSON.stringify(report, null, 2));
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) {
    console.error(`FORMAL_ASSET_CLOSURE_ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
