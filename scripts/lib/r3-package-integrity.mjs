const REQUIRED_ANIMATIONS = ["Dialogue", "Idle", "Interact", "Run", "Walk"];
const EXPECTED_CANDIDATES = [
  ...["short_clean", "side_part"].flatMap((hair) =>
    ["travel_denim", "smart_casual", "street_layer"].map((outfit) => `male-${hair}-${outfit}`),
  ),
  ...["soft_bob", "tied_back"].flatMap((hair) =>
    ["travel_denim", "smart_casual", "street_layer"].map((outfit) => `female-${hair}-${outfit}`),
  ),
].sort();

const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

export const validateFormalInventory = (manifest) => {
  expect(Array.isArray(manifest?.assets), "formal asset manifest has no assets array");
  const ready = manifest.assets.filter((asset) => asset.deliveryStatus === "READY");
  const missing = manifest.assets.filter((asset) => asset.deliveryStatus === "MISSING");
  expect(manifest.assets.length === 23, `expected formal TOTAL=23, found ${manifest.assets.length}`);
  expect(ready.length === 14, `expected formal READY=14, found ${ready.length}`);
  expect(missing.length === 9, `expected formal MISSING=9, found ${missing.length}`);
  return { total: manifest.assets.length, ready, missing };
};

export const validateCandidateManifest = (manifest) => {
  expect(manifest?.schemaVersion === 1, "unsupported R3 player candidate manifest schema");
  expect(Array.isArray(manifest?.assets), "R3 player candidate manifest has no assets array");
  expect(manifest.assets.length === 12, `expected 12 R3 player candidates, found ${manifest.assets.length}`);
  const ids = manifest.assets.map((asset) => asset.id).sort();
  expect(JSON.stringify(ids) === JSON.stringify(EXPECTED_CANDIDATES), "R3 player candidate matrix is incomplete or unexpected");
  for (const asset of manifest.assets) {
    expect(asset.assetStatus === "DEV_REVIEW_CANDIDATE", `${asset.id} is not a DEV_REVIEW_CANDIDATE`);
    expect(asset.formalAssetReady === false, `${asset.id} was incorrectly promoted to formal`);
    expect(Number.isInteger(asset.bytes) && asset.bytes > 0, `${asset.id} has an invalid byte count`);
    expect(/^[a-f0-9]{64}$/.test(asset.sha256), `${asset.id} has an invalid SHA-256`);
    expect(Array.isArray(asset.faceVariants) && asset.faceVariants.includes("face_a") && asset.faceVariants.includes("face_b"), `${asset.id} is missing face variants`);
    const animations = [...(asset.requiredAnimations ?? [])].sort();
    expect(JSON.stringify(animations) === JSON.stringify(REQUIRED_ANIMATIONS), `${asset.id} has an invalid animation contract`);
  }
  return manifest.assets;
};

export const validatePackageGitState = ({ branch, expectedBranch, head, remoteHead, dirty }) => {
  expect(branch === expectedBranch, `package must be built from ${expectedBranch}, found ${branch}`);
  expect(/^[a-f0-9]{40}$/.test(head), `invalid local HEAD: ${head}`);
  expect(head === remoteHead, `local HEAD ${head} does not match pushed origin HEAD ${remoteHead}`);
  expect(dirty.trim() === "", "tracked or untracked source changes remain; commit and push before packaging");
  return head;
};
