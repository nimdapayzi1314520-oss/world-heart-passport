/** M3.4：本地 authoring 环境验证被刻意排除出 Git 的锁定媒体。 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_REGISTRY } from "../src/game/assets";

describe("locked local asset integrity", () => {
  it("keeps every required local LOCKED_FORMAL asset self-contained and hashed", () => {
    const required = Object.values(ASSET_REGISTRY).filter((asset) => asset.required && asset.status === "LOCKED_FORMAL");
    expect(required.length).toBeGreaterThan(0);
    required.forEach((asset) => {
      expect(asset.developmentPath).toMatch(/^\/assets\//);
      expect(asset.sha256).toMatch(/^[a-f0-9]{64}$/);
      const publicRoot = existsSync(resolve(process.cwd(), "client/public")) ? resolve(process.cwd(), "client/public") : resolve(process.cwd(), "public");
      const localPath = resolve(publicRoot, asset.developmentPath!.slice(1));
      expect(existsSync(localPath), `${asset.id} missing at ${localPath}`).toBe(true);
      const digest = createHash("sha256").update(readFileSync(localPath)).digest("hex");
      expect(digest, `${asset.id} hash mismatch`).toBe(asset.sha256);
    });
  });
});
