/**
 * Day 23–32 真实剧情场景 —— V4.0 P0 + 32 天排期整合
 *
 * 场景文本、地点、时段、选项源自历史 30 天可玩版 index.html（锁线 / D /
 * 路线 / 独行 / 最终章），天数按 32 天排期整体后移：锁线 Day23（新加坡）、
 * 路线 Day24–31、结局 Day32 回新加坡最终门站。
 * 例外（gg 2026-12-18 拍板）：final_part 判定不变（仍为 BE），选项文案
 * 明示“就此别过、关系结束”。
 * 例外（gg 2026-12-18 拍板，new-design）：Day29 排他确认暂缓后，Day31
 * 给一次补确认机会；两次都不确认则无法进入好结局。路线主题文本未改。
 * 例外（gg 2026-12-18 拍板，new-design）：已锁线玩家 Day32 选
 * final_self 是“与对方好好告别后独自返程”，结局按独行完整度判定。
 * 32 天整合（new-design）：路线段回锁线角色的城市（独行留新加坡），
 * D 完成预告 / 路线首日抵达 / 终局回新加坡三处过渡文案为新设计；
 * Davis D 场不再补发 commitment_chosen，九人公平统一（主线 16/22）。
 */

import { NINE_LEADS, SINGLE_ROUTE_LINES, getLead } from "../codex/NineLeads";
import { getLore } from "../codex/CharacterLore";
import { dScript, endingScript, renderScriptLines, routeScript, singleScript, type ScriptLine } from "../codex/scripts/index";
import { EXCLUSIVITY_DAY, FINAL_DAY, LOCK_DAY, RECONFIRM_DAY, ROUTE_DAYS, ROUTE_END_DAY, ROUTE_START_DAY } from "../codex/WorldAtlas";
import {
  addFlag, advanceSolo, adjustRelation, canLockRoute, chooseSingleRoute, confirmExclusivity, finalizeEnding,
  isExclusivityPaused, lockRequirementSummary, lockRoute, SINGLE_HE_PROGRESS_THRESHOLD,
  type RelationshipState,
} from "./Relationship";

export type LateChoiceKind =
  | "lock_lead" | "lock_d_clear" | "lock_d_steady" | "lock_single"
  | "route_lead" | "route_single" | "route_clear" | "route_pause" | "route_single_record"
  | "final_commit" | "final_part" | "final_self";

export interface LateChoice {
  id: string;
  text: string;
  preview: string;
  kind: LateChoiceKind;
  leadId?: string;
  day?: number;
}

export interface LateScene {
  id: string;
  day: number;
  location: string;
  period: string;
  speaker: string;
  text: string;
  /** 剧情补写多轮对白（new-design，第 3 批）；restored 主题句仍在 text 中逐字保留。 */
  lines?: readonly ScriptLine[];
  choices: readonly LateChoice[];
  source: "restored" | "new-design";
}

const nameOf = (id: string) => getLead(id)?.name ?? id;
/** 路线段目的地城市：锁线角色的城市；独行留新加坡转运。 */
export function routeCityName(rel: RelationshipState): string {
  return rel.lockedLeadId ? (getLead(rel.lockedLeadId)?.city ?? "新加坡") : "新加坡";
}

