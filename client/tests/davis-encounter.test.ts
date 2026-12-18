/** R3：Davis首遇必须在广场呼吸段后由显式情境互动启动，且同一存档不会重放。 */
import { describe, expect, it } from "vitest";
import { DAVIS_CANONICAL_OPENING, DAVIS_TRIGGER_ID, hasExperiencedTimesSquare, shouldOfferDavisFirstEncounter } from "../src/game/DavisEncounter";

describe("Davis first encounter", () => {
  it("offers a contextual interaction only after the player experiences Times Square", () => {
    expect(hasExperiencedTimesSquare({ elapsedSeconds: 4.4, distanceFromSpawn: 3.1 })).toBe(false);
    expect(hasExperiencedTimesSquare({ elapsedSeconds: 4.5, distanceFromSpawn: 0 })).toBe(true);
    expect(hasExperiencedTimesSquare({ elapsedSeconds: 0, distanceFromSpawn: 3.2 })).toBe(true);
    expect(shouldOfferDavisFirstEncounter({ stage: "times_square", isInsideTrigger: true, metDavis: false, experiencedTimesSquare: false })).toBe(false);
    expect(shouldOfferDavisFirstEncounter({ stage: "times_square", isInsideTrigger: false, metDavis: false, experiencedTimesSquare: true })).toBe(false);
    expect(shouldOfferDavisFirstEncounter({ stage: "times_square", isInsideTrigger: true, metDavis: false, experiencedTimesSquare: true })).toBe(true);
    expect(shouldOfferDavisFirstEncounter({ stage: "times_square", isInsideTrigger: true, metDavis: true, experiencedTimesSquare: true })).toBe(false);
    expect(shouldOfferDavisFirstEncounter({ stage: "harbor", isInsideTrigger: true, metDavis: false, experiencedTimesSquare: true })).toBe(false);
    expect(DAVIS_TRIGGER_ID).toBe("davis_day1_first_encounter_trigger");
    expect(DAVIS_CANONICAL_OPENING).toBe("Sorry——你刚刚走进我的镜头了。");
  });
});
