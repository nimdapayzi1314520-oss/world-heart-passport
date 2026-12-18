/** Day 1 存档完成事件与 30 天剧情进度的真实桥接测试。 */
import { describe, expect, it } from "vitest";
import { CampaignBridge } from "../src/game/CampaignBridge";
import { CampaignProgress } from "../src/game/CampaignProgress";
import { CAMPAIGN_STORAGE_KEY } from "../src/game/CampaignProgress";

const memoryStorage = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
};

describe("CampaignBridge", () => {
  it("stamps Day 1 and unlocks Day 2 data slot on the Day 1 completion event", () => {
    const storage = memoryStorage();
    const bridge = new CampaignBridge(storage);
    expect(bridge.snapshot.currentDay).toBe(1);
    expect(bridge.snapshot.stamps).toEqual([]);
    const result = bridge.onDayOneCompleted();
    expect(result).toMatchObject({ synced: true, day: 2, stamp: "nyc_day1_stamp" });
    expect(bridge.snapshot.stamps).toEqual(["nyc_day1_stamp"]);
    expect(bridge.snapshot.completedDays).toEqual([1]);
  });

  it("is idempotent across repeated Day 1 settlements or resumed saves", () => {
    const storage = memoryStorage();
    const bridge = new CampaignBridge(storage);
    expect(bridge.onDayOneCompleted().synced).toBe(true);
    expect(bridge.onDayOneCompleted()).toMatchObject({ synced: false, reason: "already_synced" });
    expect(bridge.snapshot.stamps).toHaveLength(1);
    const reloaded = new CampaignBridge(storage);
    expect(reloaded.snapshot.currentDay).toBe(2);
    expect(reloaded.onDayOneCompleted()).toMatchObject({ synced: false, reason: "already_synced" });
  });

  it("keeps the 30-day trail consistent for the acceptance reload check", () => {
    const storage = memoryStorage();
    const bridge = new CampaignBridge(storage);
    bridge.onDayOneCompleted();
    const progress = new CampaignProgress(storage);
    expect(progress.day).toBe(2);
    expect(progress.auditTrail().stamps).toEqual(["nyc_day1_stamp"]);
    expect(JSON.parse(storage.getItem(CAMPAIGN_STORAGE_KEY)!).eventSequence).toBe(1);
  });
});