/** 生成某一天当前可操作的场景（锁线 / 路线 / 独行 / 最终章）。 */
export function buildLateScenes(day: number, rel: RelationshipState): readonly LateScene[] {
  if (day === LOCK_DAY) {
    if (rel.lockedLeadId) {
      const id = rel.lockedLeadId;
      const theme = getLead(id)?.themes.D ?? "";
      const city = routeCityName(rel);
      const script = dScript(id);
      return [{
        id: `nine_day${LOCK_DAY}_${id}_d`, day: LOCK_DAY, location: "新加坡 · 汇合门站", period: "夜晚",
        speaker: nameOf(id), text: `${theme}。这不是一句宣言，而是一段由你们共同承担的现实。`,
        ...(script ? { lines: script.lines } : {}),
        source: "restored",
        choices: [
          { id: "clear", text: script?.clear.text ?? "把决定说清楚，也把边界留下", preview: `${script ? `${script.clear.preview}；` : ""}完成独立 D 事件；明天一起回${city}走路线段`, kind: "lock_d_clear", leadId: id },
          { id: "steady", text: script?.steady.text ?? "先确认彼此的步调，再一起出发", preview: `${script ? `${script.steady.preview}；` : ""}稳妥完成 D 事件；明天一起回${city}走路线段`, kind: "lock_d_steady", leadId: id },
        ],
      }];
    }
    return [{
      id: `nine_day${LOCK_DAY}_lock`, day: LOCK_DAY, location: "新加坡 · 汇合门站", period: "傍晚",
      speaker: "世界心动护照", text: "九段联系在终端上依次亮起。锁线不是奖杯，而是你愿意与谁继续承担现实。",
      source: "restored",
      choices: [
        ...NINE_LEADS.map((l) => ({ id: `lock_${l.id}`, text: `选择 ${l.name}`, preview: `${l.themes.D}｜${lockRequirementSummary(rel, l.id)}｜路线段回${l.city}`, kind: "lock_lead" as const, leadId: l.id })),
        { id: "lock_single", text: "不选择任何人", preview: "保留自己的旅行路线，独行段留在新加坡", kind: "lock_single" },
      ],
    }];
  }

  if (day >= ROUTE_START_DAY && day <= ROUTE_END_DAY) {
    const locked = rel.lockedLeadId;
    const city = routeCityName(rel);
    const firstDay = day === ROUTE_START_DAY;
    const hub: LateScene = {
      id: `nine_day${day}_route`, day, location: `${city} · 行程节点`, period: "下午",
      speaker: "世界心动护照",
      // 路线首日抵达过渡（new-design）；其余日子保留历史引导语。
      text: firstDay && locked
        ? `飞机落地${city}，${nameOf(locked)}在到达口等你。接下来的日子不再是赶行程，而是把选择过成日常。`
        : firstDay
          ? "你留在新加坡转运，不赶往任何人的城市。接下来的日子按自己的节奏走完。"
          : "锁线后的路线只读取你已经做出的选择。",
      source: firstDay ? "new-design" : "restored",
      choices: [
        ...(locked ? [{ id: `route_${locked}`, text: `继续 ${nameOf(locked)} 路线`, preview: ROUTE_DAYS.find((r) => r.day === day)?.title ?? "", kind: "route_lead" as const, leadId: locked, day }] : []),
        ...(locked ? [] : [{ id: "route_single", text: "继续自己的旅程", preview: "独行路线", kind: "route_single" as const, day }]),
      ],
    };
    return [hub];
  }

  if (day === FINAL_DAY) {
    const city = routeCityName(rel);
    return [{
      id: `nine_day${FINAL_DAY}_final`, day: FINAL_DAY, location: "新加坡 · 最终门站", period: "23:50",
      speaker: "世界心动护照",
      text: rel.lockedLeadId
        ? `所有印章汇成最后一页。你们从${city}回到新加坡的最终门站，必须决定如何带着这段旅程回到现实。`
        : "所有印章汇成最后一页。你回到新加坡的最终门站，必须决定如何带着这段旅程回到现实。",
      source: "restored",
      choices: [
        ...(rel.lockedLeadId ? [
          { id: `commit_${rel.lockedLeadId}`, text: `与 ${nameOf(rel.lockedLeadId)} 共同继续`, preview: "继续这段关系，共同回到现实；具体结局仍按关系状态判定", kind: "final_commit" as const, leadId: rel.lockedLeadId },
          { id: `part_${rel.lockedLeadId}`, text: `与 ${nameOf(rel.lockedLeadId)} 就此别过，结束这段关系`, preview: "两人分开，不再共同继续；进入离别结局（BE）", kind: "final_part" as const, leadId: rel.lockedLeadId },
        ] : []),
        rel.lockedLeadId
          ? { id: "final_self", text: `与 ${nameOf(rel.lockedLeadId)} 好好告别后独自返程`, preview: `当面好好告别再独自返程，不进入共同继续；结局按独行完整度判定（独行进度 ${rel.soloProgress + 1} / ${SINGLE_HE_PROGRESS_THRESHOLD}）`, kind: "final_self" as const, leadId: rel.lockedLeadId }
          : { id: "final_self", text: "独自完成返程", preview: "独自返程，不进入共同继续；按独行路线结算", kind: "final_self" as const },
      ],
    }];
  }
  return [];
}

