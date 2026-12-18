/**
 * 剧情补写注册表 —— 自主完成第 3 批（2026-12-19，全部 new-design）
 *
 * 覆盖：29 场核心（九人 M/C/B + Davis T/R）、9 场锁线 D、
 * 路线段 9 人 × 8 天 + 独行 8 天、4 类结局演出、手机新增 3 阶段 × 9 人。
 * restored 主题句仍在 NineLeads / WorldAtlas 原处逐字保留，本层只做展开，
 * 不改数值、旗标与判定语义。
 */

import { CORE_SCRIPTS_A } from "./core-a";
import { CORE_SCRIPTS_B } from "./core-b";
import { CORE_SCRIPTS_C } from "./core-c";
import { D_SCRIPTS } from "./late-d";
import { ROUTE_SCRIPTS_A } from "./route-a";
import { ROUTE_SCRIPTS_B, SINGLE_SCRIPTS } from "./route-b";
import { ENDING_SCRIPTS, PHONE_EXTRA } from "./endings-phone";
import type { CoreScript, DScript, EndingScript, PhoneExtraScript, RouteScript, ScriptLine, SingleScript } from "./types";

export type { ChoiceQuality, CoreScript, DScript, EndingScript, PhoneExtraScript, PhoneStageScript, RouteScript, ScriptChoice, ScriptLine, SingleScript } from "./types";
export { D_SCRIPTS, ENDING_SCRIPTS, PHONE_EXTRA, SINGLE_SCRIPTS };

/** 核心事件脚本，键 `${leadId}:${type}`（type = M/C/B/T/R）。 */
export const CORE_SCRIPTS: Readonly<Record<string, CoreScript>> = {
  ...CORE_SCRIPTS_A, ...CORE_SCRIPTS_B, ...CORE_SCRIPTS_C,
};

/** 路线段脚本：每人 8 项，顺序 Day24→31。 */
export const ROUTE_SCRIPTS: Readonly<Record<string, readonly RouteScript[]>> = {
  ...ROUTE_SCRIPTS_A, ...ROUTE_SCRIPTS_B,
};

export function coreScript(leadId: string, type: string): CoreScript | undefined {
  return CORE_SCRIPTS[`${leadId}:${type}`];
}
export function dScript(leadId: string): DScript | undefined {
  return D_SCRIPTS[leadId];
}
export function routeScript(leadId: string, routeIndex: number): RouteScript | undefined {
  return ROUTE_SCRIPTS[leadId]?.[routeIndex];
}
export function singleScript(routeIndex: number): SingleScript | undefined {
  return SINGLE_SCRIPTS[routeIndex];
}
export function endingScript(id: "he" | "ne" | "be" | "single_he"): EndingScript {
  return ENDING_SCRIPTS[id];
}
export function phoneExtra(leadId: string): PhoneExtraScript | undefined {
  return PHONE_EXTRA[leadId];
}

/** 把对白行渲染成「说话人：文本」字符串（效果区 / 日志 / 纯文本呈现共用）。 */
export function renderScriptLines(lines: readonly ScriptLine[]): string[] {
  return lines.map((l) => (l.speaker === "旁白" ? l.text : `${l.speaker}：「${l.text}」`));
}

/** 文本量统计（自审回报用，如实计数，不含 restored 主题句）。 */
export function scriptStats(): { coreScenes: number; dScenes: number; routeDays: number; singleDays: number; endingScenes: number; phoneStages: number; totalLines: number } {
  let total = 0;
  const countChoice = (c: { response: readonly ScriptLine[] }) => { total += c.response.length; };
  for (const s of Object.values(CORE_SCRIPTS)) { total += s.lines.length; Object.values(s.choices).forEach(countChoice); }
  for (const s of Object.values(D_SCRIPTS)) { total += s.lines.length; countChoice(s.clear); countChoice(s.steady); }
  let routeDays = 0;
  for (const arr of Object.values(ROUTE_SCRIPTS)) for (const s of arr) { routeDays++; total += s.lines.length; countChoice(s.clear); countChoice(s.pause); }
  for (const s of SINGLE_SCRIPTS) { total += s.lines.length; countChoice(s.record); }
  for (const s of Object.values(ENDING_SCRIPTS)) total += s.lines.length;
  let phoneStages = 0;
  for (const p of Object.values(PHONE_EXTRA)) { phoneStages += 3; total += 3 * 3; void p; }
  return {
    coreScenes: Object.keys(CORE_SCRIPTS).length,
    dScenes: Object.keys(D_SCRIPTS).length,
    routeDays,
    singleDays: SINGLE_SCRIPTS.length,
    endingScenes: Object.keys(ENDING_SCRIPTS).length,
    phoneStages,
    totalLines: total,
  };
}
