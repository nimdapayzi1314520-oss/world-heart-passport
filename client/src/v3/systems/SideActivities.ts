/**
 * 12 类可独立扩展的支线玩法 —— V3.0 新设计
 *
 * 诚实标注：status "playable" 的项目有真实状态变更逻辑，可以实际操作；
 * status "template" 的项目只有可扩展注册结构，内容尚未制作，点击会明确返回
 * 「待扩展」而不是假装完成。绝不把模板冒充已完成的系统。
 */

import { DATE_SPOTS, FINAL_DAY, exploreDataForCity } from "../codex/WorldAtlas";
import { NINE_LEADS, getLead } from "../codex/NineLeads";
import type { FreeRoamState } from "./FreeRoam";
import { syncUnlock, type ActionResult } from "./FreeRoam";
import { hasMetLead, type UnlockState } from "./ChapterUnlock";
import { adjustRelation, initialRelationshipState, type RelationshipState } from "./Relationship";
import {
  CONVERGENCE_DATE_SPOT, CONVERGENCE_DATE_SPOT_ID, dateDayToken, hasDatedToday,
  inConvergence, romanceRouteBlocked,
} from "./Dates";

export type SideActivityKind =
  | "date_dungeon" | "fitness" | "city_treasure" | "part_time_job" | "food_exploration"
  | "festival" | "hidden_romance" | "special_encounter" | "travel_challenge"
  | "social_event" | "hidden_achievement" | "post_game_free_roam";

export interface SideActivityDef {
  kind: SideActivityKind;
  title: string;
  description: string;
  status: "playable" | "template";
  source: "new-design";
}

export const SIDE_ACTIVITIES: readonly SideActivityDef[] = [
  { kind: "date_dungeon", title: "男主专属约会副本", description: "以历史 DATE_SPOTS 的专属约会地点为入口，推进角色好感度与专属纪念品。", status: "playable", source: "new-design" },
  { kind: "fitness", title: "健身及运动互动", description: "在健身房/公园消耗精力，换取体力上限与角色互动。", status: "playable", source: "new-design" },
  { kind: "city_treasure", title: "城市寻宝", description: "按历史地点线索寻找纪念品，集齐触发隐藏成就。", status: "playable", source: "new-design" },
  { kind: "part_time_job", title: "兼职与旅行资金", description: "消耗精力换取旅行资金，供快速旅行与美食探索使用。", status: "playable", source: "new-design" },
  { kind: "food_exploration", title: "美食探索", description: "花费资金体验在地美食，恢复精力并收藏一条城市注脚。", status: "playable", source: "new-design" },
  { kind: "travel_challenge", title: "旅行挑战", description: "完成独行旅行挑战，作为多条件章节解锁的一条路径。", status: "playable", source: "new-design" },
  { kind: "social_event", title: "多人社交事件", description: "与多位男主/居民共同参与的社交事件，不进入排他关系。", status: "playable", source: "new-design" },
  { kind: "hidden_achievement", title: "隐藏成就与纪念品", description: "汇总已达成的隐藏成就与全部旅行纪念品。", status: "playable", source: "new-design" },
  { kind: "post_game_free_roam", title: "通关后的自由探索", description: "Day 32 之后继续自由探索，不影响已判定结局。", status: "playable", source: "new-design" },
  { kind: "festival", title: "节日活动", description: "按旅程日期开放在地节日，消耗资金与精力换取限定纪念品与护照印章（V4.0 新设计）。", status: "playable", source: "new-design" },
  { kind: "hidden_romance", title: "隐藏恋爱剧情", description: "需要正向旗标、好感度与隐藏地点；满足条件后触发专属隐藏剧情（V4.0 新设计）。", status: "playable", source: "new-design" },
  { kind: "special_encounter", title: "特殊人物相遇事件", description: "探索达到 3 处后确定性遭遇未锁线男主，写入人物记忆（V4.0 新设计）。", status: "playable", source: "new-design" },
];

interface CoreResult {
  ok: boolean;
  freeRoam: FreeRoamState;
  unlock: UnlockState;
  rel: RelationshipState;
  message: string;
}

export type SideResult = CoreResult;

function pushLog(s: FreeRoamState, text: string): FreeRoamState {
  return { ...s, log: [...s.log.slice(-60), text] };
}

/**
 * 执行支线玩法。payload 说明：
 *  date_dungeon / city_treasure / food_exploration / travel_challenge / social_event 用 { leadId?, placeIndex?, subject? }
 */
