/** M3.4：source CI 保留不依赖本地媒体的运行时路径安全约束。 */
import { describe, expect, it } from "vitest";
import { ASSET_REGISTRY } from "../src/game/assets";

describe("locked local asset integrity", () => {
  it("does not leave a required runtime asset on an external manus-storage path", () => {
    Object.values(ASSET_REGISTRY).filter((asset) => asset.required).forEach((asset) => {
      expect(asset.developmentPath || "").not.toContain("/manus-storage/");
      expect(asset.localReviewPath || "").not.toContain("/manus-storage/");
    });
  });
});
