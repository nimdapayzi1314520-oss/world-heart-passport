import type { DayOneProgress } from "./GameState";
import { getDayOneGuidanceTarget, type GuidanceTarget } from "./DayOneGuidance";

export type TravelChoice = "main" | "memory";
export const DAY_ONE_STOPS = [
  { stage: "harbor", name: "纽约港", subtitle: "NEW YORK HARBOR" },
  { stage: "times_square", name: "时代广场", subtitle: "TIMES SQUARE" },
  { stage: "hotel_lobby", name: "酒店大堂", subtitle: "HEARTLINE HOTEL" },
  { stage: "hotel_room", name: "你的房间", subtitle: "FIRST NIGHT" },
] as const;
const memories = [
  { stage: "harbor", anchorId: "harbor_imprint", label: "港口印记", detail: "去码头的信息架前，记下纽约的第一眼。", flag: "harborMomentSeen" },
  { stage: "times_square", anchorId: "city_coordinate", label: "城市坐标", detail: "在街角信息架前，收下一张纽约便签。", flag: "cityCoordinateCollected" },
  { stage: "hotel_room", anchorId: "window", label: "窗边夜景", detail: "去窗前看一看，留下纽约的第一晚。", flag: "windowMomentSeen" },
] as const;

export function availableMemory(save: DayOneProgress) {
  if (save.stage === "hotel_room" && !save.day1.roomSettled) return null;
  return memories.find(entry => entry.stage === save.stage && !save.day1[entry.flag]) ?? null;
}

export function dayOneDestination(save: DayOneProgress, choice: TravelChoice): GuidanceTarget | null {
  const memory = choice === "memory" ? availableMemory(save) : null;
  return memory ?? getDayOneGuidanceTarget(save);
}

export function passportEntries(save: DayOneProgress) {
  const here = save.stage === "complete" ? DAY_ONE_STOPS.length : DAY_ONE_STOPS.findIndex(stop => stop.stage === save.stage);
  const souvenirs = memories.map(entry => {
    const stop = DAY_ONE_STOPS.findIndex(s => s.stage === entry.stage);
    const status = save.day1[entry.flag] ? "已收录" : here > stop ? "未收录" :
      here < stop ? "尚未抵达" : availableMemory(save) ? "可前往" : "安顿后开启";
    return { ...entry, status };
  });
  return { here, souvenirs, collected: souvenirs.filter(entry => save.day1[entry.flag]).length };
}