function runSideActivityCore(kind: SideActivityKind, freeRoam: FreeRoamState, unlock: UnlockState, payload: Record<string, unknown> = {}, rel: RelationshipState = initialRelationshipState()): CoreResult {
  const def = SIDE_ACTIVITIES.find((d) => d.kind === kind);
  if (!def) return { ok: false, freeRoam, unlock, rel, message: "未知支线类型" };
  if (def.status === "template") {
    return { ok: false, freeRoam: pushLog(freeRoam, `○ ${def.title}：${def.description}`), unlock, rel, message: `${def.title} 目前只是可扩展框架，内容待扩展（未标记为完成）` };
  }
  const P = (k: string) => (typeof payload[k] === "string" ? (payload[k] as string) : undefined);

  switch (kind) {
    case "date_dungeon": {
      const leadId = P("leadId") ?? freeRoam.activeLeadId;
      if (!leadId) return { ok: false, freeRoam, unlock, rel, message: "尚未选择同行男主，先通过探索或相遇确定对象" };
      const lead = getLead(leadId);
      if (!lead) return { ok: false, freeRoam, unlock, rel, message: "角色资料缺失" };
      // 与正式约会同一标准：已初遇、在对方城市、路线不冲突、每日每人一次。
      if (!hasMetLead(unlock, leadId)) return { ok: false, freeRoam, unlock, rel, message: "先完成与他的初遇剧情" };
      const convergence = inConvergence({ free: freeRoam, unlock });
      if (lead.cityId !== freeRoam.cityId && !convergence) return { ok: false, freeRoam, unlock, rel, message: "先前往对方所在的城市" };
      if (romanceRouteBlocked(rel, leadId)) {
        return { ok: false, freeRoam, unlock, rel, message: "当前路线不接受这场约会" };
      }
      // 与正式约会共用同日 token：同一天同一人只能约一次（旧副本 token 一并认账）。
      const dayToken = dateDayToken(unlock.currentDay, leadId);
      if (hasDatedToday(unlock.completedSides, unlock.currentDay, leadId)) return { ok: false, freeRoam, unlock, rel, message: "今天已经和他约过会了" };
      // 扣费/写 token 前先校验下标：汇合段只有一个汇合地点（下标 0），
      // 其余时候下标须落在该男主 DATE_SPOTS 范围内；非法下标直接拒绝。
      const spots = convergence ? [CONVERGENCE_DATE_SPOT] : (DATE_SPOTS[leadId] ?? []);
      const index = payload.placeIndex === undefined ? 0 : payload.placeIndex;
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= spots.length) {
        return { ok: false, freeRoam, unlock, rel, message: "该男主暂无此约会地点" };
      }
      const spot = spots[index];
      const spotId = convergence ? CONVERGENCE_DATE_SPOT_ID : String(index);
      if (freeRoam.funds < 20) return { ok: false, freeRoam, unlock, rel, message: "约会副本需要 20 旅行资金" };
      if (freeRoam.energy < 3) return { ok: false, freeRoam, unlock, rel, message: "约会副本需要至少 3 点精力" };
      const affinity = { ...freeRoam.affinity, [leadId]: (freeRoam.affinity[leadId] ?? 0) + 6 };
      const keepsake = `${spot} · 约会纪念`;
      const delta: ActionResult["unlockDelta"] = {
        affinity: { [leadId]: affinity[leadId] },
        completedSides: [`date_${leadId}_${spotId}`, dayToken],
        hiddenEvents: [`date_spot_${spotId}`],
      };
      const fr = pushLog({ ...freeRoam, funds: freeRoam.funds - 20, energy: freeRoam.energy - 3, affinity,
        souvenirs: freeRoam.souvenirs.includes(keepsake) ? freeRoam.souvenirs : [...freeRoam.souvenirs, keepsake] },
        `✓ 约会副本：与 ${leadId} 在「${spot}」共度一段没有镜头的时光，好感度 +6，获得「${keepsake}」`);
      // 奖励口径与正式约会统一：副本占用同日正式约会机会，好感就必须落到
      // 锁线/HE 读取的 rel（+6，与 free.affinity 同步），约会数一并计。
      const nextRel = adjustRelation(rel, leadId, { affinity: 6, date: true, memory: `约会副本 · ${spot}` });
      return { ok: true, freeRoam: fr, unlock: syncUnlock(unlock, delta), rel: nextRel, message: `完成 ${leadId} 的约会副本：${spot}` };
    }
    case "fitness": {
      if (unlock.completedSides.includes(`fitness_day${freeRoam.day}`)) return { ok: false, freeRoam, unlock, rel, message: "今天已经健身过了，明天再来" };
      if (freeRoam.energy < 4) return { ok: false, freeRoam, unlock, rel, message: "健身需要至少 4 点精力" };
      const fr = pushLog({ ...freeRoam, energy: freeRoam.energy - 4,
        achievements: freeRoam.achievements.includes("fitness_first") ? freeRoam.achievements : [...freeRoam.achievements, "fitness_first"] },
        "✓ 健身及运动互动：完成一组训练，获得隐藏成就「第一次坚持」");
      return { ok: true, freeRoam: fr, unlock: syncUnlock(unlock, { completedSides: ["fitness", `fitness_day${freeRoam.day}`] }), rel, message: "完成健身互动" };
    }
    case "city_treasure": {
      // 按当前所在城市取地点，不按同行者读其他城市的数据。
      const data = exploreDataForCity(freeRoam.cityId);
      if (!data) return { ok: false, freeRoam, unlock, rel, message: "当前城市没有寻宝地点" };
      const idx = typeof payload.placeIndex === "number" ? (payload.placeIndex as number) : 0;
      const p = data.places[idx];
      if (!p) return { ok: false, freeRoam, unlock, rel, message: "寻宝地点不存在" };
      const already = freeRoam.souvenirs.includes(p.keepsake);
      const fr = pushLog({ ...freeRoam,
        souvenirs: already ? freeRoam.souvenirs : [...freeRoam.souvenirs, p.keepsake],
        achievements: already ? freeRoam.achievements : [...freeRoam.achievements, `treasure_${data.key}_${idx}`] },
        already ? `○ 城市寻宝：「${p.keepsake}」已在收藏中` : `✓ 城市寻宝：在「${p.name}」找到「${p.keepsake}」`);
      return { ok: !already, freeRoam: fr, unlock: syncUnlock(unlock, { completedSides: already ? [] : [`treasure_${data.key}_${idx}`], hiddenEvents: already ? [] : [`treasure_${data.key}_${idx}`] }), rel,
        message: already ? "该纪念品已收藏" : `找到「${p.keepsake}」` };
    }
    case "part_time_job": {
      if (unlock.completedSides.includes(`part_time_job_day${freeRoam.day}`)) return { ok: false, freeRoam, unlock, rel, message: "今天已经兼职过了，明天再来" };
      if (freeRoam.energy < 4) return { ok: false, freeRoam, unlock, rel, message: "兼职需要至少 4 点精力" };
      const fr = pushLog({ ...freeRoam, energy: freeRoam.energy - 4, funds: freeRoam.funds + 35 }, "✓ 兼职：完成一段短工，旅行资金 +35");
      return { ok: true, freeRoam: fr, unlock: syncUnlock(unlock, { completedSides: ["part_time_job", `part_time_job_day${freeRoam.day}`] }), rel, message: "兼职完成，资金 +35" };
    }
    case "food_exploration": {
      if (unlock.completedSides.includes(`food_exploration_day${freeRoam.day}`)) return { ok: false, freeRoam, unlock, rel, message: "今天已经体验过在地美食了，明天再来" };
      if (freeRoam.funds < 12) return { ok: false, freeRoam, unlock, rel, message: "美食探索需要 12 旅行资金" };
      const subject = P("subject") ?? `${exploreDataForCity(freeRoam.cityId)?.city ?? "当地"}在地小食`;
      const fr = pushLog({ ...freeRoam, funds: freeRoam.funds - 12, energy: Math.min(20, freeRoam.energy + 2),
        souvenirs: freeRoam.souvenirs.includes(`${subject} · 味道笔记`) ? freeRoam.souvenirs : [...freeRoam.souvenirs, `${subject} · 味道笔记`] },
        `✓ 美食探索：${subject}，精力 +2，收下一条城市注脚`);
      return { ok: true, freeRoam: fr, unlock: syncUnlock(unlock, { completedSides: ["food_exploration", `food_exploration_day${freeRoam.day}`] }), rel, message: `体验${subject}` };
    }
    case "travel_challenge": {
      const id = `solo_day${freeRoam.day}`;
      if (unlock.soloChallenges.includes(id)) return { ok: false, freeRoam, unlock, rel, message: "今日独行旅行挑战已完成" };
      if (freeRoam.photos.length < 1) return { ok: false, freeRoam, unlock, rel, message: "独行挑战前置条件：至少完成一次拍照打卡" };
      const fr = pushLog(freeRoam, `✓ 独行旅行挑战：按自己的速度走完 Day ${freeRoam.day}，不借助任何关系推进`);
      return { ok: true, freeRoam: fr, unlock: syncUnlock(unlock, { soloChallenges: [id], completedSides: [id] }), rel, message: "完成独行旅行挑战，可作为章节解锁路径" };
    }
    case "social_event": {
      if (freeRoam.npcTalks.length < 1) return { ok: false, freeRoam, unlock, rel, message: "多人社交事件前置条件：至少与一位 NPC 交谈" };
      // 与健身/兼职/美食同一口径：日标记限同日一次，防无限回精力；跨天自动重置。
      // 旧存档只有 "social_event" 无日标记，升级后当天仍可参加一次。
      if (unlock.completedSides.includes(`social_event_day${freeRoam.day}`)) return { ok: false, freeRoam, unlock, rel, message: "今天已经参加过社交事件了，明天再来" };
      const fr = pushLog({ ...freeRoam, energy: Math.min(20, freeRoam.energy + 1),
        achievements: freeRoam.achievements.includes("social_first") ? freeRoam.achievements : [...freeRoam.achievements, "social_first"] },
        "✓ 多人社交事件：与居民和同行者并肩停留，不进入排他关系");
      return { ok: true, freeRoam: fr, unlock: syncUnlock(unlock, { completedSides: ["social_event", `social_event_day${freeRoam.day}`] }), rel, message: "完成多人社交事件" };
    }
    case "hidden_achievement":
      return { ok: true, freeRoam: pushLog(freeRoam, `○ 隐藏成就 ${freeRoam.achievements.length} 项 / 纪念品 ${freeRoam.souvenirs.length} 件`), unlock, rel,
        message: `已达成隐藏成就 ${freeRoam.achievements.length} 项，收藏纪念品 ${freeRoam.souvenirs.length} 件` };
    case "post_game_free_roam": {
      if (freeRoam.day < FINAL_DAY) return { ok: false, freeRoam, unlock, rel, message: `通关后自由探索需到达 Day ${FINAL_DAY}` };
      return { ok: true, freeRoam: pushLog(freeRoam, "○ 通关后自由探索：继续按自己的节奏行走，结局判定不再改变"), unlock, rel,
        message: "已进入通关后自由探索" };
    }
    default:
      return { ok: false, freeRoam, unlock, rel, message: "该支线类型尚未实现" };
  }
}

