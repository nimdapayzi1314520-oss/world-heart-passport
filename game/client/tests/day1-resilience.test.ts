import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameStateStore } from "../src/game/GameState";
import { ScenePreloader } from "../src/game/ScenePreloader";

describe("Day 1 runtime resilience", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("reads frame progress without serializing the full save and refreshes it after changes", () => {
    const store = new GameStateStore();
    const stringify = vi.spyOn(JSON, "stringify");
    const progress = store.progress;
    for (let frame = 0; frame < 120; frame += 1) expect(store.progress).toBe(progress);
    expect(stringify).not.toHaveBeenCalled();
    store.setStage("harbor");
    expect(store.progress.stage).toBe("harbor");
    expect(store.progress).not.toBe(progress);
    expect(progress.stage).toBe("start");
    store.completeArrival();
    const beforeEncounter = store.progress;
    store.setStage("times_square");
    store.meetDavis();
    expect(store.progress.day1.met_davis_day1).toBe(true);
    expect(beforeEncounter.day1.met_davis_day1).toBe(false);
    store.reset();
    expect(store.progress.stage).toBe("start");
    expect(store.progress.day1.met_davis_day1).toBe(false);
  });

  it("protects the shared frame view while keeping editable save copies detached", () => {
    const store = new GameStateStore();
    expect(Object.isFrozen(store.progress)).toBe(true);
    expect(Object.isFrozen(store.progress.day1)).toBe(true);
    const copy = store.snapshot;
    copy.day1.met_davis_day1 = true;
    copy.foundation.cityUnlocks.push("unapproved_city");
    expect(store.progress.day1.met_davis_day1).toBe(false);
    expect(store.snapshot.foundation.cityUnlocks).toEqual(["new_york"]);
  });

  it("keeps the required route active when optional passport memories are skipped", () => {
    const store = new GameStateStore();
    store.receivePassport();
    store.activateGlobe();
    store.completeArrival();
    let tasks = store.snapshot.foundation.tasks;
    expect(tasks["day1.times_square.davis"].status).toBe("active");
    expect(tasks["day1.hotel.checkin"].status).toBe("locked");
    store.setStage("times_square");
    store.meetDavis();
    tasks = store.snapshot.foundation.tasks;
    expect(tasks["day1.hotel.checkin"].status).toBe("active");
    expect(store.snapshot.day1.harborMomentSeen).toBe(false);
    expect(store.snapshot.day1.cityCoordinateCollected).toBe(false);
  });

  it("repairs stale task availability on resume without granting optional memories", () => {
    const store = new GameStateStore();
    store.setTraveler("原来的旅行者");
    store.receivePassport();
    store.activateGlobe();
    store.completeArrival();
    store.setStage("times_square");
    const stale = store.snapshot;
    stale.foundation.tasks["day1.times_square.davis"].status = "locked";
    localStorage.setItem("whp-day1-save-v2", JSON.stringify(stale));
    const resumed = new GameStateStore();
    expect(resumed.snapshot.playerName).toBe("原来的旅行者");
    expect(resumed.snapshot.foundation.tasks["day1.times_square.davis"].status).toBe("active");
    expect(resumed.snapshot.day1).toEqual(stale.day1);
  });

  it.each(["{unfinished-save", "null"])("keeps the corrupt input %s when its recovery backup cannot be written", (corrupt) => {
    const values = new Map([["whp-day1-save-v2", corrupt]]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (key === "whp-day1-recovery-raw") throw new Error("quota exhausted");
        values.set(key, value);
      },
    });
    const store = new GameStateStore();
    expect(store.loadSource).toBe("CORRUPT");
    expect(store.snapshot.stage).toBe("start");
    expect(values.get("whp-day1-save-v2")).toBe(corrupt);
    store.updateSettings({ sfxVolume: 25 });
    expect(values.get("whp-day1-save-v2")).toBe(corrupt);
    store.reset();
    expect(JSON.parse(values.get("whp-day1-save-v2")!).stage).toBe("start");
  });

  const rejectedRanges: Array<{ status: number; headers: Record<string, string> }> = [
    { status: 404, headers: {} },
    { status: 206, headers: { "content-range": "bytes 0-99/1000" } },
    { status: 206, headers: { "content-range": "bytes 0-11/1000", "content-type": "text/html" } },
  ];
  it.each(rejectedRanges)("releases a rejected Range stream ($status, $headers)", async ({ status, headers }) => {
    const response = new Response(new Uint8Array(1024), { status, headers });
    const cancel = vi.spyOn(response.body!, "cancel");
    const read = vi.spyOn(response, "arrayBuffer");
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("davis_rig.glb")) {
        return init?.method === "HEAD" ? new Response(null, { status: 405 }) : response;
      }
      return new Response(null, { status: 200 });
    });
    const result = await new ScenePreloader().verify("times_square", fetcher as typeof fetch);
    expect(result.fallbackAssets).toContain("FORMAL_DAVIS_RIG");
    expect(cancel).toHaveBeenCalledOnce();
    expect(read).not.toHaveBeenCalled();
  });

  it("finishes a stalled availability probe within its deadline and aborts the request", async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    const fetcher = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      const signal = init!.signal as AbortSignal;
      signals.push(signal);
      return new Promise<Response>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
      });
    });
    const preloader = new ScenePreloader();
    const pending = preloader.verify("times_square", fetcher as typeof fetch);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(preloader.snapshot().status).toBe("ready");
    const result = await pending;
    expect(result.formalReady).toEqual([]);
    expect(result.warnings.join(" ")).toContain("超时");
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
