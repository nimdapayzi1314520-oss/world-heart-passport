import { describe, expect, it } from "vitest";
import {
  CITIES, exploreDataForCity, npcsForCity, unlockTravelCities, venuesForCity,
} from "../client/src/v3/codex/WorldAtlas";
import {
  enterVenue, explorePlace, fastTravel, initialFreeRoamState, syncUnlock,
  talkToNpc, triggerRandomEvent, validateFreeRoamState,
} from "../client/src/v3/systems/FreeRoam";
import { initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";

describe("逐章城市旅行与场所互动", () => {
  it("首访按主线时间表开放，旧存档保留真实解锁", () => {
    expect(unlockTravelCities(2)).toEqual(["new_york"]);
    expect(unlockTravelCities(3)).toEqual(["new_york", "vancouver"]);
    expect(unlockTravelCities(14)).toContain("dublin");
    expect(unlockTravelCities(14)).toContain("barcelona");
    expect(unlockTravelCities(17)).not.toContain("singapore_city");
    expect(unlockTravelCities(18)).toHaveLength(10);
    expect(unlockTravelCities(1, ["东京 · 观察"], ["geneva", "unknown"])).toEqual(["new_york", "tokyo", "geneva"]);
  });

  it.each(CITIES.filter((city) => city.id !== "new_york"))("$nameZh 每处场所均能进入并真实交谈和读档", ({ id }) => {
    const travel = fastTravel(initialFreeRoamState(), id, unlockTravelCities(18));
    expect(travel.ok).toBe(true);
    expect(travel.state.funds).toBe(105);
    const venues = venuesForCity(id);
    const npcs = npcsForCity(id);
    expect(venues).toHaveLength(3);
    expect(npcs).toHaveLength(3);
    expect(venues.map((venue) => venue.name)).toEqual(exploreDataForCity(id)?.places.map((place) => place.name));
    for (const venue of venues) {
      const starting = { ...travel.state, timeOfDay: venue.openHours[0] };
      const npc = npcs.find((entry) => entry.venueId === venue.id)!;
      expect(talkToNpc(starting, npc.id).ok).toBe(false);
      const entered = enterVenue(starting, venue.id);
      expect(entered.ok).toBe(true);
      expect(entered.state.visitedVenues).toContain(venue.id);
      const replied = talkToNpc(entered.state, npc.id);
      expect(replied.ok).toBe(true);
      expect(replied.message).toContain(npc.line);
      expect(replied.state.npcTalks).toContain(npc.id);
      if (npc.leadId) {
        expect(syncUnlock(initialUnlockState(), replied.unlockDelta).affinity[npc.leadId]).toBe(2);
        expect(talkToNpc(replied.state, npc.id).state.affinity[npc.leadId]).toBe(2);
      }
      expect(validateFreeRoamState(replied.state).state).toEqual(replied.state);
    }
  });

  it("拒绝跨城进入与不符时段的来访；不把纽约随机事件发到东京", () => {
    const tokyo = fastTravel(initialFreeRoamState(), "tokyo", unlockTravelCities(8)).state;
    expect(enterVenue(tokyo, "dumbo_bookstore").ok).toBe(false);
    const venue = venuesForCity("tokyo").find((entry) => entry.name === "隅田川晚风")!;
    expect(enterVenue(tokyo, venue.id).ok).toBe(false);
    expect(enterVenue({ ...tokyo, timeOfDay: "evening" }, venue.id).ok).toBe(true);
    expect(triggerRandomEvent(tokyo).ok).toBe(false);
    expect(fastTravel(tokyo, "unknown", ["unknown"]).ok).toBe(false);
  });

  it("探索地点认实际城市，不把戴维斯旧地点或纽约进度写到新加坡", () => {
    const travel = fastTravel({ ...initialFreeRoamState(18), activeLeadId: "davis" }, "singapore_city", unlockTravelCities(18));
    const observed = explorePlace(travel.state, 0, "observe");
    expect(observed.place?.name).toBe("滨海花园空中步道");
    expect(observed.state.stamps).toContain("新加坡 · 观察");
    expect(observed.unlockDelta?.exploredCities).toEqual(["singapore_city"]);
  });
});