// ---------------------------------------------------------------------------
// V4.0：原 3 个模板补成真实可玩内容（全部 new-design，不冒充历史）
// ---------------------------------------------------------------------------

/**
 * 节日日程：V4.0 新设计，按 32 天排期开放（城市校验保持），十城各至少一场：
 * 纽约 Day2、温哥华 Day5、里约 Day6、东京 Day9、首尔 Day10、日内瓦 Day13、
 * 都柏林 Day15、巴塞罗那 Day16、哥本哈根 Day19、新加坡 Day22 与终章 Day32。
 * 均落在玩家身在该城的日子（第 4 批补齐温哥华/东京/日内瓦/都柏林/哥本哈根）。
 */
export const FESTIVALS: Readonly<Record<number, { name: string; city: string; cityId: string; note: string }>> = {
  2: { name: "纽约冬夜市集", city: "纽约", cityId: "new_york", note: "热饮摊在街角冒着白气，陌生人共用一张长桌。" },
  5: { name: "温哥华海堤灯会", city: "温哥华", cityId: "vancouver", note: "雨棚下挂起一串暖灯，骑行者放慢速度穿过光晕。" },
  6: { name: "里约街头色彩节", city: "里约热内卢", cityId: "rio", note: "彩色石阶被雨水洗亮，鼓点从坡道另一侧传来。" },
  9: { name: "东京河岸夜市", city: "东京", cityId: "tokyo", note: "隅田川边的摊位亮起纸灯，错音和笑声一起被晚风带远。" },
  10: { name: "首尔汉江灯光节", city: "首尔", cityId: "seoul", note: "河岸灯串沿着步道亮起，便利店露台上有人分食夜宵。" },
  13: { name: "日内瓦湖畔钟声节", city: "日内瓦", cityId: "geneva", note: "整点钟声里湖面亮起小灯，船主们把缆绳系成结。" },
  15: { name: "都柏林运河音乐夜", city: "都柏林", cityId: "dublin", note: "运河长椅边有人弹起没唱过的歌，窄船放慢了速度。" },
  16: { name: "巴塞罗那秋夜剧场节", city: "巴塞罗那", cityId: "barcelona", note: "旧城广场的露天舞台没有检票口，谁都可以停下。" },
  19: { name: "哥本哈根港湾公共夜", city: "哥本哈根", cityId: "copenhagen", note: "港湾台阶被不同年龄的人占满，没有规定哪里是座位。" },
  22: { name: "新加坡夜灯转运节", city: "新加坡", cityId: "singapore_city", note: "终点与起点在同一座城市相遇，灯把每个人的影子拉长。" },
  32: { name: "护照终章夜", city: "新加坡", cityId: "singapore_city", note: "所有印章汇成最后一页，节日为你一个人亮灯。" },
};

