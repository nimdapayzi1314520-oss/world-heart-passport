/**
 * 30 天剧情推进 / 选择 / 好感度 / 护照印章 / 结局 的可测试状态机。
 *
 * 复用 CampaignScript 中来自项目大纲的既有规格，不改动既有 Day 1 存档合同
 * （GameStateStore / SaveContract 保持原样，避免破坏已通过的 189 个测试）。
 *
 * 结局判定规则依据 docs/NYC_30_DAY_GAME_OUTLINE.md 的验收条款推导，
 * 属于系统连接层的可实现解释，最终阈值仍需产品确认，故不宣称为已验收内容。
 */
import {
  CAMPAIGN_CHOICES, CAMPAIGN_SCRIPT, getCampaignChoice, getCampaignDay, getChoiceOption,
  type CampaignFlagId, type EndingId,
} from "./CampaignScript";

import { isNYCPreviewDay, nycPreviewPoints, validNYCPreviewPoint } from "./NYCPreviewProgress";

export const CAMPAIGN_SAVE_VERSION = 1 as const;
export const CAMPAIGN_STORAGE_KEY = "whp-campaign-v1" as const;
export const CAMPAIGN_RECOVERY_KEY = "whp-campaign-v1-recovery-raw" as const;

export type CampaignSnapshot = {
  version: typeof CAMPAIGN_SAVE_VERSION;
  currentDay: number;
  /** 已完成的天数（1..30），用于印章与推进校验。 */
  completedDays: number[];
  flags: CampaignFlagId[];
  choices: Record<string, string>;
  affinity: number;
  stamps: string[];
  endingId: EndingId | null;
  eventSequence: number;
  /** Optional in existing saves; recording preview clues does not alter Day 1. */
  previewEvidence?: Partial<Record<number, string[]>>;
};

export type CampaignLoadResult = { snapshot: CampaignSnapshot; notes: string[]; source: "CURRENT" | "EMPTY" | "RECOVERED" };

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const clampAffinity = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

export const createCampaignSnapshot = (): CampaignSnapshot => ({
  version: CAMPAIGN_SAVE_VERSION, currentDay: 1, completedDays: [], flags: [], choices: {},
  affinity: 0, stamps: [], endingId: null, eventSequence: 0,
});

export const cloneSnapshot = (snapshot: CampaignSnapshot): CampaignSnapshot => JSON.parse(JSON.stringify(snapshot)) as CampaignSnapshot;

/** 严格校验，避免损坏存档让 UI/剧情逻辑解引用非法字段。 */
export const validateCampaignSnapshot = (value: unknown): value is CampaignSnapshot => {
  if (!isRecord(value) || value.version !== CAMPAIGN_SAVE_VERSION) return false;
  if (typeof value.currentDay !== "number" || !Number.isInteger(value.currentDay) || value.currentDay < 1 || value.currentDay > 31) return false;
  if (!Array.isArray(value.completedDays) || !value.completedDays.every((d) => Number.isInteger(d) && d >= 1 && d <= 30)) return false;
  if (!Array.isArray(value.flags) || !value.flags.every((f) => typeof f === "string")) return false;
  if (!isRecord(value.choices) || !Object.values(value.choices).every((o) => typeof o === "string")) return false;
  if (typeof value.affinity !== "number" || !Number.isFinite(value.affinity)) return false;
  if (!Array.isArray(value.stamps) || !value.stamps.every((s) => typeof s === "string")) return false;
  if (!(value.endingId === null || ["final_commit", "final_part", "final_self"].includes(value.endingId as string))) return false;
  if (typeof value.eventSequence !== "number" || !Number.isInteger(value.eventSequence) || value.eventSequence < 0) return false;
  if (value.previewEvidence !== undefined) {
    if (!isRecord(value.previewEvidence)) return false;
    for (const [day, clues] of Object.entries(value.previewEvidence)) {
      if (!isNYCPreviewDay(Number(day)) || String(Number(day)) !== day || Number(day) > value.currentDay ||
          !Array.isArray(clues) || new Set(clues).size !== clues.length ||
          !clues.every(clue => typeof clue === "string" && validNYCPreviewPoint(Number(day), clue))) return false;
    }
  }
  // 交叉一致性：印章必须与已完成天数一一对应，不能有凭空印章。
  const expectedStamps = value.completedDays.map((d) => `nyc_day${d}_stamp`);
  if (expectedStamps.length !== (value.stamps as string[]).length) return false;
  if (!expectedStamps.every((stamp) => (value.stamps as string[]).includes(stamp))) return false;
  return true;
};

