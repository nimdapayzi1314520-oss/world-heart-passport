import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { migrateSave } from "../../client/src/v4/SaveSystem";
import { nextStoryDestination } from "../../client/src/v4/CampaignItinerary";
import { advanceStory } from "../../client/src/v4/StoryFlow";
const dir = mkdtempSync(join(tmpdir(), "whp8-"));
try {
  const archive = execFileSync(
    "git",
    ["archive", "7d09978", "client/src", "shared", "package.json"],
    { maxBuffer: 128 * 1024 * 1024 }
  );
  execFileSync("tar", ["xf", "-", "-C", dir], { input: archive });
  const load = (s: string) => import(join(dir, "client/src", s + ".ts"));
  const { initialGameData, buildSlot } = await load("v4/SaveSystem");
  const {
    nextStoryDestination: next,
    travelToNextStory: travel,
    chooseItineraryScene: choose,
  } = await load("v4/CampaignItinerary");
  const { currentLateScene, advanceStory: advance } =
    await load("v4/StoryFlow");
  const { NINE_LEADS } = await load("v3/codex/NineLeads");
  let n = 0;
  const problems = new Set(),
    shifts = new Set();
  for (const id of [...NINE_LEADS.map(l => l.id), "single"]) {
    let d = initialGameData();
    d.intro.completed = true;
    function sample(tag) {
      const old = JSON.parse(JSON.stringify(buildSlot("slot-1", d, 123)));
      assert.equal(old.schemaVersion, 2);
      const slot = migrateSave(old, "slot-1", 444).slot!;
      assert(slot);
      const m = slot.data;
      assert.deepEqual(migrateSave(slot, "slot-1", 555).slot, slot);
      assert.equal(m.rel.lockedLeadId, d.rel.lockedLeadId);
      assert.equal(m.rel.soloProgress, d.rel.soloProgress);
      assert.equal(m.free.day, m.unlock.currentDay);
      const day = d.unlock.currentDay,
        date = m.unlock.currentDay;
      if (
        !m.rel.endingLocked &&
        !nextStoryDestination(m) &&
        !advanceStory(m).ok
      )
        problems.add([id, day, tag, date].join("/"));
      if (day >= 21 && date !== day + 2) shifts.add([day, tag, date].join("/"));
      n++;
    }
    for (let day = 1; day <= 30; day++) {
      if (day === 21 && id !== "single")
        Object.assign(d.rel.leads[id], { affinity: 68, trust: 65 });
      sample("start");
      let dest,
        count = 0;
      while ((dest = next(d))) {
        assert(++count < 10);
        d = travel(d).data;
        const choice =
          day <= 20
            ? 0
            : day === 21 && count === 1
              ? "lock_" + id
              : currentLateScene(d).choices[0].id;
        const r = choose(d, dest.sceneId, choice);
        assert(r.ok, r.message);
        d = r.data;
        sample("after" + count);
      }
      if (day < 30) {
        const r = advance(d);
        assert(r.ok, r.reason);
        d = { ...d, unlock: r.state, free: { ...d.free, day: day + 1 } };
      }
    }
  }
  console.log(
    "samples",
    n,
    "blocked",
    Array.from(problems),
    "late shifts old/tag/new",
    Array.from(shifts)
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
