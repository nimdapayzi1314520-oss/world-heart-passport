/** M2.1：全部激活Day 1场景均须提供唯一交互、出生点、过渡和可验证故事字段。 */
import { describe, expect, it } from "vitest";
import { listDay1Manifests } from "../src/game/scenes/SceneRegistry";
import { validateManifest } from "../src/game/scenes/SceneManifest";

describe("Day 1 scene manifests", () => {
  it("validates every active Day 1 manifest", () => {
    const manifests = listDay1Manifests();
    expect(manifests.map((manifest) => manifest.stage)).toEqual(["study", "harbor", "times_square", "hotel_lobby", "hotel_room"]);
    manifests.forEach((manifest) => {
      expect(validateManifest(manifest)).toEqual([]);
      expect(manifest.playerSpawn).toBeTruthy();
      expect(manifest.transitions.length).toBeGreaterThan(0);
      expect(Array.isArray(manifest.storyRequirements)).toBe(true);
    });
  });

  it("keeps Davis contextual and the room window optional", () => {
    const manifests = listDay1Manifests();
    const timesSquare = manifests.find((manifest) => manifest.stage === "times_square");
    const room = manifests.find((manifest) => manifest.stage === "hotel_room");
    expect(timesSquare?.triggerVolumes.find((trigger) => trigger.id === "davis_day1_first_encounter_trigger")?.mode).toBe("CONTEXTUAL");
    expect(room?.interactionNodes.find((interaction) => interaction.id === "exit")?.requiredStoryFlags).toEqual(["roomSettled"]);
    expect(room?.transitions.find((transition) => transition.targetStage === "complete")?.requiredStoryFlags).toEqual(["roomSettled"]);
  });
});
