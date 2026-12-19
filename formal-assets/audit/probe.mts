import assert from "node:assert/strict";
import {
  initialGameData,
  migrateSave,
  buildSlot,
} from "../../client/src/v4/SaveSystem";
import { advanceStory, currentLateScene } from "../../client/src/v4/StoryFlow";
import {
  chooseItineraryScene,
  nextStoryDestination,
  travelToNextStory,
} from "../../client/src/v4/CampaignItinerary";
import {
  beginDate,
  chooseDate,
  CONVERGENCE_DATE_SPOT as spot,
} from "../../client/src/v3/systems/Dates";
import { runSideActivity } from "../../client/src/v3/systems/SideActivities";
import { NINE_LEADS } from "../../client/src/v3/codex/NineLeads";
function run(id: string, end: string, pause: number) {
  let d = initialGameData();
  d.intro = { ...d.intro, completed: true };
  for (let day = 1; day <= 32; day++) {
    assert.equal(day, d.unlock.currentDay);
    let dest,
      n = 0;
    while ((dest = nextStoryDestination(d))) {
      assert(++n < 10);
      d = travelToNextStory(d).data;
      const opts = currentLateScene(d)?.choices;
      const choice =
        day < 23
          ? 0
          : day === 23 && n === 1
            ? "lock_" + id
            : day === 32
              ? end
              : opts![
                  Number(
                    n === 2 &&
                      ((day === 29 && pause > 0) || (day === 31 && pause === 2))
                  )
                ].id;
      const r = chooseItineraryScene(d, dest.sceneId, choice);
      assert(r.ok, r.message);
      d = r.data;
    }
    if (day === 22 && id === "davis" && !pause && end === "commit_davis") {
      const a = runSideActivity(
        "date_dungeon",
        d.free,
        d.unlock,
        { leadId: id, placeIndex: -99 },
        d.rel
      );
      console.log(
        "date -99",
        a.ok,
        a.freeRoam.affinity[id] - d.free.affinity[id],
        a.rel.leads[id].affinity - d.rel.leads[id].affinity,
        beginDate({ ...d, free: a.freeRoam, unlock: a.unlock }, id, spot)
          .message
      );
      console.log(
        "repeated stamps",
        advanceStory({
          ...d,
          unlock: { ...d.unlock, stamps: Array(6).fill("one") },
        }).ok
      );
    }
    if (day === 22 && id !== "single") {
      const a = beginDate(d, id, spot),
        b = chooseDate(d, a.session!, "invite"),
        c = chooseDate(d, b.session!, "listen");
      assert(c.ok, c.message);
      d = { ...d, free: c.free, rel: c.rel, unlock: c.unlock };
    }
    if (day === 32) return [d.rel.endingId, d.rel.soloProgress];
    const r = advanceStory(d);
    assert(r.ok, r.reason);
    d = {
      ...d,
      unlock: r.state,
      free: {
        ...d.free,
        day: day + 1,
        timeOfDay: "morning",
        energy: Math.min(20, d.free.energy + 6),
      },
    };
    d = migrateSave(
      JSON.parse(JSON.stringify(buildSlot("slot-1", d, 10))),
      "slot-1",
      11
    ).slot!.data;
  }
}
for (const { id } of NINE_LEADS) {
  const results = [0, 1, 2]
    .map(p => run(id, "commit_" + id, p))
    .concat([run(id, "part_" + id, 0), run(id, "final_self", 0)]);
  console.log(id, JSON.stringify(results));
}
console.log("solo", run("single", "final_self", 0));
const d = initialGameData();
d.rel.leads.davis.affinity = 42;
const slot = buildSlot("slot-1", d, 10);
const corrupt = JSON.parse(JSON.stringify(slot));
delete corrupt.data.rel.leads;
console.log(
  "missing leads",
  migrateSave(corrupt, "slot-1", 11).slot?.data.rel.leads.davis.affinity
);
const bad = {
  ...d,
  unlock: { ...d.unlock, currentDay: 24 },
  rel: { ...d.rel, endingLocked: true, endingId: null },
};
const read = migrateSave(buildSlot("slot-1", bad, 10), "slot-1", 11).slot!.data;
console.log(
  "inconsistent save",
  read.unlock.currentDay,
  read.free.day,
  nextStoryDestination(read),
  advanceStory(read).reason
);
let f = { ...d.free, npcTalks: ["test"], energy: 0 };
for (let i = 0; i < 20; i++)
  f = runSideActivity("social_event", f, d.unlock, {}, d.rel).freeRoam;
console.log("social x20", f.energy);
const x = initialGameData();
x.unlock.completedMain = ["nine_day1_davis_m"];
x.free.activeLeadId = "davis";
x.free.hiddenPlaces = ["pier"];
x.rel.leads.davis.affinity = 41;
x.rel.leads.davis.positiveFlags = NINE_LEADS[0].keyFlags.positive.slice(0, 2);
for (const flags of [
  { flags: ["single_route"] },
  { lockedLeadId: "noah" },
  { endingLocked: true, endingId: "ne" },
]) {
  const r = runSideActivity("hidden_romance", x.free, x.unlock, {}, {
    ...x.rel,
    ...flags,
  } as typeof x.rel);
  console.log(
    "hidden romance",
    JSON.stringify(flags),
    r.ok,
    r.rel.leads.davis.affinity,
    r.message
  );
}
import { readSlot, writeSlot, slotKey } from "../../client/src/v4/SaveSystem";
const mock = new Map<string, string>();
const storage = {
  getItem: (k: string) => mock.get(k) ?? null,
  setItem: (k: string, v: string) => mock.set(k, v),
  removeItem: (k: string) => mock.delete(k),
};
for (const old of [
  JSON.stringify({ ...slot, schemaVersion: 4 }),
  "broken json",
]) {
  mock.set(slotKey("autosave"), old);
  const before = readSlot(storage, "autosave", 12);
  const written = writeSlot(storage, "autosave", initialGameData(), 13);
  console.log(
    "overwrite",
    before.reason,
    written.ok,
    old === mock.get(slotKey("autosave"))
  );
}
