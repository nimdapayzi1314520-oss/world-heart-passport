import { CITIES, DATE_SPOTS, TIMES_OF_DAY } from "../codex/WorldAtlas";
import { getLead } from "../codex/NineLeads";
import { getLore } from "../codex/CharacterLore";
import { hasMetLead, type UnlockState } from "./ChapterUnlock";
import { syncUnlock, type FreeRoamState } from "./FreeRoam";
import { adjustRelation, type RelationshipState } from "./Relationship";

export interface DateSession {
  leadId: string;
  day: number;
  cityId: string;
  spot: string;
  time: FreeRoamState["timeOfDay"];
  step: "invite" | "conversation";
}

type DateWorld = { free: FreeRoamState; unlock: UnlockState; rel: RelationshipState };
export type DateChoice = "invite" | "leave" | "share" | "listen";
export type DateResult = DateWorld & { ok: boolean; session: DateSession | null; message: string };
/**
 * 正式约会与约会副本共用同一同日 token：同一天同一人只能约一次，
 * 不能正式约会 + 副本各刷一次。旧存档的 date_dungeon_day* 一并认账。
 */
export const dateDayToken = (day: number, id: string) => `date_day${day}_${id}`;
export function hasDatedToday(completedSides: readonly string[], day: number, id: string): boolean {
  return completedSides.includes(dateDayToken(day, id))
    || completedSides.includes(`date_dungeon_day${day}_${id}`);
}
const token = dateDayToken;

/**
 * lore 约会文本发生的地点。Noah 的文本写在海堤雨棚（第二地点），
 * 其余角色在第一地点；UI 选地点与 dateView 判定共用此函数，避免对不齐。
 */
export function dateSpotFor(leadId: string): string | undefined {
  return DATE_SPOTS[leadId]?.[leadId === "noah" ? 1 : 0];
}

// The venues and character backgrounds are existing canon. The invitation and dialogue are new.
export function dateView(s: DateSession) {
  const lead = getLead(s.leadId);
  return {
    title: `${lead?.localizedName ?? s.leadId} · ${s.spot}`,
    text: s.step === "invite"
      ? "问他愿不愿意单独待一会儿。今天不合适，也可以改天。"
      : (s.spot === dateSpotFor(s.leadId)
        ? getLore(s.leadId)?.dateScenario
        : `你们在${s.spot}停下来。聊到彼此接下来想做的事时，他没有急着替你回答。`),
    choices: (s.step === "invite"
      ? [{id:"invite", text:"问他愿不愿意留下"}, {id:"leave", text:"今天先不约"}]
      : [{id:"share", text:"说一件自己的事，也给他留出选择"}, {id:"listen",text:"如果他愿意，就先听他说"}, {id:"leave",text:"提议结束约会，下次再聊"}]) as {id:DateChoice; text:string}[],
  };
}

/** 新加坡汇合段（Day20–23 锁线前）九人都在同一座城市，可在汇合地点约会。 */
export const CONVERGENCE_DATE_SPOT = "新加坡 · 海边夜间栈道";
/** 汇合地点的合法 ID（写 token 用，不借用某位男主的数字下标）。 */
export const CONVERGENCE_DATE_SPOT_ID = "convergence";

/**
 * 路线守卫（正式约会 / 约会副本 / 隐藏恋爱支线共用）：独行、锁线他人、
 * 已结算结局时不接受恋爱推进；锁本人或未锁线不挡。
 */
export function romanceRouteBlocked(rel: RelationshipState, leadId: string): boolean {
  return rel.endingLocked || rel.flags.includes("single_route")
    || (!!rel.lockedLeadId && rel.lockedLeadId !== leadId);
}

export function inConvergence(w: { free: FreeRoamState; unlock: UnlockState }): boolean {
  return w.free.cityId === "singapore_city" && w.unlock.currentDay >= 20 && w.unlock.currentDay <= 23;
}

function unavailable(w: DateWorld, leadId: string, spot: string): string | null {
  const convergence = inConvergence(w);
  if (!getLead(leadId) || !(DATE_SPOTS[leadId]?.includes(spot) || (convergence && spot === CONVERGENCE_DATE_SPOT))) return "没有这场约会";
  if (romanceRouteBlocked(w.rel, leadId)) return "当前路线不接受这场约会";
  if (!convergence && !CITIES.some(c => c.id === w.free.cityId && c.characterIds.includes(leadId))) return "先前往对方所在的城市";
  if (!hasMetLead(w.unlock, leadId)) return "先完成与他的初遇剧情";
  if (hasDatedToday(w.unlock.completedSides, w.unlock.currentDay, leadId)) return "今天已经和他约过会了";
  if (w.free.energy < 2) return "至少需要 2 点精力";
  if (w.free.timeOfDay === "night") return "时间太晚，明天再约吧";
  return null;
}

export function beginDate(w: DateWorld, leadId: string, spot: string): DateResult {
  const reason = unavailable(w, leadId, spot);
  if (reason) return { ...w, ok:false, session:null, message:reason };
  return { ...w, ok:true, session:{ leadId, spot, day:w.unlock.currentDay, cityId:w.free.cityId, time:w.free.timeOfDay, step:"invite" }, message:"可以发出邀请" };
}

export function chooseDate(w: DateWorld, s: DateSession, choice: DateChoice): DateResult {
  if (s.day !== w.unlock.currentDay || s.cityId !== w.free.cityId || s.time !== w.free.timeOfDay)
    return { ...w, ok:false, session:null, message:"行程已变，请重新选择约会" };
  const reason = unavailable(w, s.leadId, s.spot);
  if (reason) return { ...w, ok:false, session:null, message:reason };
  if (!dateView(s).choices.some(c => c.id === choice)) return { ...w, ok:false, session:s, message:"该选项不属于当前步骤" };
  if (choice === "leave") return { ...w, ok:true, session:null, message:"这次没有继续；行程和关系没有扣分。" };
  if (choice === "invite") {
    if ((w.rel.leads[s.leadId]?.trust ?? 0) < 5)
      return { ...w, ok:true, session:null, message:"他说今天还不想单独约会。你接受了他的答复，没有扣分。" };
    return { ...w, ok:true, session:{ ...s, step:"conversation" }, message:"他答应留下来聊一会儿。" };
  }
  // Five days remain after Mikkel's first meeting. One meaningful date per day
  // must make either response viable without weakening the locked-route gate.
  const gain = choice === "share" ? { affinity:10, trust:8 } : { affinity:9, trust:10 };
  const keepsake = `约会手记 · ${s.spot}`;
  const message = `完成约会：${s.spot} · 好感 +${gain.affinity} · 信任 +${gain.trust}`;
  const nextTime = TIMES_OF_DAY[TIMES_OF_DAY.findIndex(t => t.id === s.time) + 1]?.id ?? s.time;
  const affinity = (w.free.affinity[s.leadId] ?? 0) + gain.affinity;
  const free = { ...w.free, energy:w.free.energy - 2, timeOfDay:nextTime,
    activeLeadId:s.leadId, affinity:{ ...w.free.affinity, [s.leadId]:affinity },
    souvenirs:w.free.souvenirs.includes(keepsake) ? w.free.souvenirs : [...w.free.souvenirs,keepsake],
    log:[...w.free.log.slice(-60),message] };
  return { ok:true, session:null, message, free,
    rel:adjustRelation(w.rel,s.leadId,{...gain,date:true,memory:`Day ${s.day} · ${keepsake}`}),
    unlock:syncUnlock(w.unlock,{affinity:{[s.leadId]:affinity}, completedSides:[token(s.day,s.leadId)]}) };
}
