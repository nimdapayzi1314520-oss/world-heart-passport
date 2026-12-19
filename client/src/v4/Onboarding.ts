import { recordEarlyRelationship } from "./StoryFlow";
/**
 * 新游戏流程 / Day 1 开场（任务 3）
 *
 * 五步流程全部落在真实引擎上：
 * 抵达纽约安顿 → 时代广场初遇 Davis（唯一初遇线）→ 做出第一项剧情选择
 * （历史选项与数值）→ 获得第一枚护照印章。DUMBO 书店是探索/约会地点，不再承担初遇。
 * 开场叙述文本明确标注为 V4.0 新设计，剧情选项与角色数据标注为历史恢复。
 */

import { getLore } from "../v3/codex/CharacterLore";
import { renderScriptLines } from "../v3/codex/scripts/index";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import { applyDayChoice, buildDayScenes, type DayScene } from "../v3/systems/DayScene";
import {
  advanceTime, enterVenue, explorePlace, syncUnlock, talkToNpc,
} from "../v3/systems/FreeRoam";
import type { GameData } from "./SaveSystem";
import { leadLabel } from "./GameView";

export const INTRO_STEP_TITLES = [
  "抵达纽约",
  "安顿下来",
  "第一段互动",
  "第一项剧情选择",
  "第一枚护照印章",
] as const;

export const INTRO_STEP_COUNT = INTRO_STEP_TITLES.length;

export const FIRST_LEAD = NINE_LEADS.find((l) => l.id === "davis")!;

export function firstDayScene(): DayScene {
  const scene = buildDayScenes(1)[0];
  if (!scene) throw new Error("Day 1 剧情场景缺失");
  return scene;
}

export interface IntroContent {
  title: string;
  paragraphs: readonly string[];
  source: "new-design" | "restored";
  note: string;
}

export function introStepContent(step: number, data: GameData): IntroContent {
  const name = data.playerName;
  switch (step) {
    case 0:
      return {
        title: "Day 1 · 抵达纽约",
        paragraphs: [
          `${name}，你的护照在第一页还是空的。航班落地时天刚亮，Heartline 酒店大堂的灯仍亮着，城市把第一段时间留给了你。`,
          "这是一段三十二天的旅程：十座城市、九位会在不同时间走进故事的人，以及一本只记录你真实去过的护照。",
        ],
        source: "new-design",
        note: "开场叙述为 V4.0 新设计；Day 1 时间线、城市与角色资料为历史恢复。",
      };
    case 1:
      return {
        title: "安顿下来 · Heartline 酒店",
        paragraphs: [
          "你在 Heartline 酒店办好入住，把行李放进房间。护照的第一页还空着，手机里只有旅程的汇合站提示。",
          "傍晚的时代广场有拍摄现场的灯光。你决定先去街上走走——这座城市的第一句话，要当面听。",
        ],
        source: "new-design",
        note: "安顿叙述为新设计；初遇地点与历史档案 firstMeeting 一致（时代广场拍摄现场）。",
      };
    case 2:
      return {
        title: "第一段互动 · 时代广场初遇",
        paragraphs: [
          "傍晚你走到时代广场，拍摄现场的灯还亮着，人流在广告屏下缓慢移动。",
          "一位纪录片导演把镜头先转向自己，问你是否愿意被记录。这是你在这段旅程里的第一次对话，也会真实写入好感度与探索记录。",
        ],
        source: "restored",
        note: "初遇地点来自历史档案 firstMeeting；互动由自由探索引擎实际执行。DUMBO 书店留作之后的探索/约会地点。",
      };
    case 3:
      return {
        title: "第一项剧情选择 · Day 1 M 事件",
        paragraphs: [
          firstDayScene().text,
          ...renderScriptLines(firstDayScene().lines ?? []),
          `${firstDayScene().speaker} · ${firstDayScene().location} · ${firstDayScene().period}。三个选项会真实改变好感度、旗标、护照印章与主线完成状态。`,
        ],
        source: "restored",
        note: "主题句与数值效果恢复自历史 30 天可玩版；对白展开为剧情补写（new-design）。",
      };
    default:
      return {
        title: "第一枚护照印章",
        paragraphs: data.intro.firstStamp
          ? [`护照第一页盖下了「${data.intro.firstStamp}」。这是由 Day 1 剧情选择真实产生的记录，不是展示用的假印章。`,
              `当前同行：${leadLabel(data.free.activeLeadId)}；${data.free.stamps.length} 枚印章已写入存档。`]
          : ["刚才的选择是「保持距离」，按历史规则 M 事件不会发放印章。你可以继续进入游戏，也可以在纽约自由探索中盖下第一枚真实印章。"],
        source: data.intro.firstStamp ? "restored" : "new-design",
        note: "印章来源为剧情引擎或探索引擎的真实状态变化。",
      };
  }
}

