import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import rawBrand from "../../CANONICAL_BRAND_ASSETS.json";
import { ASSET_REGISTRY, ASSETS } from "../src/game/assets";
import { CANONICAL_BRAND, CANONICAL_TITLE_EN, CANONICAL_TITLE_ZH } from "../src/game/BrandIdentity";
import { FORMAL_VISUAL_IDENTITY_CONTRACT, validateFormalVisualIdentityEvidence } from "../src/game/assets/formalVisualIdentityContract";

const projectRoot = resolve(process.cwd(), existsSync(resolve(process.cwd(), "CANONICAL_BRAND_ASSETS.json")) ? "." : "..");

describe("M3.5B-REV2 canonical visual identity", () => {
  it("locks one square, text-free SVG emblem master and a byte-identical runtime mirror", () => {
    const source = readFileSync(resolve(projectRoot, rawBrand.sourcePath));
    const runtime = readFileSync(resolve(projectRoot, rawBrand.runtimeMirrorPath));
    const svg = source.toString("utf8");
    expect(createHash("sha256").update(source).digest("hex")).toBe(rawBrand.hash);
    expect(runtime.equals(source)).toBe(true);
    expect(rawBrand.viewBox).toBe("0 0 256 256");
    expect(rawBrand.aspectRatio).toBe("1:1");
    expect(svg.match(/id="world-heart-passport-emblem-geometry"/g)).toHaveLength(1);
    expect(svg).toContain("#C8A46B");
    expect(svg).not.toMatch(/<text\b|<image\b/i);
  });

  it("routes every active core-mark use to the canonical SVG and archives the old Butler icon", () => {
    expect(ASSETS.mark).toBe("/assets/brand/world-heart-passport-emblem.svg");
    expect(ASSET_REGISTRY.passportEmblem.status).toBe("CANONICAL_BRAND");
    expect(ASSET_REGISTRY.legacyButlerBustPassportIcon.status).toBe("ARCHIVE");
    expect(CANONICAL_BRAND.status).toBe("CANONICAL_LOCKED");
    const html = readFileSync(resolve(projectRoot, "client/index.html"), "utf8");
    expect(html).toContain('rel="icon" type="image/svg+xml" href="/assets/brand/world-heart-passport-emblem.svg"');
    expect(html).not.toContain("butler_bust_passport_icon_v2.png");
  });

  it("serves the passport title as a byte-identical vector derivative instead of an inline pending texture", () => {
    const relative = "assets/brand/world-heart-passport-title-decal.svg";
    expect(rawBrand.derivativePaths).toContain(relative);
    const source = readFileSync(resolve(projectRoot, relative));
    const runtime = readFileSync(resolve(projectRoot, "client/public", relative));
    expect(runtime.equals(source)).toBe(true);
    expect(source.toString("utf8")).toContain("世界心动护照");
    expect(source.toString("utf8")).toContain("WORLD HEART PASSPORT");
  });

  it("keeps exact product titles and forbids the known legacy English title in active production source", () => {
    expect(CANONICAL_TITLE_ZH).toBe("世界心动护照");
    expect(CANONICAL_TITLE_EN).toBe("WORLD HEART PASSPORT");
    const extensions = new Set([".html", ".css", ".js", ".jsx", ".ts", ".tsx", ".json", ".svg"]);
    const roots = [resolve(projectRoot, "client/src"), resolve(projectRoot, "client/index.html"), resolve(projectRoot, "assets/3d/FORMAL_ASSET_MANIFEST.json"), resolve(projectRoot, "assets/3d/FORMAL_VISUAL_IDENTITY_CONTRACT.json"), resolve(projectRoot, "assets/DAY1_RELEASE_ASSET_CONTRACT.json")];
    const files = [] as string[];
    const collect = (path: string): void => {
      if (statSync(path).isFile()) { if (extensions.has(extname(path))) files.push(path); return; }
      readdirSync(path).forEach((entry) => collect(join(path, entry)));
    };
    roots.forEach(collect);
    const active = files.map((path) => readFileSync(path, "utf8")).join("\n").toUpperCase();
    expect(active).not.toContain("WORLD PASSPORT OF THE HEART");
  });

  it("rejects technically plausible assets when any required identity check lacks PASS", () => {
    const assetId = "passport" as const;
    const checks = Object.fromEntries(FORMAL_VISUAL_IDENTITY_CONTRACT.assets[assetId].requiredVisualChecks.map((check) => [check, "PASS" as const]));
    expect(validateFormalVisualIdentityEvidence(assetId, { assetId, canonicalRevision: "M3.5B-REV2", result: "PASS", identityReady: true, checks })).toEqual([]);
    checks.exact_english_title = "FAIL";
    expect(validateFormalVisualIdentityEvidence(assetId, { assetId, canonicalRevision: "M3.5B-REV2", result: "PASS", identityReady: true, checks })).toContain("identity check not passed: exact_english_title");
  });
});
