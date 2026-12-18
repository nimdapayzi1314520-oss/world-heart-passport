import { describe, expect, it } from "vitest";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore";
import { STAGE4D_HARBOR_REVIEW_URL, stage4DHarborReviewRequested, stage4DHarborReviewScenario } from "../src/game/Stage4DHarborReview";

describe("Stage 4D Harbor candidate review isolation", () => {
  it("accepts the Harbor review query only in development", () => {
    expect(stage4DHarborReviewRequested("?demo=harbor&stage4DReview=harbor", true)).toBe(true);
    expect(stage4DHarborReviewRequested("?demo=harbor&stage4DReview=harbor", false)).toBe(false);
    expect(stage4DHarborReviewRequested("?demo=harbor", true)).toBe(false);
    expect(stage4DHarborReviewRequested("?stage4DReview=times_square", true)).toBe(false);
  });

  it("uses a candidate-only URL outside the formal runtime slot", () => {
    expect(STAGE4D_HARBOR_REVIEW_URL).toBe("/__stage4d__/new_york_harbor_day1_candidate.glb");
    expect(STAGE4D_HARBOR_REVIEW_URL).not.toBe("/assets/3d/scenes/new_york_harbor_day1.glb");
  });

  it("isolates deterministic interaction scenarios to the development review URL", () => {
    expect(stage4DHarborReviewScenario("?stage4DReview=harbor&stage4DScenario=harbor", true)).toBe("harbor");
    expect(stage4DHarborReviewScenario("?stage4DReview=harbor&stage4DScenario=midtown", true)).toBe("midtown");
    expect(stage4DHarborReviewScenario("?formalInspector=1&stage4DScenario=harbor", true)).toBe("harbor");
    expect(stage4DHarborReviewScenario("?stage4DScenario=midtown", true)).toBe("spawn");
    expect(stage4DHarborReviewScenario("?stage4DReview=harbor&stage4DScenario=midtown", false)).toBe("spawn");
  });

  it("registers the GLSL PBR shaders required by formal glTF materials", () => {
    expect(ShaderStore.ShadersStore.pbrVertexShader).toBeTruthy();
    expect(ShaderStore.ShadersStore.pbrPixelShader).toBeTruthy();
    expect(ShaderStore.ShadersStore.postprocessVertexShader).toBeTruthy();
    expect(ShaderStore.ShadersStore.rgbdDecodePixelShader).toBeTruthy();
  });
});
