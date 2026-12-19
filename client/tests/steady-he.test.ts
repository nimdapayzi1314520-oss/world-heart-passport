import { describe, expect, it } from "vitest";
import { getLead } from "../client/src/v3/codex/NineLeads";
import { initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";
import { applyDayChoice, buildDayScenes } from "../client/src/v3/systems/DayScene";
import { initialFreeRoamState } from "../client/src/v3/systems/FreeRoam";
import { applyLateChoice, buildLateScenes, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import {
  addFlag, adjustRelation, canLockRoute, HE_AFFINITY_THRESHOLD, HE_TRUST_THRESHOLD,
  initialRelationshipState, resolveEnding, type RelationshipState,
} from "../client/src/v3/systems/Relationship";
import { recordEarlyRelationship } from "../client/src/v4/StoryFlow";

// 选项下标：0 positive（主动靠近）/ 1 steady（先倾听）/ 2 distant（保持距离）。
// 正式约会增量（Dates.ts）：share 好感+10/信任+8，listen 好感+9/信任+10。
const DATE_SHARE = { affinity: 10, trust: 8 };
const DATE_LISTEN = { affinity: 9, trust: 10 };

/** 用真实主线场景模拟某角色 M/C/B 三场的选择序列（按出现顺序）。 */
function mainline(leadId: string, choices: readonly number[]): RelationshipState {
  let rel = initialRelationshipState();
  let i = 0;
  for (let day = 1; day <= 22; day++) {
    for (const scene of buildDayScenes(day)) {
      // 只模拟 M/C/B 数值场；T/R 零数值场不占选择序列。
      if (scene.leadId === leadId && scene.numeric) rel = recordEarlyRelationship(rel, scene, choices[i++]);
    }
  }
  expect(i).toBe(3);
  return rel;
}

function date(rel: RelationshipState, leadId: string, gain: typeof DATE_SHARE, times: number): RelationshipState {
  let next = rel;
  for (let i = 0; i < times; i++) next = adjustRelation(next, leadId, { ...gain, date: true });
  return next;
}

/** Day23 锁线 → D 事件 → Day24–31 路线 → Day32 共同继续，全部走真实场景函数。 */
function playLate(
  rel: RelationshipState,
  leadId: string,
  dChoice: "clear" | "steady",
  routeChoices: Readonly<Record<number, "clear" | "pause">>,
): RelationshipState {
  let next = rel;
  const lockScene = buildLateScenes(23, next)[0];
  const lockResult = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === `lock_${leadId}`)!, next);
  expect(lockResult.ok).toBe(true);
  next = lockResult.rel;
  const dScene = buildLateScenes(23, next)[0];
  next = applyLateChoice(dScene, dScene.choices.find((c) => c.id === dChoice)!, next).rel;
  for (let day = 24; day <= 31; day++) {
    const hub = buildLateScenes(day, next)[0];
    const detail = routeDetailScene(day, next, hub.choices[0])!;
    next = applyLateChoice(detail, detail.choices.find((c) => c.id === (routeChoices[day] ?? "clear"))!, next).rel;
  }
  const finalScene = buildLateScenes(32, next)[0];
  next = applyLateChoice(finalScene, finalScene.choices.find((c) => c.kind === "final_commit")!, next).rel;
  return next;
}