function runFestival(free: FreeRoamState, unlock: UnlockState, rel: RelationshipState): SideResult {
  const fest = FESTIVALS[free.day];
  if (!fest) return { ok: false, freeRoam: free, unlock, rel, message: `Day ${free.day} 没有开放节日` };
  if (free.cityId !== fest.cityId) return { ok: false, freeRoam: free, unlock, rel, message: `「${fest.name}」在${fest.city}举办，先前往${fest.city}` };
  const keepsake = `${fest.name} · 限定纪念`;
  if (free.souvenirs.includes(keepsake)) return { ok: false, freeRoam: free, unlock, rel, message: "本次节日纪念品已收集" };
  if (free.funds < 20) return { ok: false, freeRoam: free, unlock, rel, message: "节日活动需要 20 旅行资金" };
  if (free.energy < 3) return { ok: false, freeRoam: free, unlock, rel, message: "节日活动需要至少 3 点精力" };
  const stamp = `${fest.city} · ${fest.name}`;
  let nextRel = rel;
  // 同行好感只给已初遇且确实在场的人（本城角色或锁线同行者），不在异国给缺席者加分。
  const companion = free.activeLeadId ? getLead(free.activeLeadId) : undefined;
  if (companion && hasMetLead(unlock, companion.id) && (companion.cityId === free.cityId || rel.lockedLeadId === companion.id)) {
    nextRel = adjustRelation(nextRel, companion.id, { affinity: 3, memory: `节日 · ${fest.note}` });
  }
  const nextFree = pushLog({ ...free, funds: free.funds - 20, energy: free.energy - 3,
    souvenirs: [...free.souvenirs, keepsake], stamps: free.stamps.includes(stamp) ? free.stamps : [...free.stamps, stamp] },
    `✓ 节日活动「${fest.name}」：${fest.note} 获得「${keepsake}」与印章`);
  return { ok: true, freeRoam: nextFree, unlock: syncUnlock(unlock, { stamps: [stamp], completedSides: [`festival_day${free.day}`] }),
    rel: nextRel, message: `参加 ${fest.name}，获得限定纪念品与印章` };
}

