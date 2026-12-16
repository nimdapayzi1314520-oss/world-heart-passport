import type { DayOnePlayableStage } from "./scenes/SceneManifest";

export type Day1ArtifactPolicyInput = {
  development: boolean;
  packagedArtifact: boolean;
  demo: boolean;
  stage: DayOnePlayableStage;
  lobbyReview: boolean;
};

export type Day1ArtifactPolicy = {
  localArtifactFeatures: boolean;
  requireFormalEnvironment: boolean;
  useLobbyDevCandidate: boolean;
};

/**
 * R2.1 delivery policy.
 *
 * Source development keeps its engineering fallback during normal play. The
 * packaged Day 1 artifact does not: Harbor and Times Square must load their
 * bundled READY GLBs even when the user starts from the title without ?demo.
 */
export const resolveDay1ArtifactPolicy = (input: Day1ArtifactPolicyInput): Day1ArtifactPolicy => {
  const localArtifactFeatures = input.development || input.packagedArtifact;
  return {
    localArtifactFeatures,
    requireFormalEnvironment: input.packagedArtifact || (input.development && input.demo),
    useLobbyDevCandidate: localArtifactFeatures && input.stage === "hotel_lobby" && !input.lobbyReview,
  };
};
