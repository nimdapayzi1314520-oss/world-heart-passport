import { describe, expect, it } from "vitest";
import { cameraProfileForStage } from "../src/game/CameraProfile";
import { STAGE4E_STUDY_REVIEW_URL, stage4EStudyReviewRequested, stage4EStudyReviewScenario } from "../src/game/Stage4EStudyReview";

describe("Stage 4E Study candidate review isolation", () => {
  it("accepts the Study review query only in development", () => {
    expect(stage4EStudyReviewRequested("?demo=study&stage4EReview=study", true)).toBe(true);
    expect(stage4EStudyReviewRequested("?demo=study&stage4EReview=study", false)).toBe(false);
    expect(stage4EStudyReviewRequested("?demo=study", true)).toBe(false);
  });

  it("uses a candidate-only URL outside the formal runtime slot", () => {
    expect(STAGE4E_STUDY_REVIEW_URL).toBe("/__stage4e__/butler_study_candidate.glb");
    expect(STAGE4E_STUDY_REVIEW_URL).not.toBe("/assets/3d/scenes/butler_study.glb");
  });

  it("isolates deterministic Study scenarios to the review surface", () => {
    expect(stage4EStudyReviewScenario("?stage4EReview=study&stage4EScenario=passport", true)).toBe("passport");
    expect(stage4EStudyReviewScenario("?stage4EReview=study&stage4EScenario=globe", true)).toBe("globe");
    expect(stage4EStudyReviewScenario("?formalInspector=1&stage4EScenario=passport", true)).toBe("passport");
    expect(stage4EStudyReviewScenario("?stage4EScenario=globe", true)).toBe("spawn");
    expect(stage4EStudyReviewScenario("?stage4EReview=study&stage4EScenario=globe", false)).toBe("spawn");
  });

  it("uses an indoor orbit that remains in front of the Study south wall", () => {
    expect(cameraProfileForStage("study")).toMatchObject({ radius: 6.2, lowerRadiusLimit: 4.5, upperRadiusLimit: 7.5 });
    expect(4.7 + cameraProfileForStage("study").upperRadiusLimit).toBeLessThan(13.02);
    expect(cameraProfileForStage("times_square")).toMatchObject({ radius: 10.5, lowerRadiusLimit: 7, upperRadiusLimit: 14 });
  });
});
