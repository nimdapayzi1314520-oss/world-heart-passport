import { describe, expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { initialGameData, validateGameData } from "../client/src/v4/SaveSystem";
import { exploreWorldPoint, worldVenueKey } from "../client/src/v4/WorldExploreBridge";

describe("3D world exploration and story state", () => {
  it.each([...NINE_LEADS.map(lead => [lead.id, lead.cityId]), ["singapore", "singapore_city"]])("records exploration in %s and survives a reload", (leadId, cityId) => {
    const data = initialGameData();
    const current = { ...data, free: { ...data.free, cityId } };
    expect(worldVenueKey(cityId)).toBe(leadId);
    const first = exploreWorldPoint(current, leadId, 0, "observe");
    expect(first.ok).toBe(true);
    expect(first.data.free.exploreCountByDay[1]).toBe(1);
    expect(first.data.free.souvenirs.length).toBe(1);
    expect(first.data.unlock.stamps.length).toBe(1);
    const restored = validateGameData(JSON.parse(JSON.stringify(first.data)));
    expect(restored.ok).toBe(true);
    expect(restored.data.free.souvenirs).toEqual(first.data.free.souvenirs);
    expect(restored.data.unlock.stamps).toEqual(first.data.unlock.stamps);
    const second = exploreWorldPoint(restored.data, leadId, 1, "rest");
    expect(second.ok).toBe(true);
    const third = exploreWorldPoint(second.data, leadId, 2, "observe");
    expect(third.ok).toBe(false);
    expect(third.data).toBe(second.data);
  });
  it("rejects stale interactions after a city change", () => {
    const data = initialGameData();
    expect(exploreWorldPoint(data, "noah", 0, "observe").ok).toBe(false);
    expect(worldVenueKey("singapore_city")).toBe("singapore");
    expect(worldVenueKey("unknown")).toBeNull();
  });
});
