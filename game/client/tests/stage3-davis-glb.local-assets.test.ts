import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectFile = (relativePath: string) => fileURLToPath(new URL(`../../${relativePath}`, import.meta.url));
const glbPath = projectFile("assets/3d/characters/davis_rig.glb");
const sourceBlendPath = projectFile("assets/3d/source/characters/davis/davis_source.blend");
const originalHashPath = projectFile("assets/3d/characters/DAVIS_ASSET_PROVENANCE/ORIGINAL_FILE_SHA256.txt");
const finalHashPath = projectFile("assets/3d/characters/DAVIS_ASSET_PROVENANCE/FINAL_GLTF_SHA256.txt");

const readGlbJson = (bytes: Buffer) => {
  expect(bytes.toString("ascii", 0, 4)).toBe("glTF");
  expect(bytes.readUInt32LE(4)).toBe(2);
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  const jsonLength = bytes.readUInt32LE(12);
  expect(bytes.toString("ascii", 16, 20)).toBe("JSON");
  return JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength).replace(/\u0000+$/g, "").trim()) as {
    meshes?: unknown[];
    skins?: unknown[];
    materials?: unknown[];
    textures?: unknown[];
    images?: unknown[];
    animations?: Array<{ name?: string }>;
    nodes?: Array<{ name?: string; rotation?: [number, number, number, number] }>;
  };
};

describe("Stage 3 installed formal Davis GLB", () => {
  it("runs against the real file and enforces the Davis runtime contract", () => {
    const bytes = readFileSync(glbPath);
    const gltf = readGlbJson(bytes);
    expect(gltf.meshes?.length).toBeGreaterThanOrEqual(15);
    expect(gltf.skins?.length).toBeGreaterThan(0);
    expect(gltf.materials?.length).toBeGreaterThanOrEqual(13);
    expect(gltf.textures?.length).toBeGreaterThan(0);
    expect(gltf.images?.length).toBeGreaterThan(0);
    expect(gltf.animations?.map(({ name }) => name).sort()).toEqual(["Dialogue", "Idle"]);

    const nodeNames = gltf.nodes?.map(({ name }) => name) ?? [];
    expect(nodeNames).toContain("M3_5_DAVIS_ROOT");
    expect(nodeNames).toContain("DAVIS_GAME_ENGINE_RIG");
    expect(nodeNames).toContain("DAVIS_PHOTOGRAPHER_OUTFIT");
    expect(nodeNames).toContain("DAVIS_CAMERA_BODY");
    expect(nodeNames).toContain("DAVIS_CAMERA_LENS_GLASS");
    expect(nodeNames).toContain("DAVIS_CAMERA_NECK_STRAP");
    expect(JSON.stringify(gltf)).not.toMatch(/DEV_PROXY|TOOLCHAIN_TEMPORARY|PLACEHOLDER|PRIMITIVE_HUMANOID/i);

    const root = gltf.nodes?.find(({ name }) => name === "M3_5_DAVIS_ROOT");
    const [x, y, z, w] = root?.rotation ?? [0, 0, 0, 1];
    const magnitude = Math.hypot(x, y, z, w) || 1;
    const qx = x / magnitude, qy = y / magnitude, qz = z / magnitude;
    const upDot = 1 - 2 * (qx * qx + qz * qz);
    const forwardDot = -(1 - 2 * (qx * qx + qy * qy));
    expect(upDot).toBeGreaterThanOrEqual(.98);
    expect(forwardDot).toBeGreaterThanOrEqual(.98);
  });

  it("binds both editable source and final GLB to their recorded SHA-256", () => {
    const sourceBytes = readFileSync(sourceBlendPath);
    const glbBytes = readFileSync(glbPath);
    const recordedSource = readFileSync(originalHashPath, "utf8").trim().split(/\s+/)[0];
    const recordedFinal = readFileSync(finalHashPath, "utf8").trim().split(/\s+/)[0];
    expect(createHash("sha256").update(sourceBytes).digest("hex")).toBe(recordedSource);
    expect(createHash("sha256").update(glbBytes).digest("hex")).toBe(recordedFinal);
  });
});