describe("稳妥选择也能拿好结局（gg 2026-12-18）", () => {
  it("HE 数值门槛为好感 45 / 信任 55（旧 55/65 已取代）", () => {
    expect(HE_AFFINITY_THRESHOLD).toBe(45);
    expect(HE_TRUST_THRESHOLD).toBe(55);
  });

  it("steady 与 positive 一样获得正向核心旗标（关系层与 DayScene 两条记录路径一致）", () => {
    const rel = mainline("mikkel", [1, 1, 1]);
    expect(rel.leads.mikkel.affinity).toBe(10);
    expect(rel.leads.mikkel.trust).toBe(16);
    expect(rel.leads.mikkel.positiveFlags).toEqual(getLead("mikkel")!.keyFlags.positive);

    const scene = buildDayScenes(1).find((s) => s.leadId === "davis")!;
    const flag = getLead("davis")!.keyFlags.positive[0];
    const steady = applyDayChoice(scene, 1, initialUnlockState(), initialFreeRoamState());
    expect(steady.unlock.hiddenEvents).toContain(`flag_${flag}`);
    expect(steady.effectLines.join(" ")).toContain("正向旗标");
    const distant = applyDayChoice(scene, 2, initialUnlockState(), initialFreeRoamState());
    expect(distant.unlock.hiddenEvents).not.toContain(`flag_${flag}`);
  });

  it("全 steady 主线 + 2 次约会 + D steady + 路线 7 clear/1 pause → HE（51/63）", () => {
    let rel = date(mainline("mikkel", [1, 1, 1]), "mikkel", DATE_SHARE, 2);
    expect(canLockRoute(rel, "mikkel").ok).toBe(true);
    rel = playLate(rel, "mikkel", "steady", { 24: "pause" });
    expect(rel.leads.mikkel.affinity).toBe(51);
    expect(rel.leads.mikkel.trust).toBe(63);
    expect(rel.endingId).toBe("he");
  });

  it("全 steady 主线 + 2 次 listen 约会 + D steady + 路线全 clear → HE（52/69）", () => {
    const rel = playLate(date(mainline("mikkel", [1, 1, 1]), "mikkel", DATE_LISTEN, 2), "mikkel", "steady", {});
    expect(rel.leads.mikkel.affinity).toBe(52);
    expect(rel.leads.mikkel.trust).toBe(69);
    expect(rel.endingId).toBe("he");
  });

  it("多次 steady 混合主线（steady/steady/positive）+ 2 次约会 + D steady + 路线 6 clear/2 pause → HE（50/63）", () => {
    const rel = playLate(date(mainline("davis", [1, 1, 0]), "davis", DATE_SHARE, 2), "davis", "steady", { 24: "pause", 25: "pause" });
    expect(rel.leads.davis.affinity).toBe(50);
    expect(rel.leads.davis.trust).toBe(63);
    expect(rel.endingId).toBe("he");
  });

  it("原 positive 路径不回归：全 positive + 1 次约会 + D clear + 路线全 clear → HE（55/64）", () => {
    const rel = playLate(date(mainline("davis", [0, 0, 0]), "davis", DATE_SHARE, 1), "davis", "clear", {});
    expect(rel.leads.davis.affinity).toBe(55);
    expect(rel.leads.davis.trust).toBe(64);
    expect(rel.endingId).toBe("he");
  });

  it("distant 为主达不到 HE：锁不了线，强加 final_commit 也不是 HE", () => {
    const mixed = date(mainline("davis", [2, 2, 0]), "davis", DATE_SHARE, 2);
    expect(mixed.leads.davis.affinity).toBe(24);
    expect(mixed.leads.davis.trust).toBe(18);
    expect(canLockRoute(mixed, "davis").ok).toBe(false);

    const allDistant = date(mainline("davis", [2, 2, 2]), "davis", DATE_SHARE, 2);
    expect(allDistant.leads.davis.positiveFlags).toHaveLength(0);
    expect(canLockRoute(allDistant, "davis").ok).toBe(false);
    expect(resolveEnding(addFlag(allDistant, "final_commit")).id).not.toBe("he");
  });

  it("路线 pause-到底达不到 HE（数值不足且排他暂缓，暂缓规则未改）", () => {
    const pauseAll = Object.fromEntries([24, 25, 26, 27, 28, 29, 30, 31].map((d) => [d, "pause" as const]));
    const rel = playLate(date(mainline("davis", [0, 0, 0]), "davis", DATE_SHARE, 2), "davis", "clear", pauseAll);
    expect(rel.leads.davis.affinity).toBe(41);
    expect(rel.flags).toContain("nine_route_day_29");
    expect(rel.endingId).not.toBe("he");
    expect(rel.endingId).toBe("ne");
  });
});
