import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { inspectFormalAssetCandidate, inspectGlbBuffer } from "./lib/formal-asset-intake.mjs";

const makeGlb = (overrides = {}) => {
  const gltf = {
    asset: { version: "2.0", generator: "formal-intake-test" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "FORMAL_ROOT", mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    accessors: [{ count: 3, type: "VEC3", componentType: 5126, min: [-1, 0, -1], max: [1, 2, 1] }],
    materials: [{ name: "final_material", pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    images: [{ bufferView: 0, mimeType: "image/png" }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 4 }],
    buffers: [{ byteLength: 4 }],
    ...overrides,
  };
  const jsonSource = Buffer.from(JSON.stringify(gltf));
  const jsonPadding = (4 - (jsonSource.length % 4)) % 4;
  const json = Buffer.concat([jsonSource, Buffer.alloc(jsonPadding, 0x20)]);
  const binary = Buffer.from([0, 1, 2, 3]);
  const totalLength = 12 + 8 + json.length + 8 + binary.length;
  const output = Buffer.alloc(totalLength);
  output.writeUInt32LE(0x46546c67, 0);
  output.writeUInt32LE(2, 4);
  output.writeUInt32LE(totalLength, 8);
  output.writeUInt32LE(json.length, 12);
  output.writeUInt32LE(0x4e4f534a, 16);
  json.copy(output, 20);
  const binHeader = 20 + json.length;
  output.writeUInt32LE(binary.length, binHeader);
  output.writeUInt32LE(0x004e4942, binHeader + 4);
  binary.copy(output, binHeader + 8);
  return output;
};

test("inspects GLB structure, materials, embedded textures and transformed bounds without Blender", () => {
  const result = inspectGlbBuffer(makeGlb());
  assert.equal(result.valid, true);
  assert.equal(result.meshCount, 1);
  assert.equal(result.materialCount, 1);
  assert.equal(result.imageCount, 1);
  assert.deepEqual(result.externalResourceUris, []);
  assert.ok(result.bounds.diagonal > 3);
});

test("prepares metadata but never automatically promotes a candidate", async () => {
  const directory = await mkdtemp(join(tmpdir(), "whp-formal-intake-"));
  try {
    const filePath = join(directory, "test_scene_candidate.glb");
    await writeFile(filePath, makeGlb());
    const report = await inspectFormalAssetCandidate({
      assetId: "test_scene",
      filePath,
      manifest: { assets: [{ id: "test_scene", logicalPath: "assets/3d/scenes/test_scene.glb", deliveryStatus: "MISSING", status: "MISSING_FORMAL", required: true }] },
      acceptanceContracts: { assets: { test_scene: { minimumBytes: 64, minimumMeshCount: 1, requireMaterials: true, requireTextures: true, boundingDiagonalRange: { min: 1, max: 10 }, requiredNodeAliases: { root: ["FORMAL_ROOT"] }, humanApprovals: ["visual_art_direction"] } } },
    });
    assert.equal(report.staticValidation.status, "PASS");
    assert.equal(report.manifestTransitionProposal.status, "BLOCKED_PENDING_APPROVAL");
    assert.equal(report.manifestTransitionProposal.automaticPromotionAllowed, false);
    assert.equal(report.manifestTransitionProposal.proposedLogicalPath, "assets/3d/scenes/test_scene.glb");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects wrong target paths, duplicate bytes and embedded proxy markers", async () => {
  const directory = await mkdtemp(join(tmpdir(), "whp-formal-intake-"));
  try {
    const filePath = join(directory, "test_scene_candidate.glb");
    const bytes = makeGlb({ extras: { assetStatus: "DEV_PROXY" } });
    await writeFile(filePath, bytes);
    const crypto = await import("node:crypto");
    const digest = crypto.createHash("sha256").update(bytes).digest("hex");
    const report = await inspectFormalAssetCandidate({
      assetId: "test_scene",
      filePath,
      targetLogicalPath: "assets/3d/scenes/wrong.glb",
      manifest: { assets: [
        { id: "test_scene", logicalPath: "assets/3d/scenes/test_scene.glb", deliveryStatus: "MISSING", status: "MISSING_FORMAL", required: true },
        { id: "other_scene", logicalPath: "assets/3d/scenes/other_scene.glb", deliveryStatus: "READY", sha256: digest },
      ] },
      acceptanceContracts: { assets: { test_scene: { minimumBytes: 64, minimumMeshCount: 1, humanApprovals: [] } } },
    });
    assert.equal(report.staticValidation.status, "FAIL");
    assert.ok(report.staticValidation.failures.some((failure) => failure.includes("wrong target path")));
    assert.ok(report.staticValidation.failures.some((failure) => failure.includes("duplicates bytes")));
    assert.ok(report.staticValidation.failures.some((failure) => failure.includes("placeholder markers")));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
