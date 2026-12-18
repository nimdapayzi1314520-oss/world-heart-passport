import { describe, expect, it } from "vitest";
import { getLead } from "../client/src/v3/codex/NineLeads";
import { applyLateChoice, buildLateScenes, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import {
  addFlag, adjustRelation, hasExclusivityConfirmed, initialRelationshipState,
  isExclusivityPaused, lockRoute, resolveEnding, type RelationshipState,
} from "../client/src/v3/systems/Relationship";
import { recordEarlyRelationship } from "../client/src/v4/StoryFlow";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";

// gg 2026-12-18 拍板：Day29 排他确认暂缓后，Day31 给一次补确认机会；
// 两次都不确认才无法进入好结局；HE 判定同时核查 exclusivity_confirmed。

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

/** Day23 锁线 → D clear → Day24–31 路线（按 routeChoices，其余 clear）→ Day32 共同继续。 */
function playLate(
  rel: RelationshipState,
  leadId: string,
  routeChoices: Readonly<Record<number, "clear" | "pause">>,
): RelationshipState {
  let next = rel;
  const lockScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === `lock_${leadId}`)!, next).rel;
  const dScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(dScene, dScene.choices.find((c) => c.id === "clear")!, next).rel;
  for (let day = 24; day <= 31; day++) {
    const hub = buildLateScenes(day, next)[0];
    const detail = routeDetailScene(day, next, hub.choices[0])!;
    next = applyLateChoice(detail, detail.choices.find((c) => c.id === (routeChoices[day] ?? "clear"))!, next).rel;
  }
  const finalScene = buildLateScenes(32, next)[0];
  return applyLateChoice(finalScene, finalScene.choices.find((c) => c.kind === "final_commit")!, next).rel;
}

/** 推进到 Day31 路线详情（Day29 按给定选择，其余 clear），返回详情场景与状态。 */
function atDay31(day29Choice: "clear" | "pause") {
  let next = readyToLock("davis");
  const lockScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === "lock_davis")!, next).rel;
  const dScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(dScene, dScene.choices.find((c) => c.id === "clear")!, next).rel;
  for (let day = 24; day <= 30; day++) {
    const hub = buildLateScenes(day, next)[0];
    const detail = routeDetailScene(day, next, hub.choices[0])!;
    next = applyLateChoice(detail, detail.choices.find((c) => c.id === (day === 29 ? day29Choice : "clear"))!, next).rel;
  }
  const hub = buildLateScenes(31, next)[0];
  return { rel: next, detail: routeDetailScene(31, next, hub.choices[0])! };
}

describe("Day29 暂缓后 Day31 补确认（gg 2026-12-18）", () => {
  it("Day29 暂缓选项 preview 明示补确认规则", () => {
    let next = readyToLock("davis");
    const lockScene = buildLateScenes(23, next)[0];
    next = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === "lock_davis")!, next).rel;
    const hub = buildLateScenes(29, next)[0];
    const detail = routeDetailScene(29, next, hub.choices[0])!;
    const pause = detail.choices.find((c) => c.id === "pause")!;
    expect(pause.preview).toContain("Day31 还有一次补确认机会");
    expect(pause.preview).toContain("两次都不确认则无法进入好结局");
  });

  it("暂缓 → Day31 补确认 → 可 HE，暂缓状态清除", () => {
    const { rel, detail } = atDay31("pause");
    expect(isExclusivityPaused(rel, "davis")).toBe(true);
    const clear = detail.choices.find((c) => c.id === "clear")!;
    expect(clear.text).toContain("补确认");
    expect(clear.preview).toContain("最后一次补确认机会");
    const pause = detail.choices.find((c) => c.id === "pause")!;
    expect(pause.preview).toContain("再不确认，将无法进入好结局");

    const done = playLate(readyToLock("davis"), "davis", { 29: "pause", 31: "clear" });
    expect(hasExclusivityConfirmed(done, "davis")).toBe(true);
    expect(isExclusivityPaused(done, "davis")).toBe(false);
    expect(done.leads.davis.pivotalChoices).not.toContain("exclusivity_paused");
    expect(done.endingId).toBe("he");
  });

  it("暂缓 → Day31 再暂缓 → 非 HE", () => {
    const done = playLate(readyToLock("davis"), "davis", { 29: "pause", 31: "pause" });
    expect(hasExclusivityConfirmed(done, "davis")).toBe(false);
    expect(isExclusivityPaused(done, "davis")).toBe(true);
    expect(done.endingId).not.toBe("he");
    expect(done.endingId).toBe("ne");
  });

  it("Day29 直接确认 → HE 不回归，Day31 是普通 clear 不是补确认", () => {
    const { rel, detail } = atDay31("clear");
    expect(hasExclusivityConfirmed(rel, "davis")).toBe(true);
    expect(detail.choices.find((c) => c.id === "clear")!.text).not.toContain("补确认");
    const done = playLate(readyToLock("davis"), "davis", {});
    expect(done.endingId).toBe("he");
  });

  it("从未确认的异常状态（无 paused 也无 confirmed）→ 非 HE", () => {
    let s = initialRelationshipState();
    s = adjustRelation(s, "davis", { affinity: 70, trust: 80 });
    for (const f of getLead("davis")!.keyFlags.positive) s = adjustRelation(s, "davis", { positiveFlag: f });
    s = lockRoute(s, "davis");
    s = addFlag(s, "final_commit");
    expect(hasExclusivityConfirmed(s, "davis")).toBe(false);
    expect(isExclusivityPaused(s, "davis")).toBe(false);
    expect(resolveEnding(s).id).not.toBe("he");
  });
});
