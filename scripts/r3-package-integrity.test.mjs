import test from "node:test";
import assert from "node:assert/strict";
import { validateCandidateManifest, validateFormalInventory, validatePackageGitState } from "./lib/r3-package-integrity.mjs";

const outfits = ["travel_denim", "smart_casual", "street_layer"];
const candidates = [
  ...["short_clean", "side_part"].flatMap((hair) => outfits.map((outfit) => ({ gender: "male", hair, outfit }))),
  ...["soft_bob", "tied_back"].flatMap((hair) => outfits.map((outfit) => ({ gender: "female", hair, outfit }))),
].map(({ gender, hair, outfit }) => ({
  id: `${gender}-${hair}-${outfit}`,
  assetStatus: "DEV_REVIEW_CANDIDATE",
  formalAssetReady: false,
  bytes: 1,
  sha256: "a".repeat(64),
  faceVariants: ["face_a", "face_b"],
  requiredAnimations: ["Idle", "Walk", "Run", "Interact", "Dialogue"],
}));

test("R3 package keeps the truthful 23/14/9 formal inventory", () => {
  const assets = [
    ...Array.from({ length: 14 }, (_, index) => ({ id: `ready-${index}`, deliveryStatus: "READY" })),
    ...Array.from({ length: 9 }, (_, index) => ({ id: `missing-${index}`, deliveryStatus: "MISSING" })),
  ];
  assert.deepEqual(validateFormalInventory({ assets }).total, 23);
  assert.throws(() => validateFormalInventory({ assets: assets.slice(1) }), /TOTAL=23/);
});

test("R3 package accepts only the complete non-formal candidate matrix", () => {
  assert.equal(validateCandidateManifest({ schemaVersion: 1, assets: candidates }).length, 12);
  assert.throws(
    () => validateCandidateManifest({ schemaVersion: 1, assets: candidates.map((asset, index) => index === 0 ? { ...asset, formalAssetReady: true } : asset) }),
    /incorrectly promoted/,
  );
});

test("R3 package requires a clean checkout at the pushed branch HEAD", () => {
  const head = "b".repeat(40);
  assert.equal(validatePackageGitState({ branch: "codex/nyc-day1-product-alignment-r2", expectedBranch: "codex/nyc-day1-product-alignment-r2", head, remoteHead: head, dirty: "" }), head);
  assert.throws(() => validatePackageGitState({ branch: "wrong", expectedBranch: "expected", head, remoteHead: head, dirty: "" }), /expected/);
  assert.throws(() => validatePackageGitState({ branch: "expected", expectedBranch: "expected", head, remoteHead: "c".repeat(40), dirty: "" }), /does not match/);
  assert.throws(() => validatePackageGitState({ branch: "expected", expectedBranch: "expected", head, remoteHead: head, dirty: " M file" }), /commit and push/);
});