/** 路线日 hub 选择之后进入的具体剧情场景（真实文本来自 routeLines / singleLines）。 */
export function routeDetailScene(day: number, rel: RelationshipState, choice: LateChoice): LateScene | null {
  if (day >= ROUTE_START_DAY && day <= ROUTE_END_DAY && choice.kind === "route_lead" && choice.leadId) {
    const title = ROUTE_DAYS.find((r) => r.day === day)?.title ?? "";
    // gg 2026-12-18（new-design 文案）：Day29 暂缓后，Day31 的 clear 改为补确认排他关系。
    const reconfirm = day === RECONFIRM_DAY && isExclusivityPaused(rel, choice.leadId);
    const script = routeScript(choice.leadId, day - ROUTE_START_DAY);
    return {
      id: `nine_day${day}_${choice.leadId}_route`, day, location: `${routeCityName(rel)} · ${title}`, period: "傍晚",
      speaker: nameOf(choice.leadId), text: getLead(choice.leadId)?.routeLines[day - ROUTE_START_DAY] ?? "", source: "restored",
      ...(script ? { lines: script.lines } : {}),
      choices: [
        {
          id: "clear",
          // 排他确认/补确认的明示文案为 gg 拍板规则，不被脚本选项覆盖。
          text: day === EXCLUSIVITY_DAY ? "我明确同意我们建立排他关系" : reconfirm ? "补确认：我明确同意我们建立排他关系" : script?.clear.text ?? "把问题说清楚，继续共同决定",
          preview: day === EXCLUSIVITY_DAY ? "确认双方边界" : reconfirm ? "最后一次补确认机会：确认后恢复好结局资格" : script?.clear.preview ?? "关系推进",
          kind: "route_clear", leadId: choice.leadId, day,
        },
        {
          id: "pause",
          text: day === EXCLUSIVITY_DAY ? "我暂不确认排他关系" : reconfirm ? "仍不确认排他关系" : script?.pause.text ?? "请求暂停，但承诺稍后继续谈",
          preview: day === EXCLUSIVITY_DAY ? `暂缓后 Day${RECONFIRM_DAY} 还有一次补确认机会；两次都不确认则无法进入好结局` : reconfirm ? "最后机会：这次再不确认，将无法进入好结局" : script?.pause.preview ?? "尊重节奏",
          kind: "route_pause", leadId: choice.leadId, day,
        },
      ],
    };
  }
  if (day >= ROUTE_START_DAY && day <= ROUTE_END_DAY && choice.kind === "route_single") {
    const script = singleScript(day - ROUTE_START_DAY);
    return {
      id: `nine_day${day}_single`, day, location: "新加坡 · 独行路线", period: "傍晚", speaker: "你",
      text: SINGLE_ROUTE_LINES[day - ROUTE_START_DAY] ?? "", source: "restored",
      ...(script ? { lines: script.lines } : {}),
      choices: [{ id: "record", text: script?.record.text ?? "诚实记录此刻的选择", preview: `${script ? `${script.record.preview}；` : ""}独行进度 +1`, kind: "route_single_record", day }],
    };
  }
  return null;
}

export interface LateResult {
  ok: boolean;
  rel: RelationshipState;
  message: string;
  effectLines: readonly string[];
  /** 若选择后应进入下一场景（D 事件 / 路线详情 / 结算页），由调用方切换 */
  nextSceneId: string | null;
}

function doneBase(rel: RelationshipState, message: string, lines: string[], next: string | null = null): LateResult {
  return { ok: true, rel, message, effectLines: lines, nextSceneId: next };
}
function blocked(rel: RelationshipState, message: string): LateResult {
  return { ok: false, rel, message, effectLines: [], nextSceneId: null };
}

/** 剧情补写回应段落（new-design）：按选择种类取对应脚本回应，先于数值行呈现。 */
function responseLines(scene: LateScene, choice: LateChoice): string[] {
  const idx = scene.day - ROUTE_START_DAY;
  const response =
    choice.kind === "lock_d_clear" && choice.leadId ? dScript(choice.leadId)?.clear.response
    : choice.kind === "lock_d_steady" && choice.leadId ? dScript(choice.leadId)?.steady.response
    : choice.kind === "route_clear" && choice.leadId ? routeScript(choice.leadId, idx)?.clear.response
    : choice.kind === "route_pause" && choice.leadId ? routeScript(choice.leadId, idx)?.pause.response
    : choice.kind === "route_single_record" ? singleScript(idx)?.record.response
    : undefined;
  return response ? renderScriptLines(response) : [];
}

