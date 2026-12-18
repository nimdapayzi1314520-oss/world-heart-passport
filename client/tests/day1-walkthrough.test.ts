/** NYC Day 1：逻辑演练覆盖锁定首玩顺序、全流程保存与继续，而不创建 Day 2 内容。 */
import { beforeEach, describe, expect, it } from "vitest";
import { GameStateStore } from "../src/game/GameState";
import { defaultAvatar } from "../src/game/AvatarDescriptor";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

describe("M3.0 Day 1 walkthrough and resume", () => {
  beforeEach(() => Object.defineProperty(globalThis, "localStorage", { value: new MemoryStorage(), configurable: true }));

  it("persists the Davis encounter as the 6/10 Midtown checkpoint", () => {
    const state = new GameStateStore();
    state.receivePassport();
    state.activateGlobe();
    state.completeArrival();
    state.setStage("harbor");
    expect(state.recordHarborMoment()).toBe(true);
    state.setStage("times_square");
    expect(state.collectCityCoordinate()).toBe(true);
    expect(state.meetDavis()).toBe(true);

    const resumed = new GameStateStore();
    expect(resumed.snapshot.stage).toBe("times_square");
    expect(resumed.snapshot.day1).toMatchObject({ met_davis_day1: true, davisFirstEncounter: true });
    expect(resumed.snapshot.foundation.tasks["day1.times_square.davis"].status).toBe("complete");
    expect(Object.values(resumed.snapshot.foundation.tasks).filter((task) => task.status === "complete")).toHaveLength(6);
  });

  it("persists the approved first-play route through Butler handover and Day 1 completion", () => {
    const state = new GameStateStore();
    state.setStage("travel_departure");
    state.setStage("creator");
    state.setPlayer("纽约旅人", defaultAvatar("female"));
    expect(state.snapshot.avatar?.gender).toBe("female");
    state.setStage("butler_cg");
    state.receivePassport();
    state.activateGlobe();
    expect(state.snapshot).toMatchObject({ passportReceived: true, globeActivated: true });
    state.setStage("arrival_cg"); state.completeArrival();
    state.setStage("harbor"); expect(state.recordHarborMoment()).toBe(true);
    state.setStage("times_square"); expect(state.collectCityCoordinate()).toBe(true); expect(state.meetDavis()).toBe(true);
    state.setStage("hotel_lobby"); state.checkIn(); expect(state.enterHotelRoom()).toBe(true);
    state.setStage("hotel_room"); expect(state.settleRoom()).toBe(true); expect(state.seeWindowMoment()).toBe(true); expect(state.completeDayOne()).toBe(true);
    const completed = state.snapshot;
    expect(completed.foundation.dayProgress[0]).toMatchObject({ dayId: 1, cityId: "new_york", state: "complete" });
    expect(Object.values(completed.foundation.tasks).filter((task) => task.status === "complete")).toHaveLength(10);
    expect(completed.foundation.dayProgress.slice(1).every((day) => day.state === "locked" && day.cityId !== null)).toBe(true);
    const resumed = new GameStateStore();
    expect(resumed.snapshot.stage).toBe("complete");
    expect(resumed.snapshot.playerName).toBe("纽约旅人");
    expect(resumed.snapshot.foundation.route.sceneId).toBe("new_york_day1_complete");
  });

  it("does not require optional harbor or coordinate memories to finish Day 1", () => {
    const state = new GameStateStore();
    state.receivePassport(); state.activateGlobe(); state.completeArrival();
    state.setStage("times_square");
    expect(state.meetDavis()).toBe(true);
    state.setStage("hotel_lobby"); expect(state.checkIn()).toBe(true); expect(state.enterHotelRoom()).toBe(true);
    state.setStage("hotel_room"); expect(state.settleRoom()).toBe(true); expect(state.seeWindowMoment()).toBe(true);
    expect(state.completeDayOne()).toBe(true);
    expect(state.snapshot.day1.harborMomentSeen).toBe(false);
    expect(state.snapshot.day1.cityCoordinateCollected).toBe(false);
  });
});
