import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LEAD_MODEL_IDS } from "../client/src/v4/LeadModels";

const NINE = ["alonso", "conor", "davis", "elian", "jaewon", "luca", "mikkel", "minato", "noah"];

describe("九位男主候选 GLB 模型资产", () => {
  it("九人模型齐全且无多余", () => {
    expect([...LEAD_MODEL_IDS]).toEqual(NINE);
  });

  it("每个 GLB 可解析、带骨骼与 Idle/Walk/Dialogue、体积受控", () => {
    for (const id of NINE) {
      const path = join(process.cwd(), "client/src/v4/assets-models", `${id}.glb`);
      expect(existsSync(path), id).toBe(true);
      const size = statSync(path).size;
      expect(size, id).toBeGreaterThan(100_000);
      expect(size, id).toBeLessThan(600_000);
      const buf = readFileSync(path);
      expect(buf.readUInt32LE(0)).toBe(0x46546c67); // glTF magic
      const jsonLength = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLength).toString("utf8"));
      expect(gltf.skins?.length, id).toBeGreaterThanOrEqual(1);
      expect(gltf.skins[0].joints.length, id).toBe(52);
      const anims = (gltf.animations ?? []).map((a: { name: string }) => a.name);
      expect(anims, id).toEqual(expect.arrayContaining(["Idle", "Walk", "Dialogue"]));
      expect(gltf.extensionsUsed ?? [], id).toContain("EXT_meshopt_compression");
    }
  });

  it("meshopt 解码器本地打包（不依赖 CDN）", () => {
    const decoder = join(process.cwd(), "client/src/v4/vendor/meshopt_decoder.js");
    expect(existsSync(decoder)).toBe(true);
    expect(readFileSync(decoder, "utf8")).toContain("MeshoptDecoder");
  });
});
