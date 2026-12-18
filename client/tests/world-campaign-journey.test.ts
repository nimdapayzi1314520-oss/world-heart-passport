import { describe, it, expect } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { DATE_SPOTS, unlockTravelCities } from "../client/src/v3/codex/WorldAtlas";
import { buildDayScenes, applyDayChoice } from "../client/src/v3/systems/DayScene";
import { syncUnlock, explorePlace } from "../client/src/v3/systems/FreeRoam";
import { beginDate, chooseDate } from "../client/src/v3/systems/Dates";
import { initialGameData, validateGameData } from "../client/src/v4/SaveSystem";
import { recordEarlyRelationship, currentLateScene, chooseLate, advanceStory } from "../client/src/v4/StoryFlow";

describe("nine-lead campaign progression", () => {
  it("explores the current city even when another lead was selected", () => {
    const data = initialGameData();
    const r = explorePlace({ ...data.free, cityId: "singapore_city", activeLeadId: "davis" }, 0, "observe");
    expect(r.place?.name).toBe("滨海花园空中步道");
    expect(r.state.stamps).toContain("新加坡 · 观察");
  });
  it.each([...NINE_LEADS.map(l => l.id), "solo"])("completes thirty-two days for %s with save and reload", (target) => {
    let data = initialGameData("旅人");
    for (let day = 1; day <= 22; day++) {
      for (const scene of buildDayScenes(day)) {
        const r = applyDayChoice(scene, 0, data.unlock, data.free);
        expect(r.ok).toBe(true);
        data = { ...data, free: r.freeRoam, unlock: syncUnlock(r.unlock, { stamps: [...r.freeRoam.stamps], affinity: { ...r.freeRoam.affinity } }),
          rel: recordEarlyRelationship(data.rel, scene, 0) };
      }
      const lead = NINE_LEADS.find(l => l.id === target);
      if (lead && data.unlock.completedMain.some(id => id.endsWith(`_${target}_m`))) {
        expect(unlockTravelCities(day).includes(lead.cityId)).toBe(true);
        // The map movement itself is tested separately; enter the visited city to exercise date eligibility.
        data = { ...data, free: { ...data.free, cityId: lead.cityId, timeOfDay: "morning", energy: 12 } };
        let date = beginDate(data, target, DATE_SPOTS[target][0]);
        expect(date.ok, date.message).toBe(true);
        date = chooseDate(data, date.session!, "invite");
        expect(date.ok, date.message).toBe(true);
        date = chooseDate(data, date.session!, "listen");
        expect(date.ok, date.message).toBe(true);
        data = { ...data, free: date.free, unlock: date.unlock, rel: date.rel };
      }
      const result = advanceStory(data);
      expect(result.ok, result.reason).toBe(true);
      data = { ...data, unlock: result.state, free: { ...data.free, day: result.state.currentDay } };
    }
    const select = (id: string) => {
      const scene = currentLateScene(data);
      expect(scene).toBeTruthy();
      const result = chooseLate(data, scene!.id, id);
      expect(result.ok, result.message).toBe(true);
      data = result.data;
    };
    select(target === "solo" ? "lock_single" : `lock_${target}`);
    if (target !== "solo") select("clear");
    for (let day = 24; day <= 32; day++) {
      const next = advanceStory(data);
      expect(next.ok, next.reason).toBe(true);
      data = { ...data, unlock: next.state, free: { ...data.free, day } };
      const restored = validateGameData(JSON.parse(JSON.stringify(data)));
      expect(restored.ok, restored.reason).toBe(true);
      data = restored.data;
      if (day === 32) select(target === "solo" ? "final_self" : `commit_${target}`);
      else { select(target === "solo" ? "route_single" : `route_${target}`); select(target === "solo" ? "record" : "clear"); }
    }
    expect(data.rel.endingId).toBe(target === "solo" ? "single_he" : "he");
  });
});
