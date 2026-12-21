/**
 * 九位男主立绘表情映射（0.14.0-portraits，new-design 表现层）
 *
 * 纯函数，不 import 图片资产，便于单元测试；资产表见 Portraits.ts。
 * 不改剧情/数值/存档：只根据「当前说话人 + 玩家刚做的选择 + 好感 + 文本语气」
 * 决定对白框旁显示哪一张表情。
 *
 * 映射规则（优先级从高到低）：
 * 1. 显式情绪字段 emotion（剧情数据目前没有该字段，预留：有则优先）；
 * 2. 告别/拒绝类选择（farewell）→ tired（疲惫）；
 * 3. 文本含惊讶语气标记（？！/愣住/怔/瞪大/倒吸/不敢相信…）→ surprised；
 * 4. 玩家选择质量：positive → 好感≥45 blush（脸红），否则 smile（微笑）；
 *    steady → 好感≥24 smile，否则 calm（平静）；distant → serious（认真）；
 * 5. 默认 calm。
 * 锁线段 clear/pause、D 段 clear/steady 由调用方归一到 positive/steady/distant
 * （route_pause 归 distant，final_part/final_self 归 farewell）。
 */

import { NINE_LEADS } from "../v3/codex/NineLeads";

export type PortraitExpression =
  | "calm" | "smile" | "blush" | "serious" | "tired" | "surprised";

export const PORTRAIT_EXPRESSIONS: readonly PortraitExpression[] = [
  "calm", "smile", "blush", "serious", "tired", "surprised",
];

export type PortraitChoiceQuality = "positive" | "steady" | "distant";

export interface PortraitCue {
  /** 玩家刚做出的选择质量；无选择（刚打开对白）时省略。 */
  quality?: PortraitChoiceQuality;
  /** 告别/拒绝类选择（final_part、final_self 好好告别等）。 */
  farewell?: boolean;
  /** 当前对白文本（男主台词或场景文本），用于惊讶语气标记检测。 */
  text?: string;
  /** 显式情绪字段（预留，剧情数据暂无；有则最高优先）。 */
  emotion?: PortraitExpression;
  /** 该男主当前好感；缺省按 0。 */
  affinity?: number;
}

/** positive 后脸红的好感门槛（与 HE 好感门槛 45 对齐）。 */
export const BLUSH_AFFINITY_THRESHOLD = 45;
/** steady 后微笑的好感门槛（与锁线好感门槛 24 对齐）。 */
export const STEADY_SMILE_AFFINITY_THRESHOLD = 24;

/** 惊讶语气标记：只认明确标记，不把普通感叹号当惊讶，避免满屏惊讶脸。 */
const SURPRISE_MARKERS: readonly string[] = [
  "？！", "！？", "?!", "!?",
  "愣住", "愣了", "怔住", "怔了", "瞪大", "倒吸",
  "不敢相信", "难以置信", "惊讶", "吃惊", "震惊", "错愕",
  "怎么会这样", "真的吗？", "什么？！",
];

export function hasSurpriseMarker(text: string | undefined): boolean {
  if (!text) return false;
  return SURPRISE_MARKERS.some((m) => text.includes(m));
}

/**
 * 锁线/路线/终局选择 kind → 表情线索（LateCampaign 的 LateChoiceKind）。
 * 独行类（lock_single/route_single/route_single_record）无男主，返回 null。
 */
export function cueForLateChoiceKind(
  kind: string,
): Pick<PortraitCue, "quality" | "farewell"> | null {
  switch (kind) {
    case "lock_lead":
    case "lock_d_clear":
    case "route_clear":
    case "final_commit":
      return { quality: "positive" };
    case "lock_d_steady":
    case "route_lead":
      return { quality: "steady" };
    case "route_pause":
      return { quality: "distant" };
    case "final_part":
    case "final_self":
      return { farewell: true };
    default:
      return null;
  }
}

export function resolvePortraitExpression(cue: PortraitCue = {}): PortraitExpression {
  if (cue.emotion && PORTRAIT_EXPRESSIONS.includes(cue.emotion)) return cue.emotion;
  if (cue.farewell) return "tired";
  if (hasSurpriseMarker(cue.text)) return "surprised";
  const affinity = cue.affinity ?? 0;
  switch (cue.quality) {
    case "positive":
      return affinity >= BLUSH_AFFINITY_THRESHOLD ? "blush" : "smile";
    case "steady":
      return affinity >= STEADY_SMILE_AFFINITY_THRESHOLD ? "smile" : "calm";
    case "distant":
      return "serious";
    default:
      return "calm";
  }
}

/**
 * 说话人 → 男主 id。speaker 可能是中文名（戴维斯）、英文名（Davis）、
 * 复合名（Davis / 戴维斯）或 id 本身；旁白/你/管家/世界心动护照等返回 null，
 * 调用方据此不显示立绘、保持原样。
 */
export function leadIdFromSpeaker(speaker: string | undefined | null): string | null {
  if (!speaker) return null;
  const s = speaker.trim();
  if (!s) return null;
  for (const lead of NINE_LEADS) {
    if (s === lead.id || s === lead.localizedName || s === lead.englishName || s === lead.name) {
      return lead.id;
    }
  }
  // 复合名或带后缀的标题片段，如「Davis / 戴维斯 · 纽约」只在整段包含完整复合名时认
  for (const lead of NINE_LEADS) {
    if (s.includes(lead.name)) return lead.id;
  }
  return null;
}

/** 一组对白里当前说话男主：取最后一位男主说话人（旁白/玩家不算），无则 null。 */
export function leadIdFromLines(
  lines: readonly { speaker: string; text: string }[] | undefined,
): string | null {
  if (!lines) return null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const id = leadIdFromSpeaker(lines[i].speaker);
    if (id) return id;
  }
  return null;
}

/** 该男主在对白中的台词拼接（供惊讶标记检测，只看他自己说的话）。 */
export function leadLinesText(
  lines: readonly { speaker: string; text: string }[] | undefined,
  leadId: string,
): string {
  if (!lines) return "";
  return lines
    .filter((l) => leadIdFromSpeaker(l.speaker) === leadId)
    .map((l) => l.text)
    .join("\n");
}
