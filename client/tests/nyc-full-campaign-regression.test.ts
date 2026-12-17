import { describe, expect, it } from "vitest";
import { CAMPAIGN_STORAGE_KEY, CampaignProgress } from "../src/game/CampaignProgress";
import { nycPreviewPoints } from "../src/game/NYCPreviewProgress";
import { getCampaignChoice, getCampaignDay } from "../src/game/CampaignScript";

const options = {
  commit: { day21_lock: "day21_davis", day25_plan: "day25_joint", day27_exclusivity: "day27_confirm", day28_repeat: "day28_repair" },
  part: { day21_lock: "day21_davis", day25_plan: "day25_joint", day27_exclusivity: "day27_decline", day28_repeat: "day28_repair" },
  self: { day21_lock: "day21_solo", day25_plan: "day25_independent", day27_exclusivity: "day27_decline", day28_repeat: "day28_repair" },
} as const;

function memory() {
  const entries = new Map<string, string>();
  let writable = true;
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { if (!writable) throw new Error("storage full"); entries.set(key, value); },
    freeze: () => { writable = false; },
  };
}

describe("NYC 30-day persistent ending regressions", () => {
  it.each(["commit", "part", "self"] as const)("computes final_%s through the actual preview gates and round-trips every day", (branch) => {
    const storage = memory();
    const selected = options[branch] as Readonly<Record<string, string>>;
    for (let day=1; day<=30; day++) {
      const progress = new CampaignProgress(storage);
      expect(progress.day).toBe(day);
      expect(progress.ending).toBeNull();
      expect(progress.state.stamps).toEqual(Array.from({ length: day-1 }, (_, i) => `nyc_day${i+1}_stamp`));
      const choiceIds = getCampaignDay(day).choiceIds;
      const points = nycPreviewPoints(day);
      if (day>1) {
        expect(points).toHaveLength(3);
        expect(progress.finishPreviewDay().ok).toBe(false);
        if (choiceIds.length) {
          const id=choiceIds[0];
          expect(progress.recordPreviewChoice(id,getCampaignChoice(id).options[0].id).ok).toBe(false);
        }
        if (day<30) expect(progress.investigatePreview(nycPreviewPoints(day+1)[0]).ok).toBe(false);
        for(const point of points) expect(progress.investigatePreview(point).ok).toBe(true);
        expect(progress.investigatePreview(points[0]).ok).toBe(false);
        expect(new CampaignProgress(storage).previewInvestigations).toEqual(points);
        if (choiceIds.length) expect(progress.finishPreviewDay().ok).toBe(false);
      }
      if(branch==="self"&&day===25) expect(progress.recordPreviewChoice("day25_plan","day25_joint").ok).toBe(false);
      if(branch==="self"&&day===27) expect(progress.recordPreviewChoice("day27_exclusivity","day27_confirm").ok).toBe(false);
      for (const choiceId of choiceIds) {
        const choice = getCampaignChoice(choiceId);
        const option = selected[choiceId] ?? choice.options[0].id;
        expect(progress.recordPreviewChoice(choiceId, option)).toMatchObject({ ok: true });
        const alternative = choice.options.find(item => item.id !== option);
        if (alternative) expect(progress.recordPreviewChoice(choiceId, alternative.id).ok).toBe(false);
        const reopened = new CampaignProgress(storage);
        expect(reopened.state.choices[choiceId]).toBe(option);
      }
      const result = day===1 ? progress.advanceDay() : progress.finishPreviewDay();
      expect(result).toMatchObject({ ok:true, day:day+1, stamp:`nyc_day${day}_stamp` });
    }
    const final = new CampaignProgress(storage);
    expect(final.day).toBe(31);
    expect(final.ending).toBe(`final_${branch}`);
    expect(final.state.completedDays).toEqual(Array.from({ length:30 },(_,i)=>i+1));
    expect(new Set(final.state.stamps)).toHaveProperty("size", 30);
    expect(Object.keys(final.state.previewEvidence ?? {})).toHaveLength(29);
    expect(final.state.flags.includes("choose_davis_day21")).toBe(branch!=="self");
    expect(final.state.flags.includes("choose_solo_day21")).toBe(branch==="self");
    expect(final.state.flags.includes("joint_plan_day25")).toBe(branch!=="self");
    expect(final.state.flags.includes("exclusivity_confirmed_day27")).toBe(branch==="commit");
    expect(final.state.flags.includes("exclusivity_proposed_day27")).toBe(branch==="commit");
    const exact = storage.getItem(CAMPAIGN_STORAGE_KEY);
    expect(final.advanceDay()).toMatchObject({ ok:false, reason:"campaign_finished" });
    expect(final.recordChoice("day27_exclusivity","day27_confirm")).toMatchObject({ ok:false, reason:"campaign_finished" });
    expect(storage.getItem(CAMPAIGN_STORAGE_KEY)).toBe(exact);
  });

  it("preserves a saved Day 21 route if a later write is rejected", () => {
    const storage = memory();
    const progress = new CampaignProgress(storage);
    expect(progress.advanceDay().ok).toBe(true);
    while(progress.day<21) {
      for (const point of nycPreviewPoints(progress.day)) expect(progress.investigatePreview(point).ok).toBe(true);
      for (const id of getCampaignDay(progress.day).choiceIds) expect(progress.recordPreviewChoice(id,getCampaignChoice(id).options[0].id).ok).toBe(true);
      expect(progress.finishPreviewDay().ok).toBe(true);
    }
    for (const point of nycPreviewPoints(21)) expect(progress.investigatePreview(point).ok).toBe(true);
    storage.freeze();
    expect(progress.recordPreviewChoice("day21_lock","day21_davis")).toMatchObject({ok:false,reason:"存档未写入，请检查浏览器存储后再试"});
    expect(progress.state.choices.day21_lock).toBeUndefined();
    expect(new CampaignProgress(storage).state).toEqual(progress.state);
  });
});

