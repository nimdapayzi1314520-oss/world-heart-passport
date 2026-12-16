/** M2.1：两段唯一锁定CG必须注册、必需、带哈希且不可退化为占位路径。 */
import { describe, expect, it } from "vitest";
import { ASSET_REGISTRY, ASSETS } from "../src/game/assets";

describe("locked cinematic registry", () => {
  it("contains both required LOCKED_FORMAL cinematic entries in canonical order", () => {
    const ids = ["BUTLER_INTRO_FINAL", "NEW_YORK_DAY1_ARRIVAL_FINAL"] as const;
    expect(Object.keys(ASSETS.cinematics)).toEqual(ids);
    ids.forEach((id) => {
      const record = ASSET_REGISTRY[id];
      expect(record.status).toBe("LOCKED_FORMAL");
      expect(record.required).toBe(true);
      expect(record.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(record.developmentPath).not.toContain("placeholder");
      expect(record.localReviewPath).toMatch(/^\/assets\/cinematics\//);
    });
  });
});
