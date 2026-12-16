/** M2.1：Day 1门槛必须反映既定主线，酒店、房间、夜间与完成状态不可倒置。 */
import { beforeEach, describe, expect, it } from "vitest";
import { GameStateStore } from "../src/game/GameState";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
  clear(): void { this.values.clear(); }
  removeItem(key: string): void { this.values.delete(key); }
}

describe("Day 1 state gates", () => {
  beforeEach(() => Object.defineProperty(globalThis, "localStorage", { value: new MemoryStorage(), configurable: true }));

  it("does not allow a record to skip its required prior moment", () => {
    const state = new GameStateStore();
    expect(state.recordHarborMoment()).toBe(false);
    expect(state.collectCityCoordinate()).toBe(false);
    expect(state.meetDavis()).toBe(false);
    expect(state.enterHotelRoom()).toBe(false);
    expect(state.settleRoom()).toBe(false);
    expect(state.seeWindowMoment()).toBe(false);
    expect(state.completeDayOne()).toBe(false);
  });

  it("requires the full recorded route before Day 1 completion", () => {
    const state = new GameStateStore();
    state.completeArrival();
    state.setStage("harbor");
    expect(state.recordHarborMoment()).toBe(true);
    state.setStage("times_square");
    expect(state.collectCityCoordinate()).toBe(true);
    expect(state.meetDavis()).toBe(true);
    state.setStage("hotel_lobby");
    expect(state.checkIn()).toBe(true);
    expect(state.enterHotelRoom()).toBe(true);
    state.setStage("hotel_room");
    expect(state.settleRoom()).toBe(true);
    expect(state.completeDayOne()).toBe(true);
    expect(state.snapshot.day1.windowMomentSeen).toBe(false);
    expect(state.snapshot.passportStamps).toEqual(["new_york_day1_stamp"]);
  });
});
