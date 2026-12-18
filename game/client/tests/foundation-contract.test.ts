/** M3.0：Day 1使用同一基础合同，但Day 2–30仅保留锁定的数据槽，不加载任何后续内容。 */
import { describe, expect, it } from "vitest";
import { createDefaultSave, synchronizeSaveFoundation } from "../src/game/SaveContract";
import { DAY1_TASK_ORDER, LEGACY_MIGRATION_ONLY_TASKS, SCENE_TEMPLATES } from "../src/game/GameFoundation";
import { DAY_ROUTE_CATALOG, getDayRoute, validateDayRouteCatalog } from "../src/game/DayRouteCatalog";
import { formatDayOneGuidance, getDayOneGuidanceTarget } from "../src/game/DayOneGuidance";

describe("M3.0 foundation contract", () => {
  it("keeps the old Study task pair migration-only", () => {
    expect(LEGACY_MIGRATION_ONLY_TASKS).toEqual(["day1.study.passport", "day1.study.globe"]);
    expect(createDefaultSave().foundation.dayProgress[0].unlockedSceneIds).not.toContain("butler_travel_study");
  });

  it("keeps days 2–30 locked while synchronizing every approved Day 1 milestone", () => {
    const save = createDefaultSave();
    save.stage = "complete";
    save.passportReceived = true;
    save.globeActivated = true;
    save.arrivalIntroComplete = true;
    save.day1.harborMomentSeen = true;
    save.day1.cityCoordinateCollected = true;
    save.day1.met_davis_day1 = true;
    save.day1.davisFirstEncounter = true;
    save.day1.hotelCheckInComplete = true;
    save.day1.hotelRoomEntered = true;
    save.day1.roomSettled = true;
    save.day1.windowMomentSeen = true;
    save.day1.completed = true;
    synchronizeSaveFoundation(save);
    expect(save.foundation.route).toMatchObject({ dayId: 1, cityId: "new_york", sceneId: "new_york_day1_complete" });
    expect(DAY1_TASK_ORDER.map((id) => save.foundation.tasks[id].status)).toEqual(Array(10).fill("complete"));
    expect(save.foundation.dayProgress[0]).toMatchObject({ dayId: 1, state: "complete", cityId: "new_york" });
    expect(save.foundation.dayProgress.slice(1).every((day) => day.state === "locked" && day.cityId !== null)).toBe(true);
    expect(save.foundation.characters.descriptors.davis.relationshipPhase).toBe("first_encounter");
  });

  it("exposes reusable scene templates without registering Day 2–30 scenes", () => {
    expect(Object.keys(SCENE_TEMPLATES)).toEqual(["Interior", "Street", "Harbor", "Hotel", "Park", "Airport", "Transit", "Rooftop", "Market", "Studio"]);
    expect(SCENE_TEMPLATES.Harbor.requiredFields).toContain("cleanup");
  });

  it("locks a complete Day 1–30 production catalog without pretending future scenes are playable", () => {
    expect(validateDayRouteCatalog()).toEqual([]);
    expect(DAY_ROUTE_CATALOG).toHaveLength(30);
    expect(getDayRoute(1)).toMatchObject({ cityId: "new_york", releaseState: "playable" });
    expect(DAY_ROUTE_CATALOG.slice(1).every((route) => route.releaseState === "planned" && route.requiredAssetSlots.length === 3)).toBe(true);
  });

  it("guides the player only toward the active Day 1 anchor and never advances the task", () => {
    const save = createDefaultSave();
    save.stage = "harbor";
    save.arrivalIntroComplete = true;
    expect(getDayOneGuidanceTarget(save)).toEqual({ anchorId: "manhattan", label: "曼哈顿路线" });
    expect(formatDayOneGuidance({ x: 0, z: 9, heading: 0 }, { x: 11.3, z: 6.2 }, "曼哈顿路线")).toBe("目标：曼哈顿路线 · 右侧 12m");
    expect(save.day1.harborMomentSeen).toBe(false);
  });
});
