/**
 * 自主完成第 3 批「剧情补写」覆盖测试（2026-12-19）。
 * 校验：29 场核心 / 9 场 D / 路线 72+独行 8 / 结局 4 / 手机 3 阶段×9 人
 * 全部有对白与选项回应；restored 主题句逐字保留；手机多轮按阶段解锁。
 */
import { describe, expect, it } from "vitest";
import { NINE_LEADS, SINGLE_ROUTE_LINES, getLead } from "../client/src/v3/codex/NineLeads";
import { getLore } from "../client/src/v3/codex/CharacterLore";
import { TIMELINE_PAIRS } from "../client/src/v3/codex/WorldAtlas";
import {
  CORE_SCRIPTS, D_SCRIPTS, ENDING_SCRIPTS, PHONE_EXTRA, ROUTE_SCRIPTS, SINGLE_SCRIPTS, scriptStats,
} from "../client/src/v3/codex/scripts/index";
import { buildDayScenes } from "../client/src/v3/systems/DayScene";
import { buildEndingScene, buildLateScenes, routeDetailScene } from "../client/src/v3/systems/LateCampaign";
import { initialRelationshipState } from "../client/src/v3/systems/Relationship";
import { initialGameData } from "../client/src/v4/SaveSystem";
import { phoneContact, replyToContact } from "../client/src/v4/PhoneChat";

const GENERIC_CHOICES = ["主动靠近，并把自己的立场说清楚", "先倾听，给他保留决定的空间", "保持距离，暂时不介入他的选择"];

