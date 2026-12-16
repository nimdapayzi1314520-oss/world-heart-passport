import { describe, expect, it } from "vitest";
import { STAGE4F_LOBBY_REVIEW_URL, stage4FLobbyReviewRequested, stage4FLobbyReviewScenario } from "../src/game/Stage4FLobbyReview";

describe("Stage 4F Heartline Lobby candidate review isolation", () => {
  it("accepts the Lobby review query only in development", () => {
    expect(stage4FLobbyReviewRequested("?demo=hotel_lobby&stage4FReview=lobby", true)).toBe(true);
    expect(stage4FLobbyReviewRequested("?demo=hotel_lobby&stage4FReview=lobby", false)).toBe(false);
    expect(stage4FLobbyReviewRequested("?demo=hotel_lobby", true)).toBe(false);
    expect(stage4FLobbyReviewRequested("?stage4FReview=room", true)).toBe(false);
  });

  it("uses a candidate-only URL outside the formal runtime slot", () => {
    expect(STAGE4F_LOBBY_REVIEW_URL).toBe("/__stage4f__/heartline_lobby_candidate.glb");
    expect(STAGE4F_LOBBY_REVIEW_URL).not.toBe("/assets/3d/scenes/heartline_lobby.glb");
  });

  it("isolates deterministic interaction scenarios to the development review URL", () => {
    expect(stage4FLobbyReviewScenario("?stage4FReview=lobby&stage4FScenario=checkin", true)).toBe("checkin");
    expect(stage4FLobbyReviewScenario("?stage4FReview=lobby&stage4FScenario=elevator", true)).toBe("elevator");
    expect(stage4FLobbyReviewScenario("?formalInspector=1&stage4FScenario=checkin", true)).toBe("checkin");
    expect(stage4FLobbyReviewScenario("?stage4FScenario=elevator", true)).toBe("spawn");
    expect(stage4FLobbyReviewScenario("?stage4FReview=lobby&stage4FScenario=elevator", false)).toBe("spawn");
  });
});
