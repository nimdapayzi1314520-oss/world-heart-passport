import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameStateStore } from "../src/game/GameState";
import { createDefaultSave, validateSave } from "../src/game/SaveContract";

describe("save recovery and demo isolation", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: vi.fn((key: string) => values.get(key) ?? null), setItem: vi.fn((key: string, value: string) => { values.set(key, value); }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lets a demo progress without reading or replacing a real journey", () => {
    const real = new GameStateStore();
    real.setTraveler("真实旅人");
    real.setStage("creator");
    const original = localStorage.getItem("whp-day1-save-v2");
    vi.mocked(localStorage.getItem).mockClear();
    vi.mocked(localStorage.setItem).mockClear();
    const demo = new GameStateStore({ persist: false });
    demo.reset();
    demo.setTraveler("Demo Traveler");
    demo.completeArrival();
    demo.setStage("times_square");
    demo.meetDavis();
    expect(demo.progress.stage).toBe("times_square");
    expect(localStorage.getItem).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(localStorage.getItem("whp-day1-save-v2")).toBe(original);
    expect(new GameStateStore().snapshot.playerName).toBe("真实旅人");
  });

  it.each(["tasks", "characters", "dayProgress"] as const)("rebuilds missing foundation.%s while preserving the traveler and confirmed progress", (field) => {
    const store = new GameStateStore();
    store.setTraveler("已有旅程");
    store.receivePassport(); store.activateGlobe(); store.completeArrival();
    store.setStage("times_square");
    store.meetDavis();
    store.setStage("hotel_lobby");
    const save = store.snapshot;
    save.legacy.knownStoryFlags = ["archived_flag"];
    save.legacy.unapprovedDialogueDraftIds = ["retained_draft"];
    const damaged = JSON.parse(JSON.stringify(save));
    delete damaged.foundation[field];
    expect(validateSave(damaged)).toBe(false);
    const raw = JSON.stringify(damaged);
    localStorage.setItem("whp-day1-save-v2", raw);
    const recovered = new GameStateStore();
    expect(recovered.loadSource).toBe("CURRENT");
    expect(recovered.snapshot.playerName).toBe(save.playerName);
    expect(recovered.snapshot.stage).toBe(save.stage);
    expect(recovered.snapshot.day1).toEqual(save.day1);
    expect(recovered.snapshot.legacy).toEqual(save.legacy);
    expect(recovered.snapshot.foundation.tasks["day1.hotel.checkin"].status).toBe("active");
    expect(validateSave(recovered.snapshot)).toBe(true);
    expect(validateSave(JSON.parse(localStorage.getItem("whp-day1-save-v2")!))).toBe(true);
    expect(localStorage.getItem("whp-day1-recovery-raw")).toBe(raw);
  });

  it("repairs invalid settings without replaying an in-flight current opening", () => {
    const save = createDefaultSave();
    save.stage = "butler_cg";
    save.playerName = "保留创建结果";
    const damaged = { ...save, settings: { bgmVolume: 150, sfxVolume: -5, language: " " } };
    expect(validateSave(damaged)).toBe(false);
    localStorage.setItem("whp-day1-save-v2", JSON.stringify(damaged));
    const recovered = new GameStateStore().snapshot;
    expect(recovered.stage).toBe("butler_cg");
    expect(recovered.playerName).toBe(save.playerName);
    expect(recovered.avatar).toEqual(save.avatar);
    expect(recovered.settings).toMatchObject({ bgmVolume: 100, sfxVolume: 0, language: "zh-CN" });
    expect(validateSave(recovered)).toBe(true);
  });

  it("does not interpret malformed current flags as completed story events", () => {
    const save = createDefaultSave();
    const damaged = { ...save, passportReceived: "false", day1: { ...save.day1, met_davis_day1: "false", completed: "false" } };
    expect(validateSave(damaged)).toBe(false);
    localStorage.setItem("whp-day1-save-v2", JSON.stringify(damaged));
    const recovered = new GameStateStore().snapshot;
    expect(recovered.passportReceived).toBe(false);
    expect(recovered.day1.met_davis_day1).toBe(false);
    expect(recovered.day1.completed).toBe(false);
    expect(recovered.passportStamps).toEqual([]);
  });

  it.each([true, [], {}, { ...createDefaultSave().avatar, accessories: [123] }])("rejects malformed avatar data before the renderer sees it", (avatar) => {
    const damaged = { ...createDefaultSave(), avatar };
    expect(validateSave(damaged)).toBe(false);
    localStorage.setItem("whp-day1-save-v2", JSON.stringify(damaged));
    expect(validateSave(new GameStateStore().snapshot)).toBe(true);
  });
});
