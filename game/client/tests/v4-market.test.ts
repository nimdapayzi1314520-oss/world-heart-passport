import { describe, expect, it } from "vitest";
import { buyMarketItem, equipMarketItem, giftMarketItem, marketState } from "../src/v4/Market";
import { initialGameData, validateGameData } from "../src/v4/SaveSystem";

describe("market", () => {
  it("uses game funds and persists a single equipment selection", () => {
    const initial = initialGameData();
    expect(equipMarketItem(initial, "city-coat").ok).toBe(false);
    const purchased = buyMarketItem(initial, "city-coat");
    expect(purchased.ok).toBe(true);
    expect(purchased.data.free.funds).toBe(initial.free.funds - 24);
    expect(buyMarketItem(purchased.data, "city-coat").ok).toBe(false);
    const equipped = equipMarketItem(purchased.data, "city-coat");
    const loaded = validateGameData(JSON.parse(JSON.stringify(equipped.data)));
    expect(marketState(loaded.data).equipped).toBe("city-coat");
    expect(marketState(equipMarketItem(loaded.data, null).data).equipped).toBeNull();
  });

  it("cannot purchase without funds", () => {
    const initial = initialGameData();
    const poor = { ...initial, free: { ...initial.free, funds: 0 } };
    expect(buyMarketItem(poor, "city-coat")).toMatchObject({ ok: false, data: poor });
  });

  it("requires a meeting and consumes the gift only once after reload", () => {
    const purchased = buyMarketItem(initialGameData(), "city-postcard").data;
    expect(giftMarketItem(purchased, "city-postcard", "davis").ok).toBe(false);
    const met = { ...purchased, unlock: { ...purchased.unlock, completedMain: ["nine_day1_davis_m"] } };
    const gifted = giftMarketItem(met, "city-postcard", "davis");
    expect(gifted.ok).toBe(true);
    expect(gifted.data.rel.leads.davis.affinity).toBe(2);
    expect(gifted.data.unlock.affinity.davis).toBe(2);
    const loaded = validateGameData(JSON.parse(JSON.stringify(gifted.data)));
    expect(marketState(loaded.data).gifted["city-postcard"]).toBe("davis");
    expect(giftMarketItem(loaded.data, "city-postcard", "davis").ok).toBe(false);
  });
});