function runHiddenRomance(free: FreeRoamState, unlock: UnlockState, rel: RelationshipState): SideResult {
  const id = free.activeLeadId;
  if (!id) return { ok: false, freeRoam: free, unlock, rel, message: "尚未确定同行男主，先通过探索或相遇建立关系" };
  const lead = getLead(id);
  const r = rel.leads[id];
  if (!lead || !r) return { ok: false, freeRoam: free, unlock, rel, message: "角色资料缺失" };
  // 与正式约会共用路线守卫：独行/锁他人/已结算时不触发隐藏恋爱剧情。
  if (romanceRouteBlocked(rel, id)) return { ok: false, freeRoam: free, unlock, rel, message: "当前路线不接受这段隐藏剧情" };
  if (!hasMetLead(unlock, id)) return { ok: false, freeRoam: free, unlock, rel, message: "先完成与他的初遇剧情" };
  if (lead.cityId !== free.cityId && rel.lockedLeadId !== id) return { ok: false, freeRoam: free, unlock, rel, message: "先前往对方所在的城市" };
  const memory = `隐藏恋爱剧情 · ${lead.localizedName}`;
  if (r.memories.includes(memory)) return { ok: false, freeRoam: free, unlock, rel, message: "该角色的隐藏剧情已经发生" };
  if (free.hiddenPlaces.length === 0) return { ok: false, freeRoam: free, unlock, rel, message: "尚未发现隐藏地点，无法触发隐藏剧情" };
  if (r.affinity < 40) return { ok: false, freeRoam: free, unlock, rel, message: `好感度 ${r.affinity} / 40，不足以触发隐藏剧情` };
  if (r.positiveFlags.length < 2) return { ok: false, freeRoam: free, unlock, rel, message: `正向旗标 ${r.positiveFlags.length} / 2，不足` };
  // 隐藏剧情不补发正向核心旗标（守不补发原则）：旗标只能由主线认真回应获得。
  const nextRel = adjustRelation(rel, id, {
    affinity: 8, trust: 6, date: true, memory,
    pivotalChoice: "hidden_romance_triggered",
  });
  const nextFree = pushLog({ ...free, souvenirs: free.souvenirs.includes(`${lead.localizedName} · 未公开的一页`)
    ? free.souvenirs : [...free.souvenirs, `${lead.localizedName} · 未公开的一页`] },
    `✓ 隐藏恋爱剧情：${lead.localizedName} 带你去没有观众的地方，把一段没有写进行程的话说完`);
  return { ok: true, freeRoam: nextFree, unlock: syncUnlock(unlock, { hiddenEvents: [`hidden_romance_${id}`], completedSides: [`hidden_romance_${id}`] }),
    rel: nextRel, message: `触发 ${lead.localizedName} 的隐藏恋爱剧情` };
}