describe("剧情补写覆盖", () => {
  it("核心 29 场（九人 M/C/B + Davis T/R）全部有对白、三选与回应", () => {
    expect(Object.keys(CORE_SCRIPTS)).toHaveLength(29);
    for (const lead of NINE_LEADS) {
      for (const type of ["M", "C", "B"] as const) {
        const s = CORE_SCRIPTS[`${lead.id}:${type}`];
        expect(s, `${lead.id}:${type}`).toBeTruthy();
        expect(s.source).toBe("new-design");
        expect(s.lines.length).toBeGreaterThanOrEqual(6);
        for (const q of ["positive", "steady", "distant"] as const) {
          expect(s.choices[q].text.length).toBeGreaterThan(4);
          expect(GENERIC_CHOICES).not.toContain(s.choices[q].text);
          expect(s.choices[q].response.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
    expect(CORE_SCRIPTS["davis:T"].lines.length).toBeGreaterThanOrEqual(6);
    expect(CORE_SCRIPTS["davis:R"].lines.length).toBeGreaterThanOrEqual(6);
  });

  it("Day1-22 每场场景带 lines 且 restored 主题句逐字保留在 text", () => {
    for (let day = 1; day <= 22; day++) {
      for (const scene of buildDayScenes(day)) {
        expect(scene.lines?.length ?? 0, scene.id).toBeGreaterThanOrEqual(6);
        if (scene.type === "M" || scene.type === "C" || scene.type === "B") {
          expect(scene.text, scene.id).toContain(getLead(scene.leadId)!.themes[scene.type]);
        }
        expect(scene.choices.map((c) => c.quality)).toEqual(["positive", "steady", "distant"]);
      }
    }
    expect(Object.keys(TIMELINE_PAIRS)).toHaveLength(22);
  });

  it("锁线 D 9 场有对白与 clear/steady 回应，D 主题句保留", () => {
    expect(Object.keys(D_SCRIPTS)).toHaveLength(9);
    for (const lead of NINE_LEADS) {
      const s = D_SCRIPTS[lead.id];
      expect(s.source).toBe("new-design");
      expect(s.lines.length).toBeGreaterThanOrEqual(6);
      expect(s.clear.response.length).toBeGreaterThanOrEqual(2);
      expect(s.steady.response.length).toBeGreaterThanOrEqual(2);
      const rel = { ...initialRelationshipState(), lockedLeadId: lead.id };
      const scene = buildLateScenes(23, rel)[0];
      expect(scene.text).toContain(lead.themes.D);
      expect(scene.lines?.length ?? 0).toBeGreaterThanOrEqual(6);
      expect(scene.choices[0].text).toBe(s.clear.text);
    }
  });

  it("路线段 9 人×8 天 + 独行 8 天有对白与回应，routeLine 逐字保留", () => {
    for (const lead of NINE_LEADS) {
      expect(ROUTE_SCRIPTS[lead.id]).toHaveLength(8);
      const rel = { ...initialRelationshipState(), lockedLeadId: lead.id };
      for (let i = 0; i < 8; i++) {
        const s = ROUTE_SCRIPTS[lead.id][i];
        expect(s.source).toBe("new-design");
        expect(s.lines.length).toBeGreaterThanOrEqual(4);
        expect(s.clear.response.length).toBeGreaterThanOrEqual(2);
        expect(s.pause.response.length).toBeGreaterThanOrEqual(2);
        const scene = routeDetailScene(24 + i, rel, { id: `route_${lead.id}`, text: "", preview: "", kind: "route_lead", leadId: lead.id, day: 24 + i })!;
        expect(scene.text).toBe(lead.routeLines[i]);
        expect(scene.lines?.length ?? 0).toBeGreaterThanOrEqual(4);
      }
    }
    expect(SINGLE_SCRIPTS).toHaveLength(8);
    const soloRel = initialRelationshipState();
    for (let i = 0; i < 8; i++) {
      expect(SINGLE_SCRIPTS[i].lines.length).toBeGreaterThanOrEqual(4);
      expect(SINGLE_SCRIPTS[i].record.response.length).toBeGreaterThanOrEqual(1);
      const scene = routeDetailScene(24 + i, soloRel, { id: "route_single", text: "", preview: "", kind: "route_single", day: 24 + i })!;
      expect(scene.text).toBe(SINGLE_ROUTE_LINES[i]);
      expect(scene.lines?.length ?? 0).toBeGreaterThanOrEqual(4);
    }
  });

  it("排他确认/补确认明示文案不被脚本覆盖", () => {
    const rel = { ...initialRelationshipState(), lockedLeadId: "davis" };
    const day29 = routeDetailScene(29, rel, { id: "route_davis", text: "", preview: "", kind: "route_lead", leadId: "davis", day: 29 })!;
    expect(day29.choices[0].text).toBe("我明确同意我们建立排他关系");
    expect(day29.choices[1].preview).toContain("补确认");
  });

  it("结局演出 4 类有收束段落，HE/BE 拼入 lore 结局句并回望记忆", () => {
    for (const id of ["he", "ne", "be", "single_he"] as const) {
      expect(ENDING_SCRIPTS[id].source).toBe("new-design");
      expect(ENDING_SCRIPTS[id].lines.length).toBeGreaterThanOrEqual(5);
    }
    const base = initialRelationshipState();
    const he = buildEndingScene({
      ...base, lockedLeadId: "davis", endingId: "he", endingLocked: true,
      leads: { ...base.leads, davis: { ...base.leads.davis, memories: ["Day 1 · 时代广场"] } },
    });
    expect(he.text).toContain("护照完成结算");
    const heText = (he.lines ?? []).map((l) => l.text).join("\n");
    expect(heText).toContain(getLore("davis")!.loveEnding);
    expect(heText).toContain("Day 1 · 时代广场");
    const be = buildEndingScene({ ...base, lockedLeadId: "noah", endingId: "be", endingLocked: true });
    expect((be.lines ?? []).map((l) => l.text).join("\n")).toContain(getLore("noah")!.partingEnding);
    const solo = buildEndingScene({ ...base, endingId: "single_he", endingLocked: true, soloMemories: ["独自抵达新加坡清晨"] });
    expect((solo.lines ?? []).map((l) => l.text).join("\n")).toContain("独自抵达新加坡清晨");
  });

  it("手机三阶段：初遇→汇合前→锁线后，按解锁顺序回复且不刷数值", () => {
    expect(Object.keys(PHONE_EXTRA)).toHaveLength(9);
    let data = initialGameData("旅人");
    data = { ...data, unlock: { ...data.unlock, completedMain: ["nine_day1_davis_m"] } };
    let contact = phoneContact(data, "davis")!;
    expect(contact.available).toBe(true);
    expect(contact.history).toHaveLength(1); // 只有初遇轮
    const r1 = replyToContact(data, "davis", "engage");
    expect(r1.ok).toBe(true);
    data = r1.data;
    expect(data.rel.leads.davis.trust).toBe(2);
    expect(phoneContact(data, "davis")!.canReply).toBe(false); // 汇合前轮未解锁

    data = { ...data, unlock: { ...data.unlock, completedMain: [...data.unlock.completedMain, "nine_day2_davis_c"] } };
    contact = phoneContact(data, "davis")!;
    expect(contact.canReply).toBe(true);
    expect(contact.history.map((m) => m.text)).toContain(PHONE_EXTRA.davis.converge.opener);
    const r2 = replyToContact(data, "davis", "boundary");
    expect(r2.ok).toBe(true);
    data = r2.data;
    expect(data.rel.leads.davis.trust).toBe(2); // boundary 不加信任

    data = { ...data, rel: { ...data.rel, lockedLeadId: "davis", flags: [...data.rel.flags, "nine_day23_done"] } };
    contact = phoneContact(data, "davis")!;
    expect(contact.canReply).toBe(true);
    expect(contact.history.map((m) => m.text)).toContain(PHONE_EXTRA.davis.locked.opener);
    const r3 = replyToContact(data, "davis", "engage");
    expect(r3.ok).toBe(true);
    expect(r3.data.rel.leads.davis.trust).toBe(3); // 后续轮 +1
    expect(phoneContact(r3.data, "davis")!.canReply).toBe(false);
  });

  it("锁了别人时手机走 friend 轮", () => {
    let data = initialGameData("旅人");
    data = {
      ...data,
      unlock: { ...data.unlock, completedMain: ["nine_day4_noah_m", "nine_day5_noah_c"] },
      rel: { ...data.rel, lockedLeadId: "davis", flags: ["nine_day23_done"] },
    };
    const contact = phoneContact(data, "noah")!;
    expect(contact.history.map((m) => m.text)).toContain(PHONE_EXTRA.noah.friend.opener);
    expect(contact.history.map((m) => m.text)).not.toContain(PHONE_EXTRA.noah.locked.opener);
  });

  it("文本量统计与覆盖一致", () => {
    const stats = scriptStats();
    expect(stats.coreScenes).toBe(29);
    expect(stats.dScenes).toBe(9);
    expect(stats.routeDays).toBe(72);
    expect(stats.singleDays).toBe(8);
    expect(stats.endingScenes).toBe(4);
    expect(stats.phoneStages).toBe(27);
    expect(stats.totalLines).toBeGreaterThan(900);
  });
});