/** 应用一次 Day23-32 选择：真实写入关系、旗标、结局判定。 */
export function applyLateChoice(scene: LateScene, choice: LateChoice, rel: RelationshipState): LateResult {
  if (rel.endingLocked) return blocked(rel, "结局已经结算，不能再次改写");
  const lines: string[] = responseLines(scene, choice);
  const done = (nextRel: RelationshipState, message: string, effect: string[], next: string | null = null): LateResult =>
    doneBase(nextRel, message, [...lines, ...effect], next);

  switch (choice.kind) {
    case "lock_lead": {
      const id = choice.leadId!;
      const check = canLockRoute(rel, id);
      if (!check.ok) return blocked(rel, `${nameOf(id)} 无法锁线：${check.reason}`);
      const next = lockRoute(rel, id);
      return done(next, `锁线：${nameOf(id)}`, ["关系阶段 locked", "旗标 nine_day23_done"], `nine_day${LOCK_DAY}_${id}_d`);
    }
    case "lock_d_clear": {
      const id = choice.leadId!;
      let next = adjustRelation(rel, id, { affinity: 5, trust: 6, memory: "D · 把决定说清楚", pivotalChoice: "d_clear" });
      // 32 天整合：不再为 Davis 补发 commitment_chosen，九人 D 事件公平统一。
      next = addFlag(next, "nine_day23_done");
      return done(next, `${nameOf(id)}：把决定说清楚，也把边界留下`, ["好感 +5 / 信任 +6", "完成 D 事件", "旗标 nine_day23_done", `明天启程回${routeCityName(next)}，路线段在那里继续`]);
    }
    case "lock_d_steady": {
      const id = choice.leadId!;
      let next = adjustRelation(rel, id, { trust: 5, memory: "D · 先确认步调", pivotalChoice: "d_steady" });
      next = addFlag(next, "nine_day23_done");
      return done(next, `${nameOf(id)}：先确认彼此的步调，再一起出发`, ["信任 +5", "完成 D 事件", "旗标 nine_day23_done", `明天启程回${routeCityName(next)}，路线段在那里继续`]);
    }
    case "lock_single": {
      const next = advanceSolo(chooseSingleRoute(rel), "独自保留旅行路线");
      return done(next, "不选择任何人：保留自己的旅行路线", ["旗标 nine_day23_done / single_route", "独行进度 +1", "独行段留在新加坡转运"]);
    }
    case "route_lead":
      return done(rel, `进入 ${nameOf(choice.leadId!)} 路线 · ${ROUTE_DAYS.find((r) => r.day === scene.day)?.title ?? ""}`, [], `nine_day${scene.day}_${choice.leadId}_route`);
    case "route_single":
      return done(rel, "进入独行路线", [], `nine_day${scene.day}_single`);
    case "route_clear": {
      const id = choice.leadId!;
      const routeIndex = scene.day - ROUTE_START_DAY;
      const t = routeIndex === 2 || routeIndex === 6 ? 2 : 4;
      // Day31 补确认（gg 2026-12-18）：数值与普通 clear 相同，不额外惩罚。
      const reconfirm = scene.day === RECONFIRM_DAY && isExclusivityPaused(rel, id);
      let next = adjustRelation(rel, id, { affinity: 3, trust: t, memory: `Day ${scene.day} · ${getLead(id)?.routeLines[routeIndex] ?? ""}`, pivotalChoice: `route_clear_${scene.day}` });
      next = addFlag(next, `nine_route_day_${scene.day}`);
      if (scene.day === EXCLUSIVITY_DAY || reconfirm) next = confirmExclusivity(next, id);
      return done(next, choice.text, [
        `好感 +3 / 信任 +${t}`, `旗标 nine_route_day_${scene.day}`,
        scene.day === EXCLUSIVITY_DAY ? "排他确认已记录" : reconfirm ? "排他补确认已记录，好结局资格恢复" : "",
      ]);
    }
    case "route_pause": {
      const id = choice.leadId!;
      const lastChance = scene.day === RECONFIRM_DAY && isExclusivityPaused(rel, id);
      let next = adjustRelation(rel, id, { trust: 2, pivotalChoice: scene.day === EXCLUSIVITY_DAY ? "exclusivity_paused" : `route_pause_${scene.day}` });
      next = addFlag(next, `nine_route_day_${scene.day}`);
      return done(next, choice.text, [
        "信任 +2", `旗标 nine_route_day_${scene.day}`,
        ...(scene.day === EXCLUSIVITY_DAY ? [`本日未记录排他同意；Day${RECONFIRM_DAY} 还有一次补确认机会`] : []),
        ...(lastChance ? ["两次都未确认排他关系，无法进入好结局"] : []),
      ]);
    }
    case "route_single_record": {
      const next = addFlag(advanceSolo(rel, `独行 · ${SINGLE_ROUTE_LINES[scene.day - ROUTE_START_DAY] ?? ""}`), `nine_route_day_${scene.day}`);
      return done(next, "诚实记录此刻的选择", [`旗标 nine_route_day_${scene.day}`, `独行进度 ${next.soloProgress}`]);
    }
    case "final_commit": {
      const next = finalizeEnding(addFlag(rel, "final_commit"));
      const result = next.endingId;
      return done(next, `与 ${nameOf(choice.leadId!)} 共同继续`, ["继续这段关系，共同回到现实", "旗标 final_commit", `结局判定：${result}`], `nine_day${FINAL_DAY}_ending`);
    }
    case "final_part": {
      const next = finalizeEnding(addFlag(rel, "final_part"));
      return done(next, `与 ${nameOf(choice.leadId!)} 就此别过，结束这段关系`, ["两人分开，不再共同继续", "旗标 final_part（阻断 HE）", `结局判定：${next.endingId}（离别）`], `nine_day${FINAL_DAY}_ending`);
    }
    case "final_self": {
      // 锁线后改独行（gg 2026-12-18）：先当面好好告别再走，告别写入
      // 对方记忆与独行记忆；结局按独行完整度判定，不直送 single_he、不判 BE。
      const lockedId = rel.lockedLeadId;
      let next = addFlag(rel, "final_self");
      if (lockedId) {
        next = adjustRelation(next, lockedId, {
          memory: `Day ${FINAL_DAY} · 与 ${nameOf(lockedId)} 好好告别后独自返程`,
          pivotalChoice: "final_self_farewell",
          stage: "parted",
        });
      }
      next = advanceSolo(next, lockedId ? `与 ${nameOf(lockedId)} 好好告别后独自返程` : "独自完成返程");
      next = finalizeEnding(next);
      if (lockedId) {
        return done(next, `与 ${nameOf(lockedId)} 好好告别后独自返程`, [
          `当面与 ${nameOf(lockedId)} 好好告别：谢谢这段同行，之后各自走自己的路`,
          "旗标 final_self",
          `独行进度 ${next.soloProgress} / ${SINGLE_HE_PROGRESS_THRESHOLD}`,
          `结局判定：${next.endingId}`,
        ], `nine_day${FINAL_DAY}_ending`);
      }
      return done(next, "独自完成返程", ["独自返程，不进入共同继续", "旗标 final_self", `独行进度 ${next.soloProgress}`, `结局判定：${next.endingId}`], `nine_day${FINAL_DAY}_ending`);
    }
  }
}