function runSpecialEncounter(free: FreeRoamState, unlock: UnlockState, rel: RelationshipState): SideResult {
  const explored = free.achievements.filter((a) => a.startsWith("explore_")).length;
  if (explored < 3) return { ok: false, freeRoam: free, unlock, rel, message: `特殊相遇需要探索 3 处地点（当前 ${explored}）` };
  const dayFlag = `encounter_day${free.day}`;
  if (unlock.hiddenEvents.includes(dayFlag)) return { ok: false, freeRoam: free, unlock, rel, message: "今天的特殊相遇已经发生" };
  // 只偶遇已完成初遇、且人在当前城市的角色；未登场者不能提前出现。
  // 新加坡汇合段（Day20 起）九人都在同一座城市，已初遇者均可偶遇；
  // 确定性挑选：按 day + 探索数取模，避开已锁线对象。
  const inConvergence = free.cityId === "singapore_city" && free.day >= 20;
  const pool = NINE_LEADS.filter((l) => l.id !== rel.lockedLeadId && hasMetLead(unlock, l.id)
    && (l.cityId === free.cityId || inConvergence));
  if (pool.length === 0) return { ok: false, freeRoam: free, unlock, rel, message: "当前城市还没有可以偶遇的已认识角色" };
  const idx = (free.day + explored) % pool.length;
  const lead = pool[idx];
  const memory = `特殊相遇 · ${lead.localizedName}`;
  const nextRel = adjustRelation(rel, lead.id, { affinity: 4, memory });
  const nextFree = pushLog({ ...free, souvenirs: free.souvenirs.includes("一次没有预告的相遇")
    ? free.souvenirs : [...free.souvenirs, "一次没有预告的相遇"] },
    `✓ 特殊人物相遇：在街角遇见 ${lead.localizedName}，你们在主线之外停留了一会儿`);
  return { ok: true, freeRoam: nextFree, unlock: syncUnlock(unlock, { hiddenEvents: [dayFlag, `encounter_${lead.id}`], completedSides: [`encounter_day${free.day}`] }),
    rel: nextRel, message: `偶遇 ${lead.localizedName}，好感度 +4` };
}

/** 执行支线玩法（V4 接口）：额外接收关系状态，三类新玩法会真实写入它。 */
export function runSideActivity(
  kind: SideActivityKind,
  freeRoam: FreeRoamState,
  unlock: UnlockState,
  payload: Record<string, unknown> = {},
  relState?: RelationshipState,
): SideResult {
  const rel = relState ?? initialRelationshipState();
  if (kind === "festival") return runFestival(freeRoam, unlock, rel);
  if (kind === "hidden_romance") return runHiddenRomance(freeRoam, unlock, rel);
  if (kind === "special_encounter") return runSpecialEncounter(freeRoam, unlock, rel);
  return runSideActivityCore(kind, freeRoam, unlock, payload, rel);
}

export const PLAYABLE_COUNT = SIDE_ACTIVITIES.filter((a) => a.status === "playable").length;
export const TEMPLATE_COUNT = SIDE_ACTIVITIES.filter((a) => a.status === "template").length;
