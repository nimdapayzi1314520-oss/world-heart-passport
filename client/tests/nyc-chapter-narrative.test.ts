import { describe, expect, it } from "vitest";
import { getNYCChapterNarrative } from "../src/game/NYCChapterNarrative";
import { getCampaignDay } from "../src/game/CampaignScript";

describe("NYC authored chapter narrative", () => {
  it("covers all 27 authored days with distinct investigations and canonical locations", () => {
    const written = new Set<string>();
    for (let day = 4; day <= 30; day++) {
      const n = getNYCChapterNarrative(day)!;
      expect(n.title).toBe(getCampaignDay(day).location);
      expect(n.intro).not.toBe(n.followUp);
      expect(n.points.map(p => p.id)).toEqual([1, 2, 3].map(i => `nyc_${day}_${i}`));
      for (const p of n.points) {
        expect(p.title.length).toBeGreaterThan(1);
        expect(p.detail.length).toBeGreaterThan(10);
        written.add(p.detail);
      }
    }
    expect(written.size).toBe(81);
    expect(getNYCChapterNarrative(3)).toBeUndefined();
    expect(getNYCChapterNarrative(31)).toBeUndefined();
  });

  it("preserves evidence IDs while distinguishing Davis and solo, ignoring incompatible flags", () => {
    for (let day = 22; day <= 30; day++) {
      const davis = getNYCChapterNarrative(day, ["choose_davis_day21"])!;
      const solo = getNYCChapterNarrative(day, ["choose_solo_day21", "joint_plan_day25", "exclusivity_confirmed_day27", "repair_day28"])!;
      expect(solo.points.map(p => p.id)).toEqual(davis.points.map(p => p.id));
      expect(solo.points.map(p => p.detail)).not.toEqual(davis.points.map(p => p.detail));
      expect(solo.followUp).toBe(getNYCChapterNarrative(day, [], { day21_lock: "day21_solo" })?.followUp);
    }
  });

  it("reflects only recorded earlier consent, honesty, and boundaries", () => {
    for (const [day, flag] of [[4, "consent_conflict_day3"], [8, "honest_expression_day7"], [20, "private_image_boundary_day19"]] as const) {
      expect(getNYCChapterNarrative(day, [flag])?.intro).not.toBe(getNYCChapterNarrative(day)?.intro);
    }
    expect(getNYCChapterNarrative(28, ["repair_day28"])?.followUp).not.toBe(getNYCChapterNarrative(28, ["avoid_day28"])?.followUp);
  });
});
