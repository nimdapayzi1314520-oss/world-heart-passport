/**
 * 把既有 Day 1 存档完成事件连接到 30 天剧情进度。
 *
 * 只做真实的事件同步：Day 1 通关时盖第一枚护照印章并推进到 Day 2 数据槽。
 * 不生成 Day 2–30 的 3D 场景、CG 或对话界面；这些内容尚未交付，
 * 因此本桥接层不宣称"完整游戏已可游玩"。
 */
import { CampaignProgress, type CampaignSnapshot } from "./CampaignProgress";

export type DayOneSyncResult = { synced: boolean; day: number; stamp: string | null; reason?: string };

export class CampaignBridge {
  readonly progress: CampaignProgress;

  constructor(storage?: Pick<Storage, "getItem" | "setItem"> | null) {
    this.progress = new CampaignProgress(storage);
  }

  get snapshot(): CampaignSnapshot { return this.progress.state; }

  /** 幂等：Day 1 可能从存档重复结算，只同步一次。 */
  onDayOneCompleted(): DayOneSyncResult {
    if (this.progress.day !== 1) {
      return { synced: false, day: this.progress.day, stamp: null, reason: "already_synced" };
    }
    const result = this.progress.advanceDay();
    return { synced: result.ok, day: this.progress.day, stamp: result.stamp ?? null, reason: result.reason };
  }
}
