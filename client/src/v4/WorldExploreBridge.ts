import { CITIES, EXPLORE_DATA, type ExploreChoice } from "../v3/codex/WorldAtlas";
import { explorePlace, syncUnlock } from "../v3/systems/FreeRoam";
import type { GameData } from "./SaveSystem";

/** The nine restored development venues correspond to the nine lead home cities. */
export function worldVenueKey(cityId: string): string | null {
  const city = CITIES.find(item => item.id === cityId);
  const venueKey = cityId === "singapore_city" ? "singapore" : city?.characterIds[0];
  return venueKey && EXPLORE_DATA[venueKey] ? venueKey : null;
}

/** Called only after arrival at a point, using the same state and rules as the story. */
export function exploreWorldPoint(data: GameData, venueKey: string, index: number, choiceId: ExploreChoice["id"]) {
  if (worldVenueKey(data.free.cityId) !== venueKey) {
    return { ok: false, data, message: "城市已经变化，请重新进入探索。", outcome: "" };
  }
  const result = explorePlace(data.free, index, choiceId, data.unlock);
  if (!result.ok) return { ok: false, data, message: result.message, outcome: "" };
  return {
    ok: true,
    data: {
      ...data,
      free: result.state,
      unlock: syncUnlock(data.unlock, result.unlockDelta),
    },
    message: result.message,
    outcome: result.choice?.outcome ?? "",
  };
}
