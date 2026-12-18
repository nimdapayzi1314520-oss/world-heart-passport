/**
 * 30 天剧情推进系统的真实行为测试。
 * 用内存 Storage 替身，验证推进、选择约束、印章、好感度、结局与损坏存档恢复。
 */
import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_RECOVERY_KEY, CAMPAIGN_SAVE_VERSION, CAMPAIGN_STORAGE_KEY,
  CampaignProgress, createCampaignSnapshot, deriveEnding, validateCampaignSnapshot,
} from "../src/game/CampaignProgress";
import { CAMPAIGN_CHOICES, CAMPAIGN_SCRIPT, getCampaignDay, validateCampaignScript } from "../src/game/CampaignScript";

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
};

const answer = (progress: CampaignProgress, dayId: number, optionId?: (choiceId: string) => string) => {
  const day = getCampaignDay(dayId);
  for (const choiceId of day.choiceIds) {
    const id = optionId ? optionId(choiceId) : CAMPAIGN_CHOICES.find((c) => c.id === choiceId)!.options[0].id;
    expect(progress.recordChoice(choiceId, id).ok, `record ${choiceId}`).toBe(true);
  }
};

describe("campaign script contract (from docs/NYC_30_DAY_GAME_OUTLINE.md)", () => {
  it("is a valid 30-day contract with outline locations and themes", () => {
    expect(validateCampaignScript()).toEqual([]);
    expect(CAMPAIGN_SCRIPT).toHaveLength(30);
    expect(CAMPAIGN_SCRIPT[0]).toMatchObject({ dayId: 1, location: "时代广场 · 百老汇侧街", theme: "第一次认出彼此", releaseState: "playable" });
    expect(CAMPAIGN_SCRIPT[29]).toMatchObject({ dayId: 30, location: "纽约港 · 清晨返程区", theme: "把下一段留给生活本身", releaseState: "planned" });
    expect(CAMPAIGN_SCRIPT.filter((d) => d.releaseState === "playable")).toHaveLength(1);
  });

  it("links every outline choice to its own day", () => {
    expect(CAMPAIGN_CHOICES.map((c) => c.dayId)).toEqual([3, 7, 19, 21, 25, 27, 28]);
    for (const choice of CAMPAIGN_CHOICES) expect(getCampaignDay(choice.dayId).choiceIds).toContain(choice.id);
  });
});

