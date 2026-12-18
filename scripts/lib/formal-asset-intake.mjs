import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";

const GLB_MAGIC = 0x46546c67;
const GLB_JSON_CHUNK = 0x4e4f534a;
const GLB_BIN_CHUNK = 0x004e4942;
const PLACEHOLDER_MARKER = /(?:dev[_ -]?proxy|placeholder|stand[ -]?in|fake[_ -]?production)/i;

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const finiteVector = (value, length) => Array.isArray(value) && value.length === length && value.every(Number.isFinite);

const identityMatrix = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const multiplyMatrix = (a, b) => {
  const out = Array(16).fill(0);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      for (let index = 0; index < 4; index += 1) out[column * 4 + row] += a[index * 4 + row] * b[column * 4 + index];
    }
  }
  return out;
};
const nodeMatrix = (node) => {
  if (finiteVector(node.matrix, 16)) return node.matrix;
  const [x, y, z, w] = finiteVector(node.rotation, 4) ? node.rotation : [0, 0, 0, 1];
  const [sx, sy, sz] = finiteVector(node.scale, 3) ? node.scale : [1, 1, 1];
  const [tx, ty, tz] = finiteVector(node.translation, 3) ? node.translation : [0, 0, 0];
  const xx = x * x; const yy = y * y; const zz = z * z;
  const xy = x * y; const xz = x * z; const yz = y * z;
  const wx = w * x; const wy = w * y; const wz = w * z;
  return [
    (1 - 2 * (yy + zz)) * sx, (2 * (xy + wz)) * sx, (2 * (xz - wy)) * sx, 0,
    (2 * (xy - wz)) * sy, (1 - 2 * (xx + zz)) * sy, (2 * (yz + wx)) * sy, 0,
    (2 * (xz + wy)) * sz, (2 * (yz - wx)) * sz, (1 - 2 * (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
};
const transformPoint = (matrix, [x, y, z]) => [
  matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
  matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
  matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
];

const addBounds = (aggregate, minimum, maximum, matrix) => {
  for (const x of [minimum[0], maximum[0]]) {
    for (const y of [minimum[1], maximum[1]]) {
      for (const z of [minimum[2], maximum[2]]) {
        const point = transformPoint(matrix, [x, y, z]);
        for (let axis = 0; axis < 3; axis += 1) {
          aggregate.min[axis] = Math.min(aggregate.min[axis], point[axis]);
          aggregate.max[axis] = Math.max(aggregate.max[axis], point[axis]);
        }
      }
    }
  }
};

export function inspectGlbBuffer(bytes) {
  const failures = [];
  if (bytes.byteLength < 20) return { valid: false, failures: ["GLB is shorter than its mandatory header/chunk structure"] };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  if (magic !== GLB_MAGIC) failures.push("GLB magic is invalid");
  if (version !== 2) failures.push(`GLB version ${version} is not 2`);
  if (declaredLength !== bytes.byteLength) failures.push(`GLB declared length ${declaredLength} != file length ${bytes.byteLength}`);

  let offset = 12;
  let json = null;
  let jsonChunkCount = 0;
  let binaryChunkBytes = 0;
  while (offset + 8 <= bytes.byteLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLength;
    if (chunkEnd > bytes.byteLength) {
      failures.push("GLB chunk extends beyond the declared file length");
      break;
    }
    if (chunkType === GLB_JSON_CHUNK) {
      jsonChunkCount += 1;
      try {
        const text = new TextDecoder().decode(bytes.subarray(chunkStart, chunkEnd)).replace(/[\u0000\u0020]+$/g, "");
        json = JSON.parse(text);
      } catch (error) {
        failures.push(`GLB JSON chunk cannot be parsed: ${error instanceof Error ? error.message : String(error)}`);
      }
    } else if (chunkType === GLB_BIN_CHUNK) {
      binaryChunkBytes += chunkLength;
    }
    offset = chunkEnd;
  }
  if (offset !== bytes.byteLength) failures.push("GLB has trailing or truncated chunk bytes");
  if (jsonChunkCount !== 1 || !json) failures.push(`GLB must contain exactly one valid JSON chunk; found ${jsonChunkCount}`);
  if (!json) return { valid: false, version, declaredLength, binaryChunkBytes, failures };

  const nodes = json.nodes || [];
  const meshes = json.meshes || [];
  const materials = json.materials || [];
  const textures = json.textures || [];
  const images = json.images || [];
  const animations = json.animations || [];
  const accessors = json.accessors || [];
  const scenes = json.scenes || [];
  const externalResourceUris = [
    ...(json.buffers || []).map((buffer) => buffer.uri).filter((uri) => uri && !uri.startsWith("data:")),
    ...images.map((image) => image.uri).filter((uri) => uri && !uri.startsWith("data:")),
  ];
  const primitiveRecords = [];
  meshes.forEach((mesh, meshIndex) => (mesh.primitives || []).forEach((primitive, primitiveIndex) => {
    const positionAccessor = primitive.attributes?.POSITION;
    const accessor = Number.isInteger(positionAccessor) ? accessors[positionAccessor] : undefined;
    primitiveRecords.push({ meshIndex, primitiveIndex, material: primitive.material, positionAccessor, vertexCount: accessor?.count || 0 });
  }));
  const emptyPrimitiveCount = primitiveRecords.filter((primitive) => !Number.isInteger(primitive.positionAccessor) || primitive.vertexCount <= 0).length;
  const missingMaterialPrimitiveCount = primitiveRecords.filter((primitive) => !Number.isInteger(primitive.material) || !materials[primitive.material]).length;
  if (!meshes.length) failures.push("GLB contains no meshes");
  if (!primitiveRecords.length) failures.push("GLB contains no mesh primitives");
  if (emptyPrimitiveCount) failures.push(`${emptyPrimitiveCount} mesh primitives have no non-empty POSITION accessor`);
  if (externalResourceUris.length) failures.push(`GLB references external resources: ${externalResourceUris.join(", ")}`);

  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const visitedNodes = new Set();
  const visitNode = (nodeIndex, parentMatrix, ancestry) => {
    if (ancestry.has(nodeIndex)) {
      failures.push(`node hierarchy cycle detected at index ${nodeIndex}`);
      return;
    }
    const node = nodes[nodeIndex];
    if (!node) return;
    visitedNodes.add(nodeIndex);
    const world = multiplyMatrix(parentMatrix, nodeMatrix(node));
    const mesh = Number.isInteger(node.mesh) ? meshes[node.mesh] : undefined;
    for (const primitive of mesh?.primitives || []) {
      const accessor = accessors[primitive.attributes?.POSITION];
      if (finiteVector(accessor?.min, 3) && finiteVector(accessor?.max, 3)) addBounds(bounds, accessor.min, accessor.max, world);
    }
    const nextAncestry = new Set(ancestry).add(nodeIndex);
    for (const child of node.children || []) visitNode(child, world, nextAncestry);
  };
  const activeScene = scenes[Number.isInteger(json.scene) ? json.scene : 0];
  for (const rootNode of activeScene?.nodes || []) visitNode(rootNode, identityMatrix(), new Set());
  nodes.forEach((_node, index) => { if (!visitedNodes.has(index)) visitNode(index, identityMatrix(), new Set()); });
  const hasBounds = bounds.min.every(Number.isFinite) && bounds.max.every(Number.isFinite);
  const dimensions = hasBounds ? bounds.max.map((value, axis) => value - bounds.min[axis]) : null;
  const diagonal = dimensions ? Math.hypot(...dimensions) : null;
  const jsonText = JSON.stringify(json);

  return {
    valid: failures.length === 0,
    version,
    declaredLength,
    binaryChunkBytes,
    generator: json.asset?.generator || null,
    sceneCount: scenes.length,
    nodeCount: nodes.length,
    nodeNames: nodes.map((node) => node.name).filter(Boolean),
    meshCount: meshes.length,
    primitiveCount: primitiveRecords.length,
    materialCount: materials.length,
    textureCount: textures.length,
    imageCount: images.length,
    animationNames: animations.map((animation, index) => animation.name || `animation_${index}`),
    emptyPrimitiveCount,
    missingMaterialPrimitiveCount,
    externalResourceUris,
    bounds: hasBounds ? { min: bounds.min, max: bounds.max, dimensions, diagonal } : null,
    placeholderMarkers: PLACEHOLDER_MARKER.test(jsonText),
    rootNodes: (activeScene?.nodes || []).map((index) => ({ index, name: nodes[index]?.name || null, scale: nodes[index]?.scale || [1, 1, 1] })),
    failures,
  };
}

const inspectOggBuffer = (bytes) => {
  const signature = bytes.subarray(0, 4).toString("ascii");
  const failures = [];
  if (signature !== "OggS") failures.push("OGG capture pattern OggS is missing");
  if (bytes.byteLength < 64) failures.push("OGG is too small to be a production audio asset");
  return { valid: failures.length === 0, signature, failures };
};

const expectedSourceName = (logicalPath) => {
  const extension = extname(logicalPath);
  const stem = basename(logicalPath, extension);
  return { exact: `${stem}${extension}`, candidate: `${stem}_candidate${extension}` };
};

const readJsonIfSupplied = async (path) => {
  if (!path) return { state: "NOT_SUPPLIED", value: null };
  try {
    return { state: "PRESENT", value: JSON.parse(await readFile(path, "utf8")), path };
  } catch (error) {
    return { state: "INVALID", value: null, path, error: error instanceof Error ? error.message : String(error) };
  }
};

export async function inspectFormalAssetCandidate({ assetId, filePath, targetLogicalPath, manifest, acceptanceContracts, provenancePath, approvalEvidencePath }) {
  const expected = manifest.assets.find((asset) => asset.id === assetId);
  if (!expected) throw new Error(`Unknown formal asset id: ${assetId}`);
  const contract = acceptanceContracts.assets?.[assetId];
  if (!contract) throw new Error(`Missing intake acceptance contract for: ${assetId}`);
  const resolvedFile = resolve(filePath);
  const fileStats = await stat(resolvedFile);
  if (!fileStats.isFile()) throw new Error(`Candidate is not a regular file: ${resolvedFile}`);
  const bytes = await readFile(resolvedFile);
  const actualSha256 = sha256(bytes);
  const actualExtension = extname(resolvedFile).toLowerCase();
  const expectedExtension = extname(expected.logicalPath).toLowerCase();
  const expectedNames = expectedSourceName(expected.logicalPath);
  const staticFailures = [];
  const reviewBlockers = [];
  const requestedTarget = targetLogicalPath || expected.logicalPath;
  if (requestedTarget !== expected.logicalPath) staticFailures.push(`wrong target path: ${requestedTarget}; expected ${expected.logicalPath}`);
  if (actualExtension !== expectedExtension) staticFailures.push(`wrong extension: ${actualExtension}; expected ${expectedExtension}`);
  if (![expectedNames.exact, expectedNames.candidate].includes(basename(resolvedFile))) staticFailures.push(`wrong candidate filename: ${basename(resolvedFile)}; expected ${expectedNames.exact} or ${expectedNames.candidate}`);
  if (PLACEHOLDER_MARKER.test(basename(resolvedFile))) staticFailures.push("candidate filename contains a prohibited proxy/placeholder marker");
  if (bytes.byteLength < (contract.minimumBytes || (expectedExtension === ".glb" ? 1024 : 64))) staticFailures.push("candidate is below the contract minimum byte size");

  let formatInspection;
  if (expectedExtension === ".glb") formatInspection = inspectGlbBuffer(bytes);
  else if (expectedExtension === ".ogg") formatInspection = inspectOggBuffer(bytes);
  else formatInspection = { valid: true, failures: [] };
  staticFailures.push(...formatInspection.failures);
  if (formatInspection.placeholderMarkers) staticFailures.push("GLB metadata contains prohibited proxy/placeholder markers");

  if (expected.bytes !== undefined && expected.bytes !== bytes.byteLength) staticFailures.push(`byte size does not match READY manifest: ${bytes.byteLength} != ${expected.bytes}`);
  if (expected.sha256 && expected.sha256.toLowerCase() !== actualSha256) staticFailures.push(`SHA-256 does not match READY manifest: ${actualSha256} != ${expected.sha256}`);
  const duplicate = manifest.assets.find((asset) => asset.id !== assetId && asset.sha256?.toLowerCase() === actualSha256);
  if (duplicate) staticFailures.push(`candidate duplicates bytes already assigned to ${duplicate.id}`);

  if (formatInspection.nodeNames && contract.requiredNodeAliases) {
    const names = new Set(formatInspection.nodeNames.map((name) => name.toLowerCase()));
    const missingSemantics = Object.entries(contract.requiredNodeAliases)
      .filter(([, aliases]) => !aliases.some((alias) => names.has(alias.toLowerCase())))
      .map(([semantic]) => semantic);
    if (missingSemantics.length) staticFailures.push(`missing required semantic nodes: ${missingSemantics.join(", ")}`);
  }
  if (formatInspection.meshCount !== undefined && contract.minimumMeshCount && formatInspection.meshCount < contract.minimumMeshCount) staticFailures.push(`mesh count ${formatInspection.meshCount} < ${contract.minimumMeshCount}`);
  if (formatInspection.missingMaterialPrimitiveCount && contract.requireMaterials) staticFailures.push(`${formatInspection.missingMaterialPrimitiveCount} primitives have no material`);
  if (formatInspection.imageCount !== undefined && contract.requireTextures && formatInspection.imageCount === 0) staticFailures.push("contract requires embedded textures but GLB has no images");
  if (formatInspection.bounds?.diagonal && contract.boundingDiagonalRange && (formatInspection.bounds.diagonal < contract.boundingDiagonalRange.min || formatInspection.bounds.diagonal > contract.boundingDiagonalRange.max)) {
    staticFailures.push(`bounding diagonal ${formatInspection.bounds.diagonal.toFixed(3)}m outside ${contract.boundingDiagonalRange.min}-${contract.boundingDiagonalRange.max}m`);
  }
  if (contract.requiredAnimations) {
    const animations = new Set((formatInspection.animationNames || []).map((name) => name.toLowerCase()));
    const missingAnimations = contract.requiredAnimations.filter((name) => !animations.has(name.toLowerCase()));
    if (missingAnimations.length) staticFailures.push(`missing required animations: ${missingAnimations.join(", ")}`);
  }

  const provenance = await readJsonIfSupplied(provenancePath);
  const approvalEvidence = await readJsonIfSupplied(approvalEvidencePath);
  if (provenance.state !== "PRESENT") reviewBlockers.push("accepted provenance packet is missing or invalid");
  else {
    if (provenance.value.assetId !== assetId) reviewBlockers.push("provenance assetId does not match");
    for (const field of ["source", "creator", "license", "commercialRights", "modificationLog"]) if (!provenance.value[field]) reviewBlockers.push(`provenance field ${field} is missing`);
  }
  if (approvalEvidence.state !== "PRESENT") reviewBlockers.push("asset-specific approval evidence is missing or invalid");
  else if (approvalEvidence.value.assetId !== assetId || approvalEvidence.value.sha256 !== actualSha256 || approvalEvidence.value.formalAssetReady !== true || !/^PASS/.test(approvalEvidence.value.result || "")) reviewBlockers.push("approval evidence does not authorize this exact candidate hash");
  for (const approval of contract.humanApprovals || []) reviewBlockers.push(`human approval required: ${approval}`);

  return {
    schemaVersion: 1,
    assetId,
    expectedLogicalPath: expected.logicalPath,
    candidatePath: resolvedFile,
    candidateBytes: bytes.byteLength,
    candidateSha256: actualSha256,
    expectedManifestState: expected.deliveryStatus,
    staticValidation: { status: staticFailures.length ? "FAIL" : "PASS", failures: staticFailures, format: formatInspection },
    provenance: { state: provenance.state, path: provenance.path || null, error: provenance.error || null },
    approvalEvidence: { state: approvalEvidence.state, path: approvalEvidence.path || null, error: approvalEvidence.error || null },
    manifestTransitionProposal: {
      status: staticFailures.length ? "REJECTED_STATIC" : reviewBlockers.length ? "BLOCKED_PENDING_APPROVAL" : "READY_FOR_AUTHORIZED_PROMOTION",
      automaticPromotionAllowed: false,
      proposedLogicalPath: expected.logicalPath,
      proposedBytes: bytes.byteLength,
      proposedSha256: actualSha256,
      reviewBlockers,
      note: "This proposal never edits the manifest or marks FORMAL_ACCEPTED automatically.",
    },
  };
}
