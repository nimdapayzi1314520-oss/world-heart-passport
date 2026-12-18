import { describe, expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";
import { buildLateScenes } from "../client/src/v3/systems/LateCampaign";
import {
  adjustRelation, canLockRoute, initialRelationshipState, lockRequirementSummary,
  LOCK_AFFINITY_THRESHOLD, LOCK_TRUST_THRESHOLD, type RelationshipState,
} from "../client/src/v3/systems/Relationship";
import { recordEarlyRelationship } from "../client/src/v4/StoryFlow";

// 正式约会增量（Dates.ts）：share 好感+10/信任+8，listen 好感+9/信任+10。
const DATE_SHARE = { affinity: 10, trust: 8 };
const DATE_LISTEN = { affinity: 9, trust: 10 };

/** 用真实主线场景与关系写入，模拟某角色 M/C/B 三场同一质量选择。 */
function mainline(leadId: string, choiceIndex: number): RelationshipState {
  let rel = initialRelationshipState();
  for (let day = 1; day <= 22; day++) {
    for (const scene of buildDayScenes(day)) {
      if (scene.leadId === leadId) rel = recordEarlyRelationship(rel, scene, choiceIndex);
    }
  }
  return rel;
}

describe("锁线门槛（gg 2026-12-18 降低：好感 24 / 信任 28）", () => {
  it("门槛常量为 24/28（旧 60/55 已取代）", () => {
    expect(LOCK_AFFINITY_THRESHOLD).toBe(24);
    expect(LOCK_TRUST_THRESHOLD).toBe(28);
  });

  it.each(NINE_LEADS.map((l) => l.id))("%s 主线全 positive 为好感 16 / 信任 22，单独不够锁线", (id) => {
    const rel = mainline(id, 0);
    expect(rel.leads[id].affinity).toBe(16);
    expect(rel.leads[id].trust).toBe(22);
    expect(rel.leads[id].positiveFlags.length).toBeGreaterThanOrEqual(1);
    expect(canLockRoute(rel, id).ok).toBe(false);
  });

  it.each(NINE_LEADS.map((l) => l.id))("%s 主线 positive + 1 次约会（两种回应）即可锁线且留余量", (id) => {
    const rel = mainline(id, 0);
    for (const gain of [DATE_SHARE, DATE_LISTEN]) {
      const dated = adjustRelation(rel, id, { ...gain, date: true });
      expect(dated.leads[id].affinity).toBeGreaterThan(LOCK_AFFINITY_THRESHOLD);
      expect(dated.leads[id].trust).toBeGreaterThan(LOCK_TRUST_THRESHOLD);
      expect(canLockRoute(dated, id).ok).toBe(true);
    }
  });

  it.each(NINE_LEADS.map((l) => l.id))("%s 主线 distant 为主 + 2 次约会仍不能锁线", (id) => {
    let rel = mainline(id, 2);
    expect(rel.leads[id].affinity).toBe(0);
    expect(rel.leads[id].trust).toBe(-9);
    rel = adjustRelation(rel, id, { ...DATE_SHARE, date: true });
    rel = adjustRelation(rel, id, { ...DATE_SHARE, date: true });
    expect(canLockRoute(rel, id).ok).toBe(false);
  });

  it("主线全 steady 同样获得正向旗标，约会补数值后可锁线（gg 2026-12-18 稳妥也能好结局）", () => {
    let rel = mainline("mikkel", 1);
    expect(rel.leads.mikkel.positiveFlags).toHaveLength(3);
    rel = adjustRelation(rel, "mikkel", { ...DATE_SHARE, date: true });
    rel = adjustRelation(rel, "mikkel", { ...DATE_SHARE, date: true });
    expect(rel.leads.mikkel.affinity).toBeGreaterThanOrEqual(LOCK_AFFINITY_THRESHOLD);
    expect(rel.leads.mikkel.trust).toBeGreaterThanOrEqual(LOCK_TRUST_THRESHOLD);
    expect(canLockRoute(rel, "mikkel").ok).toBe(true);
  });

  it("未达标原因与锁线选项明示门槛和差距", () => {
    const rel = mainline("davis", 0);
    expect(canLockRoute(rel, "davis").reason).toContain("还差 8");
    const summary = lockRequirementSummary(rel, "davis");
    expect(summary).toContain("好感 16/24");
    expect(summary).toContain("信任 22/28");
    expect(summary).toContain("约会可提升");
    const scene = buildLateScenes(23, rel)[0];
    const davisChoice = scene.choices.find((c) => c.id === "lock_davis")!;
    expect(davisChoice.preview).toContain("好感 16/24");
    expect(davisChoice.preview).toContain("信任 22/28");
  });
});
