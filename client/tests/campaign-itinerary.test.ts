import { describe, expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { unlockTravelCities, DATE_SPOTS } from "../client/src/v3/codex/WorldAtlas";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";
import { fastTravel, syncUnlock } from "../client/src/v3/systems/FreeRoam";
import { beginDate, chooseDate } from "../client/src/v3/systems/Dates";
import { canLockRoute } from "../client/src/v3/systems/Relationship";
import { initialGameData, validateGameData } from "../client/src/v4/SaveSystem";
import { applyIntroChoice, applyIntroInteraction, finishIntro } from "../client/src/v4/Onboarding";
import { advanceStory } from "../client/src/v4/StoryFlow";
import { chooseItineraryScene, nextStoryDestination, travelToNextStory } from "../client/src/v4/CampaignItinerary";
import { currentObjective } from "../client/src/v4/GameView";

function startJourney(choice = 0) {
  let data = initialGameData("旅人");
  data = { ...data, intro: { ...data.intro, step: 2 } };
  const intro = applyIntroInteraction(data);
  expect(intro.ok, intro.message).toBe(true);
  const picked = applyIntroChoice(intro.data, choice);
  expect(picked.ok, picked.message).toBe(true);
  return finishIntro(picked.data);
}

function goNext(data: ReturnType<typeof startJourney>) {
  const result = travelToNextStory(data);
  expect(result.ok, result.message).toBe(true);
  return result.data;
}

describe("ordered playable itinerary", () => {
  it("requires the proper city and preserves the order of multiple encounters", () => {
    let data = startJourney();
    data = { ...data, unlock: { ...data.unlock, currentDay: 20 }, free: { ...data.free, day: 20 } };
    const scenes = buildDayScenes(20);
    expect(scenes.map((x) => x.id)).toEqual(["nine_day20_noah_b", "nine_day20_luca_b", "nine_day20_davis_reunion"]);
    expect(scenes.map((x) => x.period)).toEqual(["傍晚", "夜晚", "深夜"]);
    expect(chooseItineraryScene(data, scenes[1].id, 0).ok).toBe(false);
    expect(chooseItineraryScene(data, scenes[0].id, 0).ok).toBe(false);
    expect(nextStoryDestination(data)?.cityId).toBe("singapore_city");
    const funds = data.free.funds;
    data = goNext(data);
    expect(data.free.funds).toBe(funds);
    const first = chooseItineraryScene(data, scenes[0].id, 0);
    expect(first.ok).toBe(true);
    data = first.data;
    expect(nextStoryDestination(data)?.sceneId).toBe(scenes[1].id);
    expect(chooseItineraryScene(data, scenes[2].id, 0).ok).toBe(false);
    expect(chooseItineraryScene(data, scenes[1].id, 0).ok).toBe(true);
  });

  it.each([...NINE_LEADS.map(lead => lead.id), "solo"])("travels from Day 1 through the %s ending without teleporting", target => {
    let data = startJourney();
    for (let day = 1; day <= 32; day++) {
      for (let i = 0; i < 5; i++) {
        const destination = nextStoryDestination(data);
        if (!destination) break;
        if (data.free.cityId !== destination.cityId) data = goNext(data);
        const id = destination.sceneId;
        let choice: number | string = 0;
        if (day === 23) choice = id.endsWith("_lock") ? (target === "solo" ? "lock_single" : `lock_${target}`) : "clear";
        else if (day >= 24 && day <= 31) choice = id.endsWith("_route") && id === `nine_day${day}_route`
          ? (target === "solo" ? "route_single" : `route_${target}`) : (target === "solo" ? "record" : "clear");
        else if (day === 32) choice = target === "solo" ? "final_self" : `commit_${target}`;
        const result = chooseItineraryScene(data, id, choice);
        expect(result.ok, `Day ${day} ${result.message}`).toBe(true);
        data = result.data;
      }
      if (target !== "solo") {
        const lead = NINE_LEADS.find(item => item.id === target)!;
        const met = data.unlock.completedMain.some(id => id.endsWith(`_${target}_m`));
        if (day <= 22 && met && !canLockRoute(data.rel, target).ok) {
          if (data.free.cityId !== lead.cityId) {
            const travel = fastTravel(data.free, lead.cityId, unlockTravelCities(day, data.free.stamps, data.unlock.exploredCities));
            expect(travel.ok, travel.message).toBe(true);
            data = { ...data, free: travel.state, unlock: syncUnlock(data.unlock, travel.unlockDelta) };
          }
          const start = beginDate(data, target, DATE_SPOTS[target][0]);
          expect(start.ok, start.message).toBe(true);
          const invited = chooseDate(data, start.session!, "invite");
          expect(invited.session).toBeTruthy();
          const dated = chooseDate(data, invited.session!, "listen");
          expect(dated.ok, dated.message).toBe(true);
          data = { ...data, free: dated.free, unlock: dated.unlock, rel: dated.rel };
        }
      }
      const saved = validateGameData(JSON.parse(JSON.stringify(data)));
      expect(saved.ok, saved.reason).toBe(true);
      data = saved.data;
      if (day < 32) {
        const next = advanceStory(data);
        expect(next.ok, next.reason).toBe(true);
        data = { ...data, unlock: next.state, free: { ...data.free, day: next.state.currentDay,
          energy: Math.min(20, data.free.energy + 6), timeOfDay: "morning" } };
      }
    }
    expect(data.rel.endingId).toBe(target === "solo" ? "single_he" : "he");
    expect(currentObjective(data).done).toBe(true);
  });

  it("can reach the shared hub when every early choice keeps a distance", () => {
    let data = startJourney(2);
    for (let day = 1; day <= 22; day++) {
      for (let i = 0; i < 5; i++) {
        const next = nextStoryDestination(data);
        if (!next) break;
        if (data.free.cityId !== next.cityId) data = goNext(data);
        const result = chooseItineraryScene(data, next.sceneId, 2);
        expect(result.ok, result.message).toBe(true);
        data = result.data;
      }
      const advance = advanceStory(data);
      expect(advance.ok, advance.reason).toBe(true);
      data = { ...data, unlock: advance.state, free: { ...data.free, day: advance.state.currentDay } };
    }
    expect(data.unlock.currentDay).toBe(23);
    expect(data.unlock.stamps.length).toBeGreaterThanOrEqual(6);
    expect(nextStoryDestination(data)?.cityId).toBe("singapore_city");
  });

  it("does not claim Day 32 is complete before the final choice", () => {
    let data = startJourney();
    data = { ...data, unlock: { ...data.unlock, currentDay: 32 }, free: { ...data.free, day: 32, cityId: "singapore_city" } };
    expect(currentObjective(data).done).toBe(false);
  });
});
