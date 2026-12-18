import { expect, it } from "vitest";
import { DATE_SPOTS } from "../client/src/v3/codex/WorldAtlas";
import { initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";
import { initialFreeRoamState } from "../client/src/v3/systems/FreeRoam";
import { adjustRelation, initialRelationshipState } from "../client/src/v3/systems/Relationship";
import { beginDate, chooseDate } from "../client/src/v3/systems/Dates";

const spot = DATE_SPOTS.davis[0];
function world(trust = 5) {
  const unlock = { ...initialUnlockState(), completedMain:["nine_day1_davis_m"] };
  return { free:initialFreeRoamState(), unlock, rel:adjustRelation(initialRelationshipState(),"davis",{trust}) };
}
it("respects refusal without consuming resources or changing the relationship", () => {
  const w = world(0), start = beginDate(w,"davis",spot);
  const result = chooseDate(w,start.session!,"invite");
  expect(result.session).toBeNull();
  expect(result.free).toBe(w.free);
  expect(result.rel).toBe(w.rel);
});
it("records a completed two-step date once per lead/day even after reload or a different venue", () => {
  const w = world(), start = beginDate(w,"davis",spot);
  expect(chooseDate(w,start.session!,"share").ok).toBe(false);
  const invited = chooseDate(w,start.session!,"invite");
  const result = chooseDate(w,invited.session!,"listen");
  expect(result.rel.leads.davis).toMatchObject({trust:9, affinity:2, dates:1});
  expect(result.free).toMatchObject({energy:10,timeOfDay:"afternoon"});
  expect(result.free.souvenirs).toHaveLength(1);
  const reloaded = JSON.parse(JSON.stringify(result));
  expect(beginDate(reloaded,"davis",DATE_SPOTS.davis[1]).ok).toBe(false);
  expect(chooseDate(reloaded,invited.session!,"share").ok).toBe(false);
});
it("requires a valid place, current city and route, and invalidates stale invitations", () => {
  const w = world(), open = beginDate(w,"davis",spot);
  expect(beginDate(w,"davis","unknown").ok).toBe(false);
  expect(beginDate({...w,free:{...w.free,cityId:"singapore"}},"davis",spot).ok).toBe(false);
  expect(beginDate({...w,rel:{...w.rel,flags:["single_route"]}},"davis",spot).ok).toBe(false);
  expect(chooseDate({...w,unlock:{...w.unlock,currentDay:2}},open.session!,"invite").ok).toBe(false);
});
