import { describe, expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { applyDayChoice, buildDayScenes } from "../client/src/v3/systems/DayScene";
import { syncUnlock } from "../client/src/v3/systems/FreeRoam";
import { adjustRelation } from "../client/src/v3/systems/Relationship";
import { initialGameData, validateGameData } from "../client/src/v4/SaveSystem";
import { advanceStory, chooseLate, currentLateScene, lateDayDone, recordEarlyRelationship } from "../client/src/v4/StoryFlow";

function start(day: number, stamps = 6) {
  const data = initialGameData();
  return { ...data, unlock: { ...data.unlock, currentDay: day, stamps: Array.from({ length: stamps }, (_, i) => `stamp_${i}`) } };
}
describe("V4 connected late story", () => {
  it("enters Day 23 without requiring an action from the future, but requires stamps", () => {
    expect(advanceStory({ ...start(22, 5), unlock: { ...start(22, 5).unlock, completedMain: buildDayScenes(22).map(scene => scene.id) } }).ok).toBe(false);
    const d = start(22);
    const complete = { ...d, unlock: { ...d.unlock, completedMain: buildDayScenes(22).map(scene => scene.id) } };
    expect(advanceStory(complete).state.currentDay).toBe(23);
  });

  it.each([...NINE_LEADS.map(l => l.id), "solo"])("reaches Day 32 via %s, including save/resume and duplicate protection", (leadId) => {
    let d = start(23);
    const lead = NINE_LEADS.find(l => l.id === leadId);
    if (lead) for (const flag of lead.keyFlags.positive) {
      d = { ...d, rel: adjustRelation(d.rel, leadId, { positiveFlag: flag, affinity: 23, trust: 23 }) };
    }
    const choose = (choiceId: string) => {
      const active = currentLateScene(d);
      expect(active).not.toBeNull();
      const r = chooseLate(d, active!.id, choiceId);
      expect(r.ok, r.message).toBe(true);
      d = r.data;
    };
    choose(lead ? `lock_${leadId}` : "lock_single");
    if (lead) {
      expect(advanceStory(d).ok).toBe(false);
      choose("clear");
    }
    for (let day = 24; day < 32; day++) {
      const next = advanceStory(d);
      expect(next.state.currentDay).toBe(day);
      d = { ...d, unlock: next.state, free: { ...d.free, day } };
      expect(advanceStory(d).ok).toBe(false);
      choose(lead ? `route_${leadId}` : "route_single");
      const saved = validateGameData(JSON.parse(JSON.stringify(d)));
      expect(saved.ok).toBe(true);
      d = saved.data!;
      const detail = currentLateScene(d);
      expect(detail?.text).toBeTruthy();
      choose(lead ? "clear" : "record");
      expect(lateDayDone(d.unlock)).toBe(true);
      expect(chooseLate(d, detail!.id, lead ? "clear" : "record").ok).toBe(false);
    }
    d = { ...d, unlock: advanceStory(d).state };
    expect(d.unlock.currentDay).toBe(32);
    choose(lead ? `commit_${leadId}` : "final_self");
    expect(d.rel.endingId).toBe(lead ? "he" : "single_he");
    expect(currentLateScene(d)?.choices).toEqual([]);
  });

  it("advances an unseeded new traveler's positive Day 1–22 choices to the Day 23 lock scene", () => {
    let d = initialGameData();
    for (let day = 1; day <= 22; day++) {
      expect(d.unlock.currentDay).toBe(day);
      for (const scene of buildDayScenes(day)) {
        const r = applyDayChoice(scene, 0, d.unlock, d.free);
        expect(r.ok).toBe(true);
        d = { ...d, free: r.freeRoam, unlock: syncUnlock(r.unlock, { stamps: [...r.freeRoam.stamps], affinity: { ...r.freeRoam.affinity } }),
          rel: recordEarlyRelationship(d.rel, scene, 0) };
      }
      const next = advanceStory(d);
      expect(next.ok, next.reason).toBe(true);
      d = { ...d, unlock: next.state, free: { ...d.free, day: next.state.currentDay } };
    }
    expect(currentLateScene(d)?.id).toBe("nine_day23_lock");
    expect(d.unlock.stamps.length).toBeGreaterThanOrEqual(6);
  });

  it("writes early choices to the same relationship ledger used for route locking", () => {
    const d = initialGameData();
    const scene = buildDayScenes(1)[0];
    const lead = recordEarlyRelationship(d.rel, scene, 0).leads[scene.leadId];
    expect(lead).toMatchObject({ affinity: 6, trust: 6 });
    expect(lead.positiveFlags).toHaveLength(1);
  });
});
