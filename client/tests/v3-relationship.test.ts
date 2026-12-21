import { describe, expect, it } from "vitest";
import {
  addFlag, adjustRelation, advanceSolo, canLockRoute, finalizeEnding, initialRelationshipState,
  lockRoute, resolveEnding, validateRelationshipState, type RelationshipState,
} from "../client/src/v3/systems/Relationship";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import {
  buildLateScenes, routeDetailScene, applyLateChoice, ENDING_SCENE, type LateScene,
} from "../client/src/v3/systems/LateCampaign";

/** 构造一条达到锁线门槛的合法路线（九位男主通用）。 */
function qualified(id: string): RelationshipState {
  let s = initialRelationshipState();
  const lead = NINE_LEADS.find((l) => l.id === id)!;
  s = adjustRelation(s, id, { affinity: 70, trust: 80 });
  for (const f of lead.keyFlags.positive) s = adjustRelation(s, id, { positiveFlag: f });
  return s;
}

/** 完成锁线与 D 事件。 */
function locked(id: string): RelationshipState {
  let s = lockRoute(qualified(id), id);
  const scene = buildLateScenes(23, s)[0];
  const choice = scene.choices.find((c) => c.kind === "lock_d_clear")!;
  s = applyLateChoice(scene, choice, s).rel;
  return s;
}

describe("恋爱养成与关系阶段", () => {
  it("九位男主初始关系独立、互不串数值", () => {
    const s = initialRelationshipState();
    expect(Object.keys(s.leads)).toHaveLength(9);
    const next = adjustRelation(s, "davis", { affinity: 10, memory: "m" });
    expect(next.leads.davis.affinity).toBe(10);
    expect(next.leads.noah.affinity).toBe(0);
    expect(s.leads.davis.affinity).toBe(0); // 不可变
  });

  it("锁线门槛真实拦截：数值不足 / 缺旗标 / 有越界记录", () => {
    const s = initialRelationshipState();
    expect(canLockRoute(s, "davis").ok).toBe(false);
    expect(canLockRoute(adjustRelation(s, "davis", { affinity: 70, trust: 80 }), "davis").ok).toBe(false); // 缺旗标
    const withFlag = adjustRelation(adjustRelation(s, "davis", { affinity: 70, trust: 80 }), "davis", { positiveFlag: "truth_over_comfort" });
    expect(canLockRoute(withFlag, "davis").ok).toBe(true);
    expect(canLockRoute(adjustRelation(withFlag, "davis", { boundaryBroken: true }), "davis").ok).toBe(false);
  });

  it("锁线写入关系阶段与历史旗标，重复锁线被拒绝", () => {
    const s = lockRoute(qualified("noah"), "noah");
    expect(s.lockedLeadId).toBe("noah");
    expect(s.leads.noah.stage).toBe("locked");
    expect(s.flags).toContain("nine_day23_done");
    expect(lockRoute(s, "luca")).toBe(s);
  });
});

