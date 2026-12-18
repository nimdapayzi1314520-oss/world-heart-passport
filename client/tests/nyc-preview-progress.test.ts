import { describe, expect, it } from "vitest";
import { CAMPAIGN_STORAGE_KEY, CampaignProgress, validateCampaignSnapshot } from "../src/game/CampaignProgress";
import { NYC_PREVIEW_POINTS } from "../src/game/NYCPreviewProgress";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (id: string) => m.get(id) ?? null, setItem: (id: string, value: string) => void m.set(id, value) };
}

describe("NYC Day 2–3 preview checkpoint", () => {
  it("preserves legacy Day 1 stamps and reloads clues, consent, and three final stamps", () => {
    const storage = memory();
    const day1 = new CampaignProgress(storage);
    day1.advanceDay();
    expect(JSON.parse(storage.getItem(CAMPAIGN_STORAGE_KEY)!)).not.toHaveProperty("previewEvidence");
    const day2 = new CampaignProgress(storage);
    expect(day2.finishPreviewDay().ok).toBe(false);
    expect(day2.investigatePreview("screening_projection").ok).toBe(false);
    for (const id of NYC_PREVIEW_POINTS[2]) expect(day2.investigatePreview(id).ok).toBe(true);
    expect(day2.investigatePreview(NYC_PREVIEW_POINTS[2][0]).ok).toBe(false);
    expect(day2.finishPreviewDay().day).toBe(3);
    const day3 = new CampaignProgress(storage);
    expect(day3.previewInvestigations).toEqual([]);
    for (const id of NYC_PREVIEW_POINTS[3]) expect(day3.investigatePreview(id).ok).toBe(true);
    expect(day3.finishPreviewDay().ok).toBe(false);
    expect(day3.recordChoice("day3_consent", "day3_defer").ok).toBe(true);
    expect(day3.finishPreviewDay().day).toBe(4);
    const resumed = new CampaignProgress(storage);
    expect(resumed.state.completedDays).toEqual([1, 2, 3]);
    expect(resumed.state.stamps).toEqual(["nyc_day1_stamp","nyc_day2_stamp","nyc_day3_stamp"]);
    expect(resumed.state.choices.day3_consent).toBe("day3_defer");
    expect(resumed.state.flags).not.toContain("consent_conflict_day3");
    expect(resumed.finishPreviewDay().ok).toBe(false);
    expect(validateCampaignSnapshot({ ...resumed.state, previewEvidence: { 3: ["forged"] } })).toBe(false);
  });

  it("does not advance or mark a clue saved if its write fails", () => {
    const { getItem, setItem } = memory();
    let allow = true;
    const campaign = new CampaignProgress({ getItem, setItem: (k, v) => { if (!allow) throw new Error("full"); setItem(k, v); } });
    campaign.advanceDay();
    allow = false;
    expect(campaign.investigatePreview(NYC_PREVIEW_POINTS[2][0]).ok).toBe(false);
    expect(campaign.previewInvestigations).toHaveLength(0);
    allow = true;
    for (const id of NYC_PREVIEW_POINTS[2]) campaign.investigatePreview(id);
    allow = false;
    expect(campaign.finishPreviewDay().ok).toBe(false);
    expect(campaign.day).toBe(2);
    expect(campaign.state.stamps).toHaveLength(1);
  });
});
