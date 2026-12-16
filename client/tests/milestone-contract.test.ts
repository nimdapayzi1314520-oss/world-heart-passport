/** M3.4：运行时里程碑和活动场景清单版本必须唯一。 */
import { describe, expect, it } from "vitest";
import { ACTIVE_MILESTONE } from "../src/game/MilestoneContract";
import { listDay1Manifests } from "../src/game/scenes/SceneRegistry";

describe("active milestone contract", () => {
  it("normalizes every active Day 1 manifest to M3.4", () => {
    expect(ACTIVE_MILESTONE).toBe("M3.4_VISUAL_CONVERGENCE");
    expect(listDay1Manifests().every((manifest) => manifest.version === ACTIVE_MILESTONE)).toBe(true);
  });
});
