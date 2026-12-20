/**
 * Codex 审核（PR #9）玩法守卫类问题 3/4/5/7/8 的回归测试。
 * 3 隐藏恋爱支线绕过路线限制；4 约会副本奖励口径与汇合下标；
 * 5 社交无限回精力；7 印章按数组长度重复计数；
 * 8 锁人改独行计分锁定现行规则（不改判定）。
 */
import { describe, expect, it } from "vitest";
import { getLead } from "../client/src/v3/codex/NineLeads";
import { evaluateChapter, initialUnlockState } from "../client/src/v3/systems/ChapterUnlock";
import { beginDate, dateSpotFor } from "../client/src/v3/systems/Dates";
import { initialFreeRoamState } from "../client/src/v3/systems/FreeRoam";
import { applyLateChoice, buildLateScenes, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import {
  adjustRelation, initialRelationshipState, SINGLE_HE_PROGRESS_THRESHOLD,
  type RelationshipState,
} from "../client/src/v3/systems/Relationship";
import { runSideActivity } from "../client/src/v3/systems/SideActivities";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";
import { initialGameData } from "../client/src/v4/SaveSystem";
import { advanceStory } from "../client/src/v4/StoryFlow";

const met = (...ids: string[]) => ({
  ...initialUnlockState(),
  completedMain: ids.map((id) => `nine_day1_${id}_m`),
});

/** 纽约、已初遇 Davis、好感 41、两枚正旗、已发现隐藏地点：隐藏剧情的正常触发条件。 */
function hiddenRomanceFixture() {
  const free = { ...initialFreeRoamState(), activeLeadId: "davis", hiddenPlaces: ["hidden_spot"] };
  let rel = adjustRelation(initialRelationshipState(), "davis", { affinity: 41, positiveFlag: "flag_a" });
  rel = adjustRelation(rel, "davis", { positiveFlag: "flag_b" });
  return { free, unlock: met("davis"), rel };
}

describe("3 隐藏恋爱支线与正式约会共用路线守卫", () => {
  it("独行 / 锁他人 / 已结算时拒绝，且不加好感不增约会数", () => {
    const { free, unlock, rel } = hiddenRomanceFixture();
    const blocked: RelationshipState[] = [
      { ...rel, flags: [...rel.flags, "single_route"] },
      { ...rel, lockedLeadId: "noah" },
      { ...rel, endingLocked: true, endingId: "ne" },
    ];
    for (const r of blocked) {
      const out = runSideActivity("hidden_romance", free, unlock, {}, r);
      expect(out.ok).toBe(false);
      expect(out.rel.leads.davis.affinity).toBe(41);
      expect(out.rel.leads.davis.dates).toBe(0);
      expect(out.unlock.completedSides).not.toContain("hidden_romance_davis");
    }
  });

  it("未锁线与锁本人时正常触发，不误杀", () => {
    const { free, unlock, rel } = hiddenRomanceFixture();
    const open = runSideActivity("hidden_romance", free, unlock, {}, rel);
    expect(open.ok, open.message).toBe(true);
    expect(open.rel.leads.davis.affinity).toBe(49);
    expect(open.rel.leads.davis.dates).toBe(1);
    const lockedSelf = runSideActivity("hidden_romance", free, unlock, {}, { ...rel, lockedLeadId: "davis" });
    expect(lockedSelf.ok, lockedSelf.message).toBe(true);
    expect(lockedSelf.rel.leads.davis.affinity).toBe(49);
  });
});

describe("4 约会副本奖励口径与汇合下标校验", () => {
  it("副本约会给 rel 好感（与占用正式约会机会一致），free/rel 同步 +6", () => {
    const free = initialFreeRoamState();
    const rel = initialRelationshipState();
    const out = runSideActivity("date_dungeon", free, met("davis"), { leadId: "davis", placeIndex: 0 }, rel);
    expect(out.ok, out.message).toBe(true);
    expect(out.freeRoam.affinity.davis).toBe(6);
    expect(out.rel.leads.davis.affinity).toBe(6);
    expect(out.rel.leads.davis.dates).toBe(1);
    expect(out.freeRoam.funds).toBe(free.funds - 20);
    // 占用正式机会的另一面：同日正式约会仍被挡（口径统一后不再白占）。
    const formal = beginDate(
      { free: out.freeRoam, unlock: out.unlock, rel: out.rel },
      "davis",
      dateSpotFor("davis")!,
    );
    expect(formal.ok).toBe(false);
    expect(formal.message).toContain("已经和他约过");
  });

  it("汇合点合法下标成功且写汇合地点 ID token，不写数字下标 token", () => {
    const free = { ...initialFreeRoamState(22), cityId: "singapore_city" };
    const unlock = { ...met("davis"), currentDay: 22 };
    const out = runSideActivity("date_dungeon", free, unlock, { leadId: "davis", placeIndex: 0 }, initialRelationshipState());
    expect(out.ok, out.message).toBe(true);
    expect(out.rel.leads.davis.affinity).toBe(6);
    expect(out.unlock.completedSides).toContain("date_davis_convergence");
    expect(out.unlock.hiddenEvents).toContain("date_spot_convergence");
    expect(out.unlock.completedSides).not.toContain("date_davis_0");
    expect(out.freeRoam.souvenirs.join(" ")).toContain("新加坡 · 海边夜间栈道");
  });

  it("汇合点非法下标（-99 / 越界 / 非整数）拒绝：不扣费、不写 token、不加好感", () => {
    const free = { ...initialFreeRoamState(22), cityId: "singapore_city" };
    const unlock = { ...met("davis"), currentDay: 22 };
    for (const placeIndex of [-99, -1, 1, 99, 0.5, Number.NaN]) {
      const out = runSideActivity("date_dungeon", free, unlock, { leadId: "davis", placeIndex }, initialRelationshipState());
      expect(out.ok, `placeIndex=${placeIndex}`).toBe(false);
      expect(out.freeRoam.funds).toBe(free.funds);
      expect(out.freeRoam.energy).toBe(free.energy);
      expect(out.unlock.completedSides).toEqual(unlock.completedSides);
      expect(out.unlock.hiddenEvents).toEqual(unlock.hiddenEvents);
      expect(out.rel.leads.davis.affinity).toBe(0);
    }
  });

  it("非汇合非法下标同样拒绝且不扣费不写 token", () => {
    const free = initialFreeRoamState();
    const unlock = met("davis");
    for (const placeIndex of [-1, 99, 1.5, Number.NaN]) {
      const out = runSideActivity("date_dungeon", free, unlock, { leadId: "davis", placeIndex }, initialRelationshipState());
      expect(out.ok, `placeIndex=${placeIndex}`).toBe(false);
      expect(out.freeRoam.funds).toBe(free.funds);
      expect(out.unlock.completedSides).toEqual(unlock.completedSides);
    }
  });
});

describe("5 社交事件同一天只能回一次精力", () => {
  it("首次社交正常回精力，同日重复不再回，跨天重置", () => {
    const free = { ...initialFreeRoamState(), energy: 0, npcTalks: ["npc_a"] };
    const first = runSideActivity("social_event", free, initialUnlockState());
    expect(first.ok, first.message).toBe(true);
    expect(first.freeRoam.energy).toBe(1);
    let cur = first;
    for (let i = 0; i < 20; i++) {
      cur = runSideActivity("social_event", cur.freeRoam, cur.unlock);
      expect(cur.ok).toBe(false);
    }
    expect(cur.freeRoam.energy).toBe(1);
    const nextDay = runSideActivity(
      "social_event",
      { ...first.freeRoam, day: first.freeRoam.day + 1, energy: 0 },
      first.unlock,
    );
    expect(nextDay.ok, nextDay.message).toBe(true);
    expect(nextDay.freeRoam.energy).toBe(1);
  });
});

describe("7 印章按集合计数，重复同一枚不过关", () => {
  it("ChapterUnlock：同一印章重复六次不满足 Day23 印章门槛，六枚不同才满足", () => {
    const dup = { ...initialUnlockState(), currentDay: 22, stamps: Array.from({ length: 6 }, () => "同一枚印章") };
    const ev = evaluateChapter(23, dup);
    expect(ev.unlocked).toBe(false);
    expect(ev.results.find((r) => r.condition.kind === "stamps")?.detail).toContain("印章 1 / 6");
    const distinct = { ...dup, stamps: Array.from({ length: 6 }, (_, i) => `stamp_${i}`) };
    expect(evaluateChapter(23, distinct).unlocked).toBe(true);
  });

  it("StoryFlow Day22→23：重复印章挡住推进，六枚不同正常推进", () => {
    const base = initialGameData();
    const done22 = buildDayScenes(22).map((s) => s.id);
    const dup = {
      ...base,
      unlock: { ...base.unlock, currentDay: 22, completedMain: done22, stamps: Array.from({ length: 6 }, () => "同一枚印章") },
    };
    expect(advanceStory(dup).ok).toBe(false);
    const distinct = {
      ...base,
      unlock: { ...base.unlock, currentDay: 22, completedMain: done22, stamps: Array.from({ length: 6 }, (_, i) => `stamp_${i}`) },
    };
    const advanced = advanceStory(distinct);
    expect(advanced.ok, advanced.reason).toBe(true);
    expect(advanced.state.currentDay).toBe(23);
  });
});

describe("8 锁人改独行计分：锁定现行规则（阈值不变）", () => {
  it("Day23 锁人后 Day32 改独行只得 1/5，判 ne；完整独行必过 5 判 single_he", () => {
    expect(SINGLE_HE_PROGRESS_THRESHOLD).toBe(5);
    // 锁人路径：满足锁线门槛 → 锁 Davis → D clear → 路线段全 clear → Day32 好好告别改独行。
    let rel = adjustRelation(initialRelationshipState(), "davis", {
      affinity: 30, trust: 35, positiveFlag: getLead("davis")!.keyFlags.positive[0],
    });
    const lockScene = buildLateScenes(23, rel)[0];
    rel = applyLateChoice(lockScene, lockScene.choices.find((c) => c.id === "lock_davis")!, rel).rel;
    const dScene = buildLateScenes(23, rel)[0];
    rel = applyLateChoice(dScene, dScene.choices.find((c) => c.id === "clear")!, rel).rel;
    for (let day = 24; day <= 31; day++) {
      const hub = buildLateScenes(day, rel)[0];
      const detail = routeDetailScene(day, rel, hub.choices[0])!;
      rel = applyLateChoice(detail, detail.choices.find((c) => c.id === "clear")!, rel).rel;
    }
    expect(rel.soloProgress).toBe(0);
    const finalScene = buildLateScenes(32, rel)[0];
    const farewell = applyLateChoice(finalScene, finalScene.choices.find((c) => c.kind === "final_self")!, rel);
    expect(farewell.rel.soloProgress).toBe(1);
    expect(farewell.rel.endingId).toBe("ne");

    // 完整独行：Day23 lock_single + Day24–31 独行记录 + Day32 独自返程，必过阈值。
    let solo = initialRelationshipState();
    const soloLock = buildLateScenes(23, solo)[0];
    solo = applyLateChoice(soloLock, soloLock.choices.find((c) => c.id === "lock_single")!, solo).rel;
    for (let day = 24; day <= 31; day++) {
      const hub = buildLateScenes(day, solo)[0];
      const detail = routeDetailScene(day, solo, hub.choices[0])!;
      solo = applyLateChoice(detail, detail.choices[0], solo).rel;
    }
    const soloFinal = buildLateScenes(32, solo)[0];
    const done = applyLateChoice(soloFinal, soloFinal.choices.find((c) => c.kind === "final_self")!, solo);
    expect(done.rel.soloProgress).toBeGreaterThanOrEqual(SINGLE_HE_PROGRESS_THRESHOLD);
    expect(done.rel.endingId).toBe("single_he");
  });
});
