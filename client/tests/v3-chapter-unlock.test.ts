import { describe, expect, it } from "vitest";
import {
  CHAPTERS, advanceChapter, evaluateChapter, initialUnlockState, mainEventId, LOCK_EVENT_ID,
  recordLockChoice,
  validateUnlockState, withCompletedMain, type UnlockState,
} from "../client/src/v3/systems/ChapterUnlock";

const s0 = initialUnlockState();

describe("30 天多条件章节解锁", () => {
  it("生成 30 个章节，每章至少一条解锁条件", () => {
    expect(CHAPTERS).toHaveLength(30);
    expect(CHAPTERS.every((c) => c.conditions.length > 0)).toBe(true);
    expect(CHAPTERS[0].day).toBe(1);
    expect(CHAPTERS[29].day).toBe(30);
  });

  it("条件类型覆盖全部 7 种解锁方式", () => {
    const kinds = new Set(CHAPTERS.flatMap((c) => c.conditions.map((x) => x.kind)));
    expect(kinds).toEqual(new Set(["main_quest", "side_quest", "affinity", "stamps", "city_explore", "hidden_event", "solo_challenge"]));
  });

  it("Day 1 默认可通过历史主线事件解锁", () => {
    expect(evaluateChapter(1, s0).unlocked).toBe(false);
    const s = withCompletedMain(s0, mainEventId(1, "davis", "M"));
    expect(evaluateChapter(1, s).unlocked).toBe(true);
  });

  it("支持非线性的替代解锁路径（支线 / 印章 / 城市探索 / 隐藏事件 / 独行挑战）", () => {
    // 关键伏笔（Day1 主线）必须保留；在此前提下验证五条非线性替代路径
    const foreshadow = { completedMain: [mainEventId(1, "davis", "M")] };
    const alternatives: UnlockState[] = [
      { ...s0, ...foreshadow, completedSides: ["side_day2"] },
      { ...s0, ...foreshadow, stamps: ["a"] },
      { ...s0, ...foreshadow, exploredCities: ["new_york"] },
      { ...s0, ...foreshadow, hiddenEvents: ["hidden_day2"] },
      { ...s0, ...foreshadow, soloChallenges: ["solo_day2"] },
    ];
    for (const s of alternatives) expect(evaluateChapter(2, s).unlocked).toBe(true);
  });

  it("关键伏笔不可被自由探索绕过", () => {
    const noForeshadow = { ...s0, stamps: Array.from({ length: 10 }, (_, i) => `s${i}`) };
    const ev = evaluateChapter(2, noForeshadow);
    expect(ev.foreshadowingOk).toBe(false);
    expect(ev.unlocked).toBe(false);
    expect(ev.reason).toContain("关键伏笔未完成");
  });

  it("Day 21 可由入场前条件解锁，锁线选择随后写入锁线伏笔", () => {
    const readyToEnter = { ...s0, currentDay: 20, stamps: ["1", "2", "3", "4", "5", "6"] };
    expect(evaluateChapter(21, readyToEnter).unlocked).toBe(true);
    const beforeChoice = { ...readyToEnter, currentDay: 21, affinity: { davis: 90 } };
    expect(evaluateChapter(22, beforeChoice).unlocked).toBe(false);
    const afterChoice = recordLockChoice(beforeChoice);
    expect(afterChoice.completedMain).toContain(LOCK_EVENT_ID);
    expect(evaluateChapter(22, afterChoice).unlocked).toBe(true);
  });

  it("好感度可解锁锁线后路线日，但需先完成锁线伏笔", () => {
    const noLock = { ...s0, currentDay: 21, affinity: { davis: 90 } };
    expect(evaluateChapter(22, noLock).unlocked).toBe(false);
    const withLock = { ...noLock, completedMain: ["nine_day21_lock"] };
    expect(evaluateChapter(22, withLock).unlocked).toBe(true);
  });

  it("顺序推进：未解锁章节不能跳过", () => {
    const r1 = advanceChapter(s0);
    expect(r1.ok).toBe(false);
    expect(r1.reason).toContain("未解锁");
    const s = withCompletedMain(s0, mainEventId(1, "davis", "M"));
    // Day2 的伏笔是 Day1 主线，且需要任一条件；给一枚印章
    const s2 = { ...s, stamps: ["a"] };
    const r2 = advanceChapter(s2);
    expect(r2.ok).toBe(true);
    expect(r2.state.currentDay).toBe(2);
  });

  it("存档校验：损坏数据回退到初始状态，不伪造进度", () => {
    expect(validateUnlockState(null).ok).toBe(false);
    expect(validateUnlockState({ schemaVersion: 2 }).ok).toBe(false);
    expect(validateUnlockState({ schemaVersion: 1, currentDay: 999 }).ok).toBe(false);
    expect(validateUnlockState({ schemaVersion: 1, currentDay: 1, stamps: [1, 2] }).state.stamps).toEqual([]);
    const good = validateUnlockState({ schemaVersion: 1, currentDay: 3, stamps: ["a"], affinity: { davis: 7, bad: NaN } });
    expect(good.ok).toBe(true);
    expect(good.state.currentDay).toBe(3);
    expect(good.state.affinity).toEqual({ davis: 7 });
  });
});