describe("Day 23–32 真实剧情场景", () => {
  it("Day23 锁线场景含九位男主 + 独行，共 10 个选项", () => {
    const scenes = buildLateScenes(23, initialRelationshipState());
    expect(scenes).toHaveLength(1);
    expect(scenes[0].id).toBe("nine_day23_lock");
    expect(scenes[0].text).toContain("锁线不是奖杯");
    expect(scenes[0].choices).toHaveLength(10);
    expect(scenes[0].choices.filter((c) => c.kind === "lock_lead")).toHaveLength(9);
  });

  it("Davis 锁线后进入 D 事件，不再补发 commitment_chosen（九人公平）", () => {
    let s = lockRoute(qualified("davis"), "davis");
    const d = buildLateScenes(23, s)[0];
    expect(d.id).toBe("nine_day23_davis_d");
    expect(d.text).toContain("共同承担的现实");
    const r = applyLateChoice(d, d.choices[0], s);
    expect(r.ok).toBe(true);
    expect(r.nextSceneId).toBeNull();
    expect(r.effectLines.join(" ")).not.toContain("commitment_chosen");
    expect(r.effectLines.join(" ")).toContain("明天启程回纽约");
    expect(r.rel.leads.davis.pivotalChoices).toContain("d_clear");
  });

  it("独行锁线完整：不选择任何人也可继续 Day24-31", () => {
    let s = initialRelationshipState();
    const hub = buildLateScenes(23, s)[0];
    const r = applyLateChoice(hub, hub.choices.find((c) => c.kind === "lock_single")!, s);
    s = r.rel;
    expect(s.flags).toContain("single_route");
    expect(s.soloProgress).toBe(1);
    const day22 = buildLateScenes(24, s)[0];
    expect(day22.choices.map((c) => c.kind)).toEqual(["route_single"]);
    const detail = routeDetailScene(24, s, day22.choices[0])!;
    expect(detail.text).toBe("独自抵达新加坡清晨");
    const step = applyLateChoice(detail, detail.choices[0], s);
    expect(step.rel.soloProgress).toBe(2);
  });

  it("锁线路线日：hub → 角色详情 → 真实路线文本 → 状态变更", () => {
    const s = locked("minato");
    const hub = buildLateScenes(25, s)[0];
    expect(hub.id).toBe("nine_day25_route");
    expect(hub.location).toContain("东京");
    expect(hub.choices.map((c) => c.kind)).toEqual(["route_lead"]);
    const detail = routeDetailScene(25, s, hub.choices[0])!;
    expect(detail.id).toBe("nine_day25_minato_route");
    expect(detail.text).toBe("学习共享无须完美的日常");
    const r = applyLateChoice(detail, detail.choices[0], s);
    expect(r.ok).toBe(true);
    expect(r.rel.flags).toContain("nine_route_day_25");
    expect(r.rel.leads.minato.trust).toBeGreaterThan(s.leads.minato.trust);
  });

  it("Day29 明确同意写入排他确认；请求暂停会写入 exclusivity_paused", () => {
    const s = locked("luca");
    const hub = buildLateScenes(29, s)[0];
    let detail = routeDetailScene(29, s, hub.choices[0])!;
    const clear = applyLateChoice(detail, detail.choices.find((c) => c.kind === "route_clear")!, s);
    expect(clear.rel.flags).toContain("exclusivity_confirmed");
    const pause = applyLateChoice(detail, detail.choices.find((c) => c.kind === "route_pause")!, s);
    expect(pause.rel.leads.luca.pivotalChoices).toContain("exclusivity_paused");
    detail = routeDetailScene(29, s, hub.choices[0])!;
    expect(detail.text).toBe("确认排他而不占有彼此");
  });

  it("Day32 最终章：共同继续 / 就此别过 / 独自返程三条真实选项，文案明示后果", () => {
    const s = locked("davis");
    const final = buildLateScenes(32, s)[0];
    expect(final.id).toBe("nine_day32_final");
    expect(final.location).toContain("新加坡");
    expect(final.text).toContain("所有印章汇成最后一页");
    expect(final.choices.map((c) => c.kind)).toEqual(["final_commit", "final_part", "final_self"]);
    const commit = final.choices.find((c) => c.kind === "final_commit")!;
    const part = final.choices.find((c) => c.kind === "final_part")!;
    const self = final.choices.find((c) => c.kind === "final_self")!;
    expect(commit.text).toContain("共同继续");
    expect(commit.preview).toContain("继续这段关系");
    // gg 2026-12-18 拍板：final_part 仍判 BE，文案须在选择前明示就此分开、关系结束。
    expect(part.text).toContain("就此别过");
    expect(part.text).toContain("结束这段关系");
    expect(part.text).not.toContain("和平告别");
    expect(part.preview).toContain("两人分开");
    expect(part.preview).toContain("不再共同继续");
    expect(part.preview).toContain("离别结局（BE）");
    // gg 2026-12-18 拍板：已锁线选 final_self 是好好告别后独自返程，
    // 文案明示告别，结局按独行完整度判定（不再直送 single_he）。
    expect(self.text).toContain("好好告别后独自返程");
    expect(self.preview).toContain("当面好好告别");
    expect(self.preview).toContain("不进入共同继续");
    expect(self.preview).toContain("独行完整度");
    const parted = applyLateChoice(final, part, s);
    expect(parted.message).toContain("就此别过");
    expect(parted.effectLines.join(" ")).toContain("两人分开");
    expect(parted.rel.endingId).toBe("be");
    expect(resolveEnding(parted.rel).description).toContain("主动选择就此别过");
    expect(ENDING_SCENE.text).toContain("护照完成结算");
  });
});

describe("多结局判定（历史优先级）", () => {
  it("九位男主全部可达 HE（final_commit + 三正向旗标 + 边界 0 + 排他已确认）", () => {
    for (const lead of NINE_LEADS) {
      const s = addFlag(addFlag(locked(lead.id), "exclusivity_confirmed"), "final_commit");
      const result = finalizeEnding(s);
      expect(result.endingId, `${lead.id} HE`).toBe("he");
      expect(resolveEnding(s).id).toBe("he");
    }
  });

  it("final_part 阻断 HE → BE", () => {
    const s = addFlag(locked("davis"), "final_part");
    expect(resolveEnding(s).id).toBe("be");
  });

  it("exclusivity_paused 阻断 HE", () => {
    let s = locked("luca");
    s = adjustRelation(s, "luca", { pivotalChoice: "exclusivity_paused" });
    s = addFlag(s, "final_commit");
    expect(resolveEnding(s).id).not.toBe("be");
    expect(resolveEnding(s).id).not.toBe("he");
  });

  it("独行 5 段进度 + final_self 触发独行好结局", () => {
    let s = initialRelationshipState();
    s = addFlag(s, "single_route");
    for (let i = 0; i < 5; i++) s = advanceSolo(s, `solo${i}`);
    s = addFlag(s, "final_self");
    expect(resolveEnding(s).id).toBe("single_he");
  });

  it("memory_burn 已移除：残留旗标不再触发隐藏结局", () => {
    const s = addFlag(addFlag(addFlag(locked("noah"), "exclusivity_confirmed"), "final_commit"), "memory_burn");
    expect(resolveEnding(s).id).toBe("he");
  });

  it("结局锁定后不可改变", () => {
    const s = finalizeEnding(addFlag(addFlag(locked("elian"), "exclusivity_confirmed"), "final_commit"));
    expect(s.endingLocked).toBe(true);
    expect(resolveEnding(addFlag(s, "memory_burn")).id).toBe("he");
  });
});

describe("存档校验", () => {
  it("损坏数据回退初始状态，不伪造路线或结局", () => {
    expect(validateRelationshipState(null).ok).toBe(false);
    expect(validateRelationshipState({ schemaVersion: 2 }).ok).toBe(false);
    const bad = validateRelationshipState({ schemaVersion: 1, leads: { davis: { affinity: NaN, trust: -5, stage: "hacked" } }, lockedLeadId: "unknown", endingId: "xxx" });
    expect(bad.ok).toBe(true);
    expect(bad.state.leads.davis.affinity).toBe(0);
    expect(bad.state.leads.davis.stage).toBe("acquaintance");
    expect(bad.state.lockedLeadId).toBeNull();
    expect(bad.state.endingId).toBeNull();
  });
});