describe("campaign progress state machine", () => {
  it("cannot advance before answering the current day's choices", () => {
    const p = new CampaignProgress(memoryStorage());
    const day3 = new CampaignProgress(memoryStorage());
    expect(day3.advanceDay()).toEqual({ ok: true, day: 2, stamp: "nyc_day1_stamp" });
    // 直接推进到第 3 天后再验证必答选择拦截
    const p3 = new CampaignProgress(memoryStorage());
    for (let d = 1; d <= 2; d++) { answer(p3, d); expect(p3.advanceDay().ok).toBe(true); }
    expect(p3.day).toBe(3);
    expect(p3.advanceDay()).toMatchObject({ ok: false, reason: "unanswered_choices:day3_consent" });
    expect(p.day).toBe(1);
  });

  it("refuses out-of-day, duplicate and unknown choices", () => {
    const p = new CampaignProgress(memoryStorage());
    expect(p.recordChoice("day3_consent", "day3_uphold_consent")).toMatchObject({ ok: false, reason: "choice_not_on_current_day" });
    expect(p.recordChoice("nope", "x")).toMatchObject({ ok: false, reason: "unknown_choice" });
    expect(p.recordChoice("day1_nonexistent" as string, "x")).toMatchObject({ ok: false, reason: "unknown_choice" });
    const p3 = new CampaignProgress(memoryStorage());
    for (let d = 1; d <= 2; d++) { answer(p3, d); p3.advanceDay(); }
    expect(p3.recordChoice("day3_consent", "bad_option")).toMatchObject({ ok: false, reason: "unknown_option" });
    expect(p3.recordChoice("day3_consent", "day3_uphold_consent").ok).toBe(true);
    expect(p3.recordChoice("day3_consent", "day3_defer")).toMatchObject({ ok: false, reason: "choice_already_recorded" });
  });

  it("writes only the chosen flags and derives affinity from real choices", () => {
    const p = new CampaignProgress(memoryStorage());
    for (let d = 1; d <= 2; d++) { answer(p, d); p.advanceDay(); }
    p.recordChoice("day3_consent", "day3_defer");
    expect(p.auditTrail().flags).toEqual([]);
    expect(p.affinity).toBe(0);
    const p2 = new CampaignProgress(memoryStorage());
    for (let d = 1; d <= 2; d++) { answer(p2, d); p2.advanceDay(); }
    p2.recordChoice("day3_consent", "day3_uphold_consent");
    expect(p2.auditTrail().flags).toContain("consent_conflict_day3");
    expect(p2.affinity).toBe(8);
  });

  it("never writes joint_plan on the solo route (outline rule)", () => {
    const p = new CampaignProgress(memoryStorage());
    for (let d = 1; d < 21; d++) { answer(p, d); p.advanceDay(); }
    expect(p.day).toBe(21);
    expect(p.recordChoice("day21_lock", "day21_solo").ok).toBe(true);
    expect(p.auditTrail().flags).toContain("choose_solo_day21");
    expect(p.advanceDay().ok).toBe(true);
    for (let d = 22; d < 25; d++) { answer(p, d); expect(p.advanceDay().ok).toBe(true); }
    expect(p.day).toBe(25);
    const before = p.affinity;
    p.recordChoice("day25_plan", "day25_joint");
    expect(p.auditTrail().flags).not.toContain("joint_plan_day25");
    expect(p.affinity).toBe(before); // 独行路线不产生共同计划的关系增益
  });

  it("records exclusivity only on explicit confirmation", () => {
    const p = new CampaignProgress(memoryStorage());
    for (let d = 1; d < 27; d++) { answer(p, d); p.advanceDay(); }
    p.recordChoice("day27_exclusivity", "day27_defer");
    expect(p.auditTrail().flags).not.toContain("exclusivity_confirmed_day27");
    expect(p.auditTrail().flags).toContain("exclusivity_declined_day27");
  });

  it("runs all 30 days, stamps each day and triggers the solo ending", () => {
    const p = new CampaignProgress(memoryStorage());
    for (let d = 1; d <= 30; d++) {
      expect(p.day).toBe(d);
      answer(p, d, (choiceId) => choiceId === "day21_lock" ? "day21_solo" : CAMPAIGN_CHOICES.find((c) => c.id === choiceId)!.options[0].id);
      const result = p.advanceDay();
      expect(result.ok).toBe(true);
      expect(result.stamp).toBe(`nyc_day${d}_stamp`);
    }
    const trail = p.auditTrail();
    expect(trail.stamps).toHaveLength(30);
    expect(trail.day).toBe(31);
    expect(trail.endingId).toBe("final_self");
    expect(p.isComplete).toBe(true);
    expect(p.advanceDay()).toMatchObject({ ok: false, reason: "campaign_finished" });
  });

  it("triggers final_commit only with Davis + plan + explicit confirmation + repair", () => {
    const good = ["choose_davis_day21", "joint_plan_day25", "exclusivity_proposed_day27", "exclusivity_confirmed_day27", "repair_day28"] as const;
    expect(deriveEnding(good)).toBe("final_commit");
    expect(deriveEnding(["choose_davis_day21", "joint_plan_day25", "exclusivity_proposed_day27", "exclusivity_confirmed_day27", "avoid_day28"])).toBe("final_part");
    expect(deriveEnding(["choose_davis_day21"])).toBe("final_part");
    expect(deriveEnding(["choose_solo_day21"])).toBe("final_self");
  });
});

describe("campaign save / load / recovery", () => {
  it("round-trips a real playthrough through storage", () => {
    const storage = memoryStorage();
    const p = new CampaignProgress(storage);
    for (let d = 1; d <= 3; d++) { answer(p, d); p.advanceDay(); }
    const reloaded = new CampaignProgress(storage);
    expect(reloaded.loadResult.source).toBe("CURRENT");
    expect(reloaded.day).toBe(4);
    expect(reloaded.auditTrail()).toEqual(p.auditTrail());
    expect(validateCampaignSnapshot(JSON.parse(storage.getItem(CAMPAIGN_STORAGE_KEY)!))).toBe(true);
    expect(JSON.parse(storage.getItem(CAMPAIGN_STORAGE_KEY)!).version).toBe(CAMPAIGN_SAVE_VERSION);
  });

  it("keeps a recovery copy and restarts cleanly on corrupted data", () => {
    const storage = memoryStorage();
    storage.setItem(CAMPAIGN_STORAGE_KEY, "{not json");
    const p = new CampaignProgress(storage);
    expect(p.loadResult.source).toBe("RECOVERED");
    expect(p.day).toBe(1);
    expect(storage.getItem(CAMPAIGN_RECOVERY_KEY)).toBe("{not json");
  });

  it("rejects snapshots with forged stamps", () => {
    const snapshot = createCampaignSnapshot();
    snapshot.stamps.push("forged_stamp");
    expect(validateCampaignSnapshot(snapshot)).toBe(false);
    expect(validateCampaignSnapshot(null)).toBe(false);
    expect(validateCampaignSnapshot({ ...createCampaignSnapshot(), currentDay: 99 })).toBe(false);
  });
});
