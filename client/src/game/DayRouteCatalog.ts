/**
 * 30 日世界旅行的场景生产合同。
 * 这是“先搭底层”而非伪装成已经完成的 29 个关卡：每一天都明确了城市、3D 模板、
 * 可替换场景槽和美术交付项，运行时只开放 Day 1，后续日程仍保持锁定。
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
  day(2, "new_york", "纽约", "new_york_day2", "Studio", "morning", "布鲁克林工作室与河岸街道。"),
  day(3, "vancouver", "温哥华", "vancouver_day3", "Park", "morning", "山海步道与救援小屋入口。"),
  day(4, "vancouver", "温哥华", "vancouver_day4", "Harbor", "golden_hour", "海湾步道、码头灯火与城市远景。"),
  day(5, "rio", "里约热内卢", "rio_day5", "Street", "afternoon", "鼓乐工作室通往山城街区。"),
  day(6, "rio", "里约热内卢", "rio_day6", "Rooftop", "evening", "静谧观景台与海湾夜色。"),
  day(7, "new_york", "纽约", "new_york_day7", "Studio", "night", "纪录片剪辑室与城市夜归路线。"),
  day(8, "tokyo", "东京", "tokyo_day8", "Studio", "afternoon", "能乐后台与安静的排练空间。"),
  day(9, "tokyo", "东京", "tokyo_day9", "Street", "night", "雨夜小街与剧场外的步行路线。"),
  day(10, "seoul", "首尔", "seoul_day10", "Studio", "afternoon", "电竞训练中心与观赛空间。"),
  day(11, "seoul", "首尔", "seoul_day11", "Interior", "night", "复盘室与深夜便利店街角。"),
  day(12, "geneva", "日内瓦", "geneva_day12", "Studio", "morning", "钟表工坊的精密室内场景。"),
  day(13, "geneva", "日内瓦", "geneva_day13", "Street", "golden_hour", "湖畔咖啡巷与傍晚街景。"),
  day(14, "dublin", "都柏林", "dublin_day14", "Interior", "evening", "老酒吧与楼上音乐室。"),
  day(15, "barcelona", "巴塞罗那", "barcelona_day15", "Studio", "afternoon", "排练厅、摄影棚与剧院后场。"),
  day(16, "copenhagen", "哥本哈根", "copenhagen_day16", "Street", "afternoon", "施工现场、运河与极简居所之间。"),
  day(17, "copenhagen", "哥本哈根", "copenhagen_day17", "Harbor", "evening", "港口浴场与海面反光。"),
  day(18, "singapore", "新加坡", "singapore_day18", "Market", "morning", "热带城市的首个汇合场景。"),
  day(19, "singapore", "新加坡", "singapore_day19", "Transit", "night", "航站楼与跨城转场。"),
  day(20, "singapore", "新加坡", "singapore_day20", "Park", "golden_hour", "滨海花园与夜间步道。"),
  day(21, "singapore", "新加坡", "singapore_day21", "Transit", "evening", "汇合门站与路线选择空间。"),
  day(22, "singapore", "新加坡", "singapore_day22", "Market", "night", "小印度夜市与城市边界。"),
  day(23, "singapore", "新加坡", "singapore_day23", "Airport", "night", "候机厅、行李与下一段出发。"),
  day(24, "singapore", "新加坡", "singapore_day24", "Studio", "afternoon", "真相回看用的剪辑与记录空间。"),
  day(25, "singapore", "新加坡", "singapore_day25", "Rooftop", "evening", "酒店屋顶、城市水面与共同计划。"),
  day(26, "singapore", "新加坡", "singapore_day26", "Studio", "evening", "训练馆远程会议与现实生活圈。"),
  day(27, "singapore", "新加坡", "singapore_day27", "Harbor", "golden_hour", "滨海湾的开放式终章步道。"),
  day(28, "singapore", "新加坡", "singapore_day28", "Hotel", "night", "无镜头的私密公寓与可退出边界。"),
  day(29, "singapore", "新加坡", "singapore_day29", "Interior", "afternoon", "门站医疗室与最终确认。"),
  day(30, "singapore", "新加坡", "singapore_day30", "Transit", "night", "最终门站与返程出口。"),
] as const;

export const getDayRoute = (dayId: number): DayRouteContract => {
  const route = DAY_ROUTE_CATALOG.find((item) => item.dayId === dayId);
  if (!route) throw new Error(`Missing Day ${dayId} route contract.`);
  return route;
};

export const validateDayRouteCatalog = (): string[] => {
  const ids = DAY_ROUTE_CATALOG.map((route) => route.dayId);
  return Array.from({ length: 30 }, (_, index) => index + 1).filter((dayId) => !ids.includes(dayId)).map((dayId) => `missing day ${dayId}`);
};
