/** M3.5B-REV2：品牌名称、色彩和唯一徽记只从机器可读母版清单进入 active runtime。 */
import rawIdentity from "../../../CANONICAL_BRAND_ASSETS.json";

export type CanonicalBrandIdentity = {
  canonicalId: string;
  sourcePath: string;
  runtimeMirrorPath: string;
  derivativePaths: string[];
  canonicalTitleZh: "世界心动护照";
  canonicalTitleEn: "WORLD HEART PASSPORT";
  primaryColor: "#0D1B2A";
  accentColor: "#C8A46B";
  supportingBurgundy: "#6B1D2A";
  supportingCharcoal: "#1A1A1A";
  viewBox: "0 0 256 256";
  aspectRatio: "1:1";
  hashAlgorithm: "sha256";
  hash: string;
  status: "CANONICAL_LOCKED";
  authority: "M3.5B-REV2";
  forbiddenTitleVariants: string[];
};

export const CANONICAL_BRAND = rawIdentity as CanonicalBrandIdentity;
export const CANONICAL_EMBLEM_URL = "/assets/brand/world-heart-passport-emblem.svg";
export const CANONICAL_PASSPORT_TITLE_DECAL_URL = "/assets/brand/world-heart-passport-title-decal.svg";
export const CANONICAL_TITLE_ZH = CANONICAL_BRAND.canonicalTitleZh;
export const CANONICAL_TITLE_EN = CANONICAL_BRAND.canonicalTitleEn;