export const ENDING_SCENE: LateScene = {
  id: `nine_day${FINAL_DAY}_ending`, day: FINAL_DAY, location: "世界心动护照 · 结算页", period: "午夜",
  speaker: "系统", text: "护照完成结算。你带走的不是标准答案，而是三十二天里反复做出的选择。",
  choices: [], source: "restored",
};

/**
 * 结局演出（第 3 批 new-design）：按已结算结局拼收束段落 + 角色 lore 结局句
 * + 记忆回望（引用玩家真实写入的记忆条目）。判定不变，只做呈现。
 */
export function buildEndingScene(rel: RelationshipState): LateScene {
  const id = rel.endingId ?? "ne";
  const lines: ScriptLine[] = [...endingScript(id).lines];
  const lockedId = rel.lockedLeadId;
  const lore = lockedId ? getLore(lockedId) : undefined;
  if (lore && id === "he") lines.push({ speaker: "旁白", text: lore.loveEnding });
  if (lore && id === "be") lines.push({ speaker: "旁白", text: lore.partingEnding });
  const memories = [
    ...(lockedId ? (rel.leads[lockedId]?.memories ?? []).slice(-3) : []),
    ...rel.soloMemories.slice(-2),
  ].filter((m, i, arr) => arr.indexOf(m) === i);
  if (memories.length) {
    lines.push({ speaker: "旁白", text: "护照最后一页夹着你亲手留下的几行字：" });
    for (const m of memories) lines.push({ speaker: "你", text: m });
  }
  return { ...ENDING_SCENE, lines };
}
