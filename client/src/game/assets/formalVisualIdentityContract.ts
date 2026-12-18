/** M3.5B-REV2：技术有效不等于视觉身份有效；正式 intake 必须独立提供身份验收证据。 */
import rawContract from "../../../../assets/3d/FORMAL_VISUAL_IDENTITY_CONTRACT.json";

export type FormalVisualIdentityAssetId = keyof typeof rawContract.assets;
export type FormalVisualIdentityEvidence = {
  assetId: FormalVisualIdentityAssetId;
  canonicalRevision: "M3.5B-REV2";
  result: "PASS" | "FORMAL_VISUAL_IDENTITY_FAIL" | "BLOCKED";
  identityReady: boolean;
  checks: Record<string, "PASS" | "FAIL" | "BLOCKED">;
};

export const FORMAL_VISUAL_IDENTITY_CONTRACT = rawContract;

export const validateFormalVisualIdentityEvidence = (
  assetId: FormalVisualIdentityAssetId,
  evidence: FormalVisualIdentityEvidence,
): string[] => {
  const errors: string[] = [];
  const contract = FORMAL_VISUAL_IDENTITY_CONTRACT.assets[assetId];
  if (evidence.assetId !== assetId) errors.push("identity evidence assetId mismatch");
  if (evidence.canonicalRevision !== FORMAL_VISUAL_IDENTITY_CONTRACT.version) errors.push("identity evidence canonical revision mismatch");
  for (const check of contract.requiredVisualChecks) {
    if (evidence.checks[check] !== "PASS") errors.push(`identity check not passed: ${check}`);
  }
  if (evidence.result !== "PASS" || !evidence.identityReady) errors.push(FORMAL_VISUAL_IDENTITY_CONTRACT.rejectionState);
  return errors;
};
