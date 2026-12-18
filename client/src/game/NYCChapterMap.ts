import { getCampaignDay, type EndingId } from "./CampaignScript";

export type NYCVenueVariant = "waterfront" | "park" | "diner" | "studio" | "transit";
export const NYC_VENUE_VARIANTS: Readonly<Record<number, NYCVenueVariant>> = {
  2: "studio", 3: "studio", 4: "waterfront", 5: "park", 6: "diner", 7: "studio",
  8: "park", 9: "waterfront", 10: "transit", 11: "diner", 12: "studio", 13: "transit",
  14: "park", 15: "park", 16: "studio", 17: "transit", 18: "diner", 19: "studio",
  20: "waterfront", 21: "studio", 22: "diner", 23: "diner", 24: "studio",
  25: "waterfront", 26: "studio", 27: "transit", 28: "studio", 29: "waterfront", 30: "waterfront",
};
export function isNYCOutdoor(day: number): boolean {
  return [4,5,8,9,10,13,14,15,17,20,25,29,30].includes(day);
}
export const NYC_ENDINGS: Readonly<Record<EndingId, {title:string; text:string}>> = {
  final_commit: { title:"同行 · 下一段留给生活", text:"Davis 走在你身边，肩上的相机没有开机。你们没有许诺永远，只把下一次见面的日期写进日历，也把可以反悔的余地留给彼此。" },
  final_part: { title:"告别 · 把选择留给自己", text:"码头的灯一点点熄下去。你和 Davis 没拿一次告别否定在纽约发生的一切。你把不该公开的那一页夹回护照，走向自己的出口。" },
  final_self: { title:"独行 · 城市陪你走到这里", text:"天刚亮，你在返程口停了一会儿。你没有等人替你决定下一站，也没有欠任何人一个解释。三十天已经完整，下一页可以晚一点再写。" },
};
export function nycEntryLabel(day: number): string {
  return `继续 Day ${Math.max(2, day)} · ${getCampaignDay(Math.max(2, day)).location}`;
}