export class CampaignProgress {
  private snapshot: CampaignSnapshot;
  private readonly storage: Pick<Storage, "getItem" | "setItem"> | null;
  readonly loadResult: CampaignLoadResult;

  constructor(storage?: Pick<Storage, "getItem" | "setItem"> | null) {
    this.storage = storage === undefined ? (typeof localStorage === "undefined" ? null : localStorage) : storage;
    this.loadResult = this.load();
    this.snapshot = this.loadResult.snapshot;
  }

  get state(): CampaignSnapshot { return cloneSnapshot(this.snapshot); }
  get day(): number { return this.snapshot.currentDay; }
  get affinity(): number { return this.snapshot.affinity; }
  get ending(): EndingId | null { return this.snapshot.endingId; }
  get isComplete(): boolean { return this.snapshot.endingId !== null; }
  get previewInvestigations(): readonly string[] {
    const day = this.snapshot.currentDay;
    return isNYCPreviewDay(day) ? [...(this.snapshot.previewEvidence?.[day] ?? [])] : [];
  }

  investigatePreview(pointId: string): { ok: boolean; reason?: string } {
    const day = this.snapshot.currentDay;
    if (!isNYCPreviewDay(day) || this.isComplete || !validNYCPreviewPoint(day, pointId)) return { ok: false, reason: "当前章节不存在此调查点" };
    if (this.previewInvestigations.includes(pointId)) return { ok: false, reason: "已记录" };
    const next = { ...this.snapshot, eventSequence: this.snapshot.eventSequence + 1,
      previewEvidence: { ...this.snapshot.previewEvidence, [day]: [...this.previewInvestigations, pointId] } };
    try { this.storage?.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(next)); }
    catch { return { ok: false, reason: "存档未写入，请检查浏览器存储后再试" }; }
    this.snapshot = next;
    return { ok: true };
  }

  /** The preview cannot expose later choices before the itinerary or offer a partner on solo. */
  recordPreviewChoice(choiceId: string, optionId: string): ReturnType<CampaignProgress["recordChoice"]> {
    const day = this.day;
    if (!isNYCPreviewDay(day) || !nycPreviewPoints(day).every(point => this.previewInvestigations.includes(point))) {
      return { ok: false, reason: "请先完成当前章节的所有调查" };
    }
    if (this.snapshot.flags.includes("choose_solo_day21")) {
      if ((choiceId === "day25_plan" && optionId !== "day25_independent") ||
          (choiceId === "day27_exclusivity" && optionId !== "day27_decline")) {
        return { ok: false, reason: "这段旅程走的是独行路线" };
      }
    }
    const result = this.recordChoice(choiceId, optionId);
    return result.reason === "save_failed" ? { ok: false, reason: "存档未写入，请检查浏览器存储后再试" } : result;
  }

  finishPreviewDay(): ReturnType<CampaignProgress["advanceDay"]> {
    const day = this.snapshot.currentDay;
    if (!isNYCPreviewDay(day) || !nycPreviewPoints(day).every(point => this.previewInvestigations.includes(point))) {
      return { ok: false, reason: "请先完成当前章节的所有调查" };
    }
    const result = this.advanceDay();
    return result.reason === "save_failed" ? { ok: false, reason: "未能保存进度，请检查浏览器存储后再试" } : result;
  }

  private load(): CampaignLoadResult {
    if (!this.storage) return { snapshot: createCampaignSnapshot(), notes: ["存档不可用，使用内存状态。"], source: "EMPTY" };
    let raw: string | null = null;
    try { raw = this.storage.getItem(CAMPAIGN_STORAGE_KEY); } catch { /* storage blocked */ }
    if (!raw) return { snapshot: createCampaignSnapshot(), notes: ["未发现 30 天剧情存档。"], source: "EMPTY" };
    try {
      const parsed: unknown = JSON.parse(raw);
      if (validateCampaignSnapshot(parsed)) return { snapshot: parsed, notes: [], source: "CURRENT" };
    } catch { /* fall through to recovery */ }
    try { this.storage.setItem(CAMPAIGN_RECOVERY_KEY, raw); } catch { /* keep original in place */ }
    return { snapshot: createCampaignSnapshot(), notes: ["存档校验失败，原始内容已保留为恢复副本；本次从 Day 1 开始。"], source: "RECOVERED" };
  }

  private lastWriteOk = true;
  private persist(): void {
    this.lastWriteOk = true;
    try { this.storage?.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(this.snapshot)); }
    catch { this.lastWriteOk = false; }
  }

  /** 记录当天的一个选择。只允许当天、只允许一次；绝不补发错过的正向记录。 */
  recordChoice(choiceId: string, optionId: string): { ok: boolean; reason?: string } {
    const choice = CAMPAIGN_CHOICES.find((item) => item.id === choiceId);
    if (!choice) return { ok: false, reason: "unknown_choice" };
    if (this.snapshot.endingId) return { ok: false, reason: "campaign_finished" };
    if (choice.dayId !== this.snapshot.currentDay) return { ok: false, reason: "choice_not_on_current_day" };
    if (this.snapshot.choices[choiceId]) return { ok: false, reason: "choice_already_recorded" };
    const option = choice.options.find((item) => item.id === optionId);
    if (!option) return { ok: false, reason: "unknown_option" };
    const previous = cloneSnapshot(this.snapshot);
    this.snapshot.choices[choiceId] = optionId;

    const soloRoute = this.snapshot.flags.includes("choose_solo_day21");
    for (const flag of option.effect.grants) {
      // 大纲：独行路线禁止写入 joint_plan / 第 21 天后不得换人。
      if (soloRoute && (flag === "joint_plan_day25" || flag === "exclusivity_proposed_day27" || flag === "exclusivity_confirmed_day27")) continue;
      if (flag === "choose_davis_day21" && soloRoute) continue;
      if (flag === "choose_solo_day21" && this.snapshot.flags.includes("choose_davis_day21")) continue;
      if (!this.snapshot.flags.includes(flag)) this.snapshot.flags.push(flag);
    }
    let delta = option.effect.affinityDelta;
    // 独行路线不产生共同计划的关系增益。
    if (soloRoute && (choiceId === "day25_plan" || choiceId === "day27_exclusivity")) delta = 0;
    this.snapshot.affinity = clampAffinity(this.snapshot.affinity + delta);
    this.snapshot.eventSequence += 1;
    this.persist();
    if (!this.lastWriteOk) { this.snapshot = previous; return { ok: false, reason: "save_failed" }; }
    return { ok: true };
  }

  /** 当天必须已回答全部必答选择，才能推进；推进会盖印章并解锁下一天。 */
  advanceDay(): { ok: boolean; reason?: string; day?: number; stamp?: string } {
    if (this.snapshot.endingId) return { ok: false, reason: "campaign_finished" };
    const dayId = this.snapshot.currentDay;
    if (dayId > 30) return { ok: false, reason: "campaign_finished" };
    const day = getCampaignDay(dayId);
    const unanswered = day.choiceIds.filter((id) => !this.snapshot.choices[id]);
    if (unanswered.length) return { ok: false, reason: `unanswered_choices:${unanswered.join(",")}` };
    const previous = cloneSnapshot(this.snapshot);
    const stamp = day.passportStampId;
    if (!this.snapshot.completedDays.includes(dayId)) this.snapshot.completedDays.push(dayId);
    if (!this.snapshot.stamps.includes(stamp)) this.snapshot.stamps.push(stamp);
    this.snapshot.currentDay = dayId + 1;
    this.snapshot.eventSequence += 1;
    if (dayId === 30) this.snapshot.endingId = deriveEnding(this.snapshot.flags);
    this.persist();
    if (!this.lastWriteOk) { this.snapshot = previous; return { ok: false, reason: "save_failed" }; }
    return { ok: true, day: this.snapshot.currentDay, stamp };
  }

  /** 供「分别从返程前存档重载，核对选择、护照记录和结局一致」的验收使用。 */
  auditTrail(): { day: number; choices: Record<string, string>; flags: CampaignFlagId[]; affinity: number; stamps: string[]; endingId: EndingId | null } {
    return { day: this.snapshot.currentDay, choices: { ...this.snapshot.choices }, flags: [...this.snapshot.flags], affinity: this.snapshot.affinity, stamps: [...this.snapshot.stamps], endingId: this.snapshot.endingId };
  }

  reset(): void { this.snapshot = createCampaignSnapshot(); this.persist(); }
}

/** 依据大纲关键选择条款推导结局；阈值需产品确认，不作为已验收结论。 */
export const deriveEnding = (flags: readonly CampaignFlagId[]): EndingId => {
  if (flags.includes("choose_solo_day21")) return "final_self";
  const committed = flags.includes("choose_davis_day21")
    && flags.includes("joint_plan_day25")
    && flags.includes("exclusivity_proposed_day27")
    && flags.includes("exclusivity_confirmed_day27")
    && !flags.includes("avoid_day28");
  return committed ? "final_commit" : "final_part";
};

export const campaignChoiceForDay = (dayId: number): readonly string[] => getCampaignDay(dayId).choiceIds;
export { getCampaignChoice, getChoiceOption };
