import { getLead } from "../v3/codex/NineLeads";
import { adjustRelation } from "../v3/systems/Relationship";
import type { GameData } from "./SaveSystem";

export const MARKET_ITEMS = [
  { id: "city-coat", name: "轻便旅行外套", kind: "clothing", price: 24, description: "旅程服装记录；当前不更换 3D 模型。" },
  { id: "linen-shirt", name: "亚麻衬衫", kind: "clothing", price: 18, description: "旅程服装记录；当前不更换 3D 模型。" },
  { id: "travel-journal", name: "旅行手账", kind: "gift", price: 12, description: "可送给一位已遇见的旅伴，记录一次真实互动。" },
  { id: "city-postcard", name: "城市明信片", kind: "gift", price: 6, description: "可送给一位已遇见的旅伴，记录一次真实互动。" },
] as const;

const ownedKey = (id: string) => `v4_market_owned:${id}`;
const equipPrefix = "v4_market_equip:";
const giftPrefix = (id: string) => `v4_market_gift:${id}:`;
const itemById = (id: string) => MARKET_ITEMS.find(item => item.id === id);

export function marketState(data: GameData) {
  const flags = data.unlock.completedSides;
  const owned = MARKET_ITEMS.filter(item => flags.includes(ownedKey(item.id))).map(item => item.id as string);
  const equipped = MARKET_ITEMS.find(item => item.kind === "clothing" && owned.includes(item.id) && flags.includes(equipPrefix + item.id))?.id ?? null;
  const gifted: Record<string, string> = {};
  for (const item of MARKET_ITEMS) {
    if (item.kind !== "gift" || !owned.includes(item.id)) continue;
    const prefix = giftPrefix(item.id);
    const flag = flags.find(flag => flag.startsWith(prefix) && getLead(flag.slice(prefix.length)));
    if (flag) gifted[item.id] = flag.slice(prefix.length);
  }
  return { owned, equipped, gifted };
}

export function hasMetMarketLead(data: GameData, leadId: string) {
  if (!getLead(leadId)) return false;
  return data.unlock.completedMain.some(id => id.endsWith(`_${leadId}_m`) && /^nine_day\d+_/.test(id)) ||
    (leadId === "davis" && data.free.npcTalks.includes("davis_encounter"));
}

export interface MarketResult { ok: boolean; data: GameData; message: string }
const fail = (data: GameData, message: string): MarketResult => ({ ok: false, data, message });

export function buyMarketItem(data: GameData, itemId: string): MarketResult {
  const item = itemById(itemId);
  if (!item) return fail(data, "商品不存在");
  if (data.unlock.completedSides.includes(ownedKey(itemId))) return fail(data, "此商品已经买过");
  if (data.free.funds < item.price) return fail(data, "旅行资金不足");
  return {
    ok: true, message: `已购入${item.name}，花费 ${item.price} 旅行资金`,
    data: { ...data, free: { ...data.free, funds: data.free.funds - item.price },
      unlock: { ...data.unlock, completedSides: [...data.unlock.completedSides, ownedKey(itemId)] } },
  };
}

export function equipMarketItem(data: GameData, itemId: string | null): MarketResult {
  const item = itemId === null ? null : itemById(itemId);
  if (itemId !== null && (item?.kind !== "clothing" || !data.unlock.completedSides.includes(ownedKey(itemId)))) {
    return fail(data, "只能穿戴已购入的服装");
  }
  const completedSides = data.unlock.completedSides.filter(flag => !flag.startsWith(equipPrefix));
  if (item) completedSides.push(equipPrefix + item.id);
  return { ok: true, message: item ? `已选择${item.name}（档案记录）` : "已恢复默认旅行服装",
    data: { ...data, unlock: { ...data.unlock, completedSides } } };
}

export function giftMarketItem(data: GameData, itemId: string, leadId: string): MarketResult {
  const item = itemById(itemId);
  const lead = getLead(leadId);
  if (!lead || !hasMetMarketLead(data, leadId)) return fail(data, "你们还没有见过面");
  if (item?.kind !== "gift" || !data.unlock.completedSides.includes(ownedKey(itemId))) return fail(data, "请先购入礼物");
  if (data.rel.endingLocked) return fail(data, "本次旅程已结算");
  if (data.unlock.completedSides.some(flag => flag.startsWith(giftPrefix(itemId)))) return fail(data, "这件礼物已经送出");
  const message = `你把${item.name}送给了${lead.localizedName}。他收下了这份旅途纪念。好感 +2`;
  const affinity = (data.free.affinity[leadId] ?? 0) + 2;
  return {
    ok: true, message,
    data: { ...data,
      unlock: { ...data.unlock, affinity: { ...data.unlock.affinity, [leadId]: affinity },
        completedSides: [...data.unlock.completedSides, giftPrefix(itemId) + leadId] },
      free: { ...data.free, affinity: { ...data.free.affinity, [leadId]: affinity }, log: [...data.free.log.slice(-60), message] },
      rel: adjustRelation(data.rel, leadId, { affinity: 2, memory: `Day ${data.unlock.currentDay} · 收到${item.name}` }) },
  };
}
