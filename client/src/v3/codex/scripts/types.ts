/**
 * 剧情补写数据层类型 —— 自主完成第 3 批（2026-12-19，new-design）
 *
 * 历史 restored 主题句（NineLeads themes / routeLines / SINGLE_ROUTE_LINES）
 * 逐字保留在原数据文件中，本目录全部为新创作展开：多轮对白、贴合场景的
 * 选项文案与选择后回应、结局演出、手机多轮。所有脚本对象必须带
 * source: "new-design"，不得冒充历史原文；数值/旗标/判定语义不在此层定义。
 */

/** 一句对白或旁白。speaker 用「旁白」/ 角色中文名 /「你」。 */
export interface ScriptLine {
  speaker: string;
  text: string;
}

export type ChoiceQuality = "positive" | "steady" | "distant";

/** 一个选项：具体行动文案 + 预览 + 选择后的回应段落。 */
export interface ScriptChoice {
  text: string;
  preview: string;
  response: readonly ScriptLine[];
}

/** 核心事件脚本（M/C/B/T/R）：选择前多轮对白 + 三选及各自回应。 */
export interface CoreScript {
  source: "new-design";
  lines: readonly ScriptLine[];
  choices: Record<ChoiceQuality, ScriptChoice>;
}

/** 锁线 D 事件脚本：clear / steady 两选及回应。 */
export interface DScript {
  source: "new-design";
  lines: readonly ScriptLine[];
  clear: ScriptChoice;
  steady: ScriptChoice;
}

/** 路线段单日脚本：clear / pause 两选及回应（排他日文案由引擎明示规则覆盖选项文本）。 */
export interface RouteScript {
  source: "new-design";
  lines: readonly ScriptLine[];
  clear: ScriptChoice;
  pause: ScriptChoice;
}

/** 独行路线单日脚本：记录选择及回应。 */
export interface SingleScript {
  source: "new-design";
  lines: readonly ScriptLine[];
  record: ScriptChoice;
}

/** 结局演出脚本：收束段落（角色专属 lore 结局句由引擎拼入）。 */
export interface EndingScript {
  source: "new-design";
  lines: readonly ScriptLine[];
}

/** 手机一轮：对方开场 + 两种回复（玩家句 + 对方回句）。 */
export interface PhoneStageScript {
  opener: string;
  engage: readonly [string, string];
  boundary: readonly [string, string];
}

/** 手机新增阶段：汇合前 / 锁线后（与他锁线）/ 锁线后（朋友身份）。 */
export interface PhoneExtraScript {
  converge: PhoneStageScript;
  locked: PhoneStageScript;
  friend: PhoneStageScript;
}