export interface IntroResult {
  ok: boolean;
  data: GameData;
  lines: readonly string[];
  message: string;
  stamp?: string | null;
}

function unchanged(data: GameData, message: string): IntroResult {
  return { ok: false, data, lines: [], message };
}

/** 步骤 2：真实进入场所并与 Davis 对话（好感度 +2、发现隐藏地点）。 */
export function applyIntroInteraction(data: GameData): IntroResult {
  if (data.intro.step !== 2) return unchanged(data, "当前不在第一段互动步骤");
  const lines: string[] = [];
  let free = data.free;
  let unlock = data.unlock;
  const t = advanceTime(free);
  free = t.state; lines.push(t.message);
  while (free.timeOfDay !== "evening") {
    const t2 = advanceTime(free); free = t2.state; lines.push(t2.message);
    if (free.timeOfDay === "morning") break;
  }
  const v = enterVenue(free, "times_square");
  free = v.state; if (v.unlockDelta) unlock = syncUnlock(unlock, v.unlockDelta);
  lines.push(v.message);
  if (!v.ok) return { ok: false, data: { ...data, free, unlock }, lines, message: v.message };
  const n = talkToNpc(free, "davis_times_square");
  free = n.state; if (n.unlockDelta) unlock = syncUnlock(unlock, n.unlockDelta);
  lines.push(n.message);
  const intro = { ...data.intro, step: 3, metLeadId: "davis" };
  return { ok: n.ok, data: { ...data, free, unlock, intro }, lines, message: n.message };
}

/** 步骤 3：做出第一项剧情选择，印章与好感度真实写入状态。 */
export function applyIntroChoice(data: GameData, choiceIndex: number): IntroResult {
  if (data.intro.step !== 3) return unchanged(data, "当前不在剧情选择步骤");
  const scene = firstDayScene();
  const r = applyDayChoice(scene, choiceIndex, data.unlock, data.free);
  if (!r.ok) return unchanged(data, r.message);
  const unlock = syncUnlock(r.unlock, {
    stamps: [...r.freeRoam.stamps],
    affinity: { ...r.freeRoam.affinity },
  });
  const stamp = r.freeRoam.stamps[0] ?? null;
  const intro = { ...data.intro, step: 4, firstChoice: r.message, firstStamp: stamp };
  return {
    ok: true,
    data: { ...data, free: r.freeRoam, unlock, rel: recordEarlyRelationship(data.rel, scene, choiceIndex), intro },
    lines: r.effectLines,
    message: r.message,
    stamp,
  };
}

/** 步骤 4 备选路径：在纽约真实探索并盖下第一枚印章。 */
export function grantFirstStampByExploring(data: GameData): IntroResult {
  if (data.intro.step !== 4) return unchanged(data, "当前不在印章步骤");
  const r = explorePlace(data.free, 0, "observe", data.unlock);
  if (!r.ok) return { ok: false, data: { ...data, free: r.state }, lines: [], message: r.message };
  const unlock = syncUnlock(data.unlock, r.unlockDelta);
  const stamp = r.state.stamps[0] ?? null;
  const intro = { ...data.intro, firstStamp: stamp };
  return {
    ok: true, data: { ...data, free: r.state, unlock, intro },
    lines: [r.message, r.choice ? r.choice.outcome : ""].filter(Boolean),
    message: r.message, stamp,
  };
}

/** 结束开场进入主界面；补发与其它九城一致的「纽约 · 到访」章（真实抵达记录）。 */
export function finishIntro(data: GameData): GameData {
  const stamp = "纽约 · 到访";
  const free = data.free.stamps.includes(stamp) ? data.free : { ...data.free, stamps: [...data.free.stamps, stamp] };
  const unlock = data.unlock.stamps.includes(stamp) ? data.unlock : { ...data.unlock, stamps: [...data.unlock.stamps, stamp] };
  return { ...data, free, unlock, intro: { ...data.intro, step: INTRO_STEP_COUNT, completed: true } };
}
