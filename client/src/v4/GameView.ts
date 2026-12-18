/**
 * 游戏主界面展示层纯函数（任务 4）
 *
 * Day/日期、天气、当前任务、地点与人物名称都来自真实状态或确定性函数，
 * 并且明确标注「V4.0 新设计」的来源，不冒充历史恢复数据。
 */

import { NINE_LEADS } from "../v3/codex/NineLeads";
import { CITIES, DAY_COUNT, EARLY_END_DAY, TIMES_OF_DAY } from "../v3/codex/WorldAtlas";
import { venueById } from "../v3/codex/CityDepth";
import { areDayScenesDone, buildDayScenes } from "../v3/systems/DayScene";
import { CHAPTERS } from "../v3/systems/ChapterUnlock";
import type { GameData } from "./SaveSystem";
import { nextStoryDestination } from "./CampaignItinerary";
import { currentLateScene, lateDayDone } from "./StoryFlow";

/** 旅程起始日：V4.0 新设计，Day N 对应起始日 + N-1 天（确定性，不依赖本地时区）。 */
const TRIP_START_UTC = Date.UTC(2026, 3, 1);
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function travelDate(day: number): string {
  const d = new Date(TRIP_START_UTC + (Math.max(1, day) - 1) * 86400000);
  return `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日 · ${WEEKDAYS[d.getUTCDay()]}`;
}

const WEATHER = [
  { label: "晴", detail: "云量低，适合步行探索" },
  { label: "多云", detail: "光线柔和，拍照打卡的好时机" },
  { label: "小雨", detail: "记得安排室内场所" },
  { label: "微风转晴", detail: "傍晚适合快速旅行" },
] as const;

/** 确定性天气：按 Day / 城市 / 时段生成，可复现，不使用随机或占位数字。 */
export function weatherFor(day: number, cityId: string, timeOfDay: string): { label: string; detail: string; source: "new-design" } {
  const timeIndex = Math.max(0, TIMES_OF_DAY.findIndex((t) => t.id === timeOfDay));
  const seed = day * 13 + cityId.length * 7 + cityId.charCodeAt(0) + timeIndex * 3;
  const w = WEATHER[seed % WEATHER.length];
  return { label: w.label, detail: w.detail, source: "new-design" };
}

export function cityLabel(cityId: string): string {
  return CITIES.find((c) => c.id === cityId)?.nameZh ?? cityId;
}

export function venueLabel(free: GameData["free"]): string {
  if (!free.venueId) return "街头 · 未进入场所";
  return venueById(free.venueId)?.name ?? free.venueId;
}

export function timeLabel(timeOfDay: string): string {
  return TIMES_OF_DAY.find((t) => t.id === timeOfDay)?.label ?? timeOfDay;
}

export function leadLabel(id: string | null): string {
  if (!id) return "独行";
  return NINE_LEADS.find((l) => l.id === id)?.localizedName ?? id;
}

export interface Objective { title: string; detail: string; done: boolean }

/** 当前任务由章节解锁引擎与开场流程实时生成，不是写死的假任务。 */
export function currentObjective(data: GameData): Objective {
  const { unlock, free, intro } = data;
  if (!intro.completed) {
    return {
      title: `完成 Day 1 开场（第 ${Math.min(5, intro.step + 1)} / 5 步）`,
      detail: "创建档案 → 抵达纽约 → 认识第一位角色 → 完成互动 → 做出第一项剧情选择并获得护照印章",
      done: false,
    };
  }
  if (data.rel.endingLocked) return { title: "三十二天旅程已完成", detail: "你的最终选择已记录在存档中。", done: true };
  const destination = nextStoryDestination(data);
  if (destination && destination.cityId !== free.cityId) return {
    title: `前往${destination.cityName}`,
    detail: "打开「剧情 · 对话」，选择前往主线地点。", done: false,
  };
  if (unlock.currentDay > EARLY_END_DAY) {
    const scene = currentLateScene(data);
    if (scene && scene.choices.length) return { title: `Day ${unlock.currentDay} · 继续当前剧情`,
      detail: `${scene.location} · 请在「剧情 · 对话」做出选择。`, done: false };
    if (lateDayDone(unlock)) return { title: "推进到下一天", detail: "当日路线剧情已完成。", done: false };
    return { title: "继续旅程", detail: "请检查当前路线剧情。", done: false };
  }
  const scenes = buildDayScenes(unlock.currentDay);
  const unfinished = scenes.filter((s) => !unlock.completedMain.includes(s.id));
  if (unfinished.length > 0) {
    return {
      title: `Day ${unlock.currentDay} 核心事件 · ${unfinished.map((s) => `${s.speaker} ${s.type}`).join(" / ")}`,
      detail: `${CHAPTERS[unlock.currentDay - 1]?.title ?? ""} · 在「旅程」面板做出剧情选择`,
      done: false,
    };
  }
  if (areDayScenesDone(unlock.currentDay, unlock) && unlock.currentDay < DAY_COUNT) {
    return {
      title: "推进到下一天",
      detail: `当日核心事件已完成，Day ${unlock.currentDay + 1} 需满足章节解锁条件`,
      done: false,
    };
  }
  return {
    title: "自由探索",
    detail: `已收集 ${new Set([...free.stamps, ...unlock.stamps]).size} 枚印章 · 精力 ${free.energy} · 资金 ¥${free.funds}`,
    done: false,
  };
}
