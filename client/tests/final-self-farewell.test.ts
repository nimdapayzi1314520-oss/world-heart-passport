import { describe, expect, it } from "vitest";
import { getLead } from "../client/src/v3/codex/NineLeads";
import { applyLateChoice, buildLateScenes, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import {
  addFlag, adjustRelation, advanceSolo, initialRelationshipState, resolveEnding,
  SINGLE_HE_PROGRESS_THRESHOLD, type RelationshipState,
} from "../client/src/v3/systems/Relationship";
import { recordEarlyRelationship } from "../client/src/v4/StoryFlow";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";

// gg 2026-12-18 拍板：锁线后允许改独行，但要好好告别再走；
// 结局按独行完整度判定（阈值 SINGLE_HE_PROGRESS_THRESHOLD），
// 不再由 final_self 直送 single_he，未达阈值判普通旅行结局 ne、不判 BE。

/** 主线全 positive（16/22）+ 2 次 share 约会（+10/+8）→ 可锁线。 */
function readyToLock(leadId: string): RelationshipState {
  let rel = initialRelationshipState();
  for (let day = 1; day <= 22; day++) {
    for (const scene of buildDayScenes(day)) {
      if (scene.leadId === leadId) rel = recordEarlyRelationship(rel, scene, 0);
    }
  }
  for (let i = 0; i < 2; i++) rel = adjustRelation(rel, leadId, { affinity: 10, trust: 8, date: true });
  return rel;
}

/** Day23 锁线 → D clear → Day24–31 路线全 clear，停在 Day32 选择前。 */
function lockedAtDay32(leadId: string): RelationshipState {
  let next = readyToLock(leadId);
  const lockScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === `lock_${leadId}`)!, next).rel;
  const dScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(dScene, dScene.choices.find((c) => c.id === "clear")!, next).rel;
  for (let day = 24; day <= 31; day++) {
    const hub = buildLateScenes(day, next)[0];
    const detail = routeDetailScene(day, next, hub.choices[0])!;
    next = applyLateChoice(detail, detail.choices.find((c) => c.id === "clear")!, next).rel;
  }
  return next;
}

describe("锁线后改独行：好好告别 + 按独行完整度判定（gg 2026-12-18）", () => {
  it("Day32 选项文案明示好好告别与独行完整度结算", () => {
    const rel = lockedAtDay32("davis");
    const name = getLead("davis")!.name;
    const self = buildLateScenes(32, rel)[0].choices.find((c) => c.kind === "final_self")!;
    expect(self.text).toBe(`与 ${name} 好好告别后独自返程`);
    expect(self.preview).toContain("当面好好告别");
    expect(self.preview).toContain("独行完整度");
    expect(self.preview).toContain(`1 / ${SINGLE_HE_PROGRESS_THRESHOLD}`);
  });

  it("锁线 + final_self + 独行完整度低 → ne（非 single_he、非 BE），告别落盘", () => {
    const rel = lockedAtDay32("davis");
    const name = getLead("davis")!.name;
    expect(rel.soloProgress).toBe(0);
    const finalScene = buildLateScenes(32, rel)[0];
    const r = applyLateChoice(finalScene, finalScene.choices.find((c) => c.kind === "final_self")!, rel);
    expect(r.ok).toBe(true);
    expect(r.rel.soloProgress).toBe(1);
    expect(r.rel.endingId).toBe("ne");
    expect(r.rel.endingId).not.toBe("single_he");
    expect(r.rel.endingId).not.toBe("be");
    expect(r.message).toContain("好好告别后独自返程");
    expect(r.effectLines.join(" ")).toContain("好好告别");
    expect(r.effectLines.join(" ")).toContain(`独行进度 1 / ${SINGLE_HE_PROGRESS_THRESHOLD}`);
    // 对方有存在感：告别写入对方记忆与独行记忆，关系阶段 parted。
    expect(r.rel.leads.davis.memories.join(" ")).toContain("好好告别");
    expect(r.rel.leads.davis.stage).toBe("parted");
    expect(r.rel.soloMemories).toContain(`与 ${name} 好好告别后独自返程`);
    const ending = resolveEnding(r.rel);
    expect(ending.id).toBe("ne");
    expect(ending.description).toContain("好好告别");
    expect(ending.reason).toContain("未达到独行好结局阈值");
  });

  it("锁线 + final_self + 独行完整度达到阈值 → single_he", () => {
    let rel = lockedAtDay32("luca");
    for (let i = 0; i < SINGLE_HE_PROGRESS_THRESHOLD - 1; i++) rel = advanceSolo(rel, `solo${i}`);
    const finalScene = buildLateScenes(32, rel)[0];
    const self = finalScene.choices.find((c) => c.kind === "final_self")!;
    expect(self.preview).toContain(`${SINGLE_HE_PROGRESS_THRESHOLD} / ${SINGLE_HE_PROGRESS_THRESHOLD}`);
    const r = applyLateChoice(finalScene, self, rel);
    expect(r.rel.soloProgress).toBe(SINGLE_HE_PROGRESS_THRESHOLD);
    expect(r.rel.endingId).toBe("single_he");
    expect(resolveEnding(r.rel).description).toContain("好好告别");
  });

  it("判定器：final_self 本身不再直送 single_he", () => {
    let s = addFlag(initialRelationshipState(), "final_self");
    expect(resolveEnding(s).id).toBe("ne");
    for (let i = 0; i < SINGLE_HE_PROGRESS_THRESHOLD; i++) s = advanceSolo(s, `solo${i}`);
    expect(resolveEnding(s).id).toBe("single_he");
  });

  it("Day23 起独行线正常路径不回归：Day32 final_self → single_he", () => {
    let next = initialRelationshipState();
    const lockScene = buildLateScenes(23, next)[0];
    next = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === "lock_single")!, next).rel;
    for (let day = 24; day <= 31; day++) {
      const hub = buildLateScenes(day, next)[0];
      const detail = routeDetailScene(day, next, hub.choices[0])!;
      next = applyLateChoice(detail, detail.choices[0], next).rel;
    }
    expect(next.soloProgress).toBe(9);
    const finalScene = buildLateScenes(32, next)[0];
    const self = finalScene.choices.find((c) => c.kind === "final_self")!;
    expect(self.text).toBe("独自完成返程");
    const r = applyLateChoice(finalScene, self, next);
    expect(r.rel.soloProgress).toBe(10);
    expect(r.rel.endingId).toBe("single_he");
    expect(r.message).toBe("独自完成返程");
  });
});
