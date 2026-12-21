/**
 * 32 日世界旅行的场景生产合同。
 * 每一天明确城市、3D 模板、可替换场景槽和美术交付项；统一运行时已可玩
 * Day1–32（文本/探索层），3D 场景槽仍为开发缩景，不得标为正式完成。
 * 排期：纽约 1–3、温哥华 4–5、里约 6–7（Day7 晚 Davis 远程通话）、东京 8–9、
 * 首尔 10–11、日内瓦 12–13、都柏林 14–15、巴塞罗那 16–17、哥本哈根 18–19、
 * 新加坡汇合 20–22、锁线 23、路线 24–31 回锁线角色城市（目录以新加坡转运
 * 为占位槽，实际城市随锁线角色）、结局 32 回新加坡最终门站。
 */
import type { SceneTemplateKind, TimeOfDay } from "./GameFoundation";

export type DayRouteContract = {
  dayId: number;
  cityId: string;
  cityName: string;
  sceneSlotId: string;
  template: SceneTemplateKind;
  timeOfDay: TimeOfDay;
  visualBrief: string;
  requiredAssetSlots: readonly string[];
  releaseState: "playable" | "planned";
};

const day = (dayId: number, cityId: string, cityName: string, sceneSlotId: string, template: SceneTemplateKind, timeOfDay: TimeOfDay, visualBrief: string, releaseState: "playable" | "planned" = "planned"): DayRouteContract => ({
  dayId, cityId, cityName, sceneSlotId, template, timeOfDay, visualBrief,
  requiredAssetSlots: [`assets/3d/scenes/${sceneSlotId}.glb`, `assets/environment/${sceneSlotId}_panorama.png`, `assets/audio/${sceneSlotId}_ambient.ogg`],
  releaseState,
});

export const DAY_ROUTE_CATALOG: readonly DayRouteContract[] = [
  day(1, "new_york", "纽约", "new_york_day1", "Street", "evening", "港口抵达、Midtown 街区与第一晚酒店。", "playable"),
  day(2, "new_york", "纽约", "new_york_day2", "Studio", "morning", "布鲁克林独立纪录片工作室与河岸街道。"),
  day(3, "new_york", "纽约", "new_york_day3", "Studio", "morning", "曼哈顿试映室与离开纽约前的告别。"),
  day(4, "vancouver", "温哥华", "vancouver_day4", "Park", "morning", "山海步道与救援小屋入口。"),
  day(5, "vancouver", "温哥华", "vancouver_day5", "Harbor", "golden_hour", "海湾步道、码头灯火与城市远景。"),
  day(6, "rio", "里约热内卢", "rio_day6", "Street", "afternoon", "鼓乐工作室通往山城街区。"),
  day(7, "rio", "里约热内卢", "rio_day7", "Rooftop", "evening", "静谧观景台与海湾夜色；夜里接 Davis 远程通话。"),
  day(8, "tokyo", "东京", "tokyo_day8", "Studio", "afternoon", "能乐后台与安静的排练空间。"),
  day(9, "tokyo", "东京", "tokyo_day9", "Street", "night", "雨夜小街与剧场外的步行路线。"),
  day(10, "seoul", "首尔", "seoul_day10", "Studio", "afternoon", "电竞训练中心与观赛空间。"),
  day(11, "seoul", "首尔", "seoul_day11", "Interior", "night", "复盘室与深夜便利店街角。"),
  day(12, "geneva", "日内瓦", "geneva_day12", "Studio", "morning", "钟表工坊的精密室内场景。"),
  day(13, "geneva", "日内瓦", "geneva_day13", "Street", "golden_hour", "湖畔咖啡巷与傍晚街景。"),
  day(14, "dublin", "都柏林", "dublin_day14", "Interior", "evening", "老酒吧与楼上音乐室。"),
  day(15, "dublin", "都柏林", "dublin_day15", "Street", "evening", "石板街巷、运河书店与社区酒吧。"),
  day(16, "barcelona", "巴塞罗那", "barcelona_day16", "Studio", "afternoon", "排练厅、摄影棚与剧院后场。"),
  day(17, "barcelona", "巴塞罗那", "barcelona_day17", "Street", "evening", "旧城广场与海边夜路。"),
  day(18, "copenhagen", "哥本哈根", "copenhagen_day18", "Street", "afternoon", "施工现场、运河与极简居所之间。"),
  day(19, "copenhagen", "哥本哈根", "copenhagen_day19", "Harbor", "evening", "港口浴场与海面反光。"),
  day(20, "singapore_city", "新加坡", "singapore_day20", "Park", "golden_hour", "汇合首日：滨海花园、熟食中心与海边夜间栈道。"),
  day(21, "singapore_city", "新加坡", "singapore_day21", "Transit", "night", "汇合次日：艺术中心、交流馆与旧工坊。"),
  day(22, "singapore_city", "新加坡", "singapore_day22", "Market", "night", "汇合末日：河畔小酒馆、设计展览馆与社区排练室。"),
  day(23, "singapore_city", "新加坡", "singapore_day23", "Transit", "evening", "汇合门站与锁线选择空间。"),
  day(24, "singapore_city", "新加坡", "route_day24", "Market", "night", "路线首日抵达锁线角色城市（独行留新加坡转运）。"),
  day(25, "singapore_city", "新加坡", "route_day25", "Interior", "evening", "日常亲密：锁线城市的日常空间。"),
  day(26, "singapore_city", "新加坡", "route_day26", "Studio", "afternoon", "现实冲突：工作与关系的交界。"),
  day(27, "singapore_city", "新加坡", "route_day27", "Rooftop", "golden_hour", "共同计划：把未来写进日历。"),
  day(28, "singapore_city", "新加坡", "route_day28", "Street", "afternoon", "关系压力：外部目光与内部节奏。"),
  day(29, "singapore_city", "新加坡", "route_day29", "Harbor", "golden_hour", "排他确认：把边界说清楚。"),
  day(30, "singapore_city", "新加坡", "route_day30", "Hotel", "night", "关系危机：无镜头的私密空间与可退出边界。"),
  day(31, "singapore_city", "新加坡", "route_day31", "Interior", "afternoon", "最终准备与排他补确认。"),
  day(32, "singapore_city", "新加坡", "singapore_day32", "Transit", "night", "最终门站与返程出口。"),
] as const;

export const getDayRoute = (dayId: number): DayRouteContract => {
  const route = DAY_ROUTE_CATALOG.find((item) => item.dayId === dayId);
  if (!route) throw new Error(`Missing Day ${dayId} route contract.`);
  return route;
};

/**
 * 路线段（Day24–31）目录城市是占位：实际城市随锁线角色动态解析，
 * 与运行时 CampaignItinerary.nextStoryDestination 同一口径。
 * lockedCity 为锁线角色城市（独行/未锁线传 null，留新加坡转运）。
 */
export const resolveDayRoute = (
  dayId: number,
  lockedCity: { cityId: string; cityName: string } | null,
): DayRouteContract => {
  const route = getDayRoute(dayId);
  if (dayId >= 24 && dayId <= 31 && lockedCity) {
    return { ...route, cityId: lockedCity.cityId, cityName: lockedCity.cityName };
  }
  return route;
};

export const validateDayRouteCatalog = (): string[] => {
  const ids = DAY_ROUTE_CATALOG.map((route) => route.dayId);
  return Array.from({ length: 32 }, (_, index) => index + 1).filter((dayId) => !ids.includes(dayId)).map((dayId) => `missing day ${dayId}`);
};
