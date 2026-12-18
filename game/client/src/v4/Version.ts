/**
 * 《世界心动护照》V4.0 入口优先 · 版本与更新信息
 *
 * 对应「入口优先开发任务清单」任务 7（版本升级机制）与任务 8（开发者更新面板）。
 * 此处是真实运行数据：启动页、主菜单、存档系统与开发者面板都从这里读取，
 * 不是单独的文档副本。
 */

/** 游戏版本号：每次可运行版本升级时递增。 */
export const GAME_VERSION = "0.9.2-nine-3d";

/** 存档数据版本号：结构变化时才递增；迁移逻辑见 SaveSystem.ts。 */
export const SAVE_SCHEMA_VERSION = 2;

/** 构建频道：development 与 release 明确区分，不把开发版本冒充正式版。 */
export type BuildChannel = "development" | "release";

function readChannel(): BuildChannel {
  try {
    const raw = (import.meta.env.VITE_WHP_CHANNEL as string | undefined) ?? "";
    return raw.trim().toLowerCase() === "release" ? "release" : "development";
  } catch {
    return "development";
  }
}

export const BUILD_CHANNEL: BuildChannel = readChannel();

export const CHANNEL_LABEL: Record<BuildChannel, string> = {
  development: "开发版本 · Development Build",
  release: "正式版本 · Release Build",
};

/** 本次更新内容（真实代码变更，逐条对应已实现模块）。 */
const ENTRY_NOTES: readonly string[] = [
  "新增正式启动页：真实分阶段加载进度、失败重试、移动端适配与原 3D Day 1 基线安全回退",
  "新增主菜单：新旅程 / 继续游戏 / 选择存档 / 我的护照 / 设置 / 游戏说明 / 版本与更新记录，全部为真实功能",
  "新增新游戏流程：创建玩家档案 → 纽约 Day 1 开场 → 认识 Davis → 真实互动 → 第一项剧情选择 → 第一枚护照印章",
  "新增游戏主界面：Day 与日期、城市与地点、时间与天气、剧情对话、人物互动、好感度、护照印章、当前任务、地图、手机、游戏菜单",
  "新增多存档槽系统：3 个手动槽 + 自动存档槽，显示存档时间 / Day / 城市 / 路线，支持关闭页面后继续",
  "新增存档版本迁移：v1（旧 V3 试玩台）→ v2，升级前自动备份，可回退，且不覆盖已有剧情选择、角色数据与护照",
];

export const RELEASE_NOTES: readonly string[] = [
  "3D 工作室可查看九个不同的角色样模与城市缩景，共 27 个调查点。仅记录导览，不改变主线存档。",
  "本轮未调整路线或结局；角色和场景仍是开发样模，待正式资产接入。",
  "修复继续游戏选中旧档、旧档重复导入、回退前未保护现有存档的问题。",
  "默认入口接入锁线、独行、路线场景和最终结局，保存当前进度后可继续。",
  "另外九城开放 27 个可进入的文字场所，实际所在地决定场所和对话。",
  "接入九位角色的两步约会邀请和对话、拒绝反馈、关系与纪念品记录。",
  "九位角色分别提供初遇后可回复的手机对话，随存档保留。",
  "旅行商店可用游戏资金购买服装和礼物，装备记录、赠礼与好感随存档保留。",
  "本版本为开发试玩，不包含缺失的正式 3D 资产。",
];

export interface ModuleStatus {
  id: string;
  title: string;
  status: "done" | "partial" | "pending";
  note: string;
}

/** 已完成模块（真实可运行）；部分完成与待开发如实标注。 */
export const MODULES: readonly ModuleStatus[] = [
  { id: "boot", title: "启动页 / 加载 / 重试 / 3D 回退", status: "done", note: "任务 1" },
  { id: "menu", title: "主菜单七项真实功能", status: "done", note: "任务 2" },
  { id: "onboarding", title: "新游戏流程与 Day 1 开场", status: "done", note: "任务 3；开场文本为 V4 新设计，剧情选项为历史恢复" },
  { id: "hud", title: "游戏主界面 HUD 与面板", status: "done", note: "任务 4" },
  { id: "saves", title: "多存档槽 / 自动存档 / 继续游戏", status: "done", note: "任务 5" },
  { id: "loop", title: "试玩闭环", status: "done", note: "任务 6" },
  { id: "migration", title: "版本与存档迁移 / 备份 / 回退", status: "done", note: "任务 7" },
  { id: "devpanel", title: "开发者更新面板", status: "done", note: "任务 8" },
  { id: "codex", title: "九位男主 / 十座城市 / Day1–30 章节引擎", status: "done", note: "V3.0 已交付，本次复用未重做" },
  { id: "free-roam", title: "纽约半开放世界（场所 / NPC / 日夜 / 快速旅行 / 事件）", status: "done", note: "V3.0 已交付，本次复用未重做" },
  { id: "relationship", title: "好感度 / 信任 / 阶段 / 五类结局", status: "done", note: "V4 P0 已交付，本次复用未重做" },
  { id: "day-scenes", title: "Day1–20 剧情选项与 Day21–30 路线场景", status: "done", note: "V3/V4 已交付，本次复用未重做" },
  { id: "cities", title: "其余九座城市可进入场所", status: "done", note: "P1-1；27 个文字场所和对话，正式 3D 环境另行制作" },
  { id: "dates", title: "九位男主完整互动与约会", status: "partial", note: "P1-2；已有邀请、婉拒与两步约会，后续扩展专属分支" },
  { id: "shop", title: "商店 / 购物 / 服装", status: "partial", note: "P1-3；已能购买并在档案中切换服装，3D 换装未接入" },
  { id: "gifts", title: "礼物与好感度联动", status: "partial", note: "P1-4；两款一次性赠礼已接入，专属礼物和差异反馈待扩展" },
  { id: "phone-chat", title: "手机聊天与联系方式", status: "partial", note: "P1-5；每人第一段可互动且可续看的对话已接入，后续扩展消息事件" },
  { id: "quests", title: "任务系统", status: "partial", note: "P1-6；当前任务由章节解锁引擎实时生成" },
  { id: "passport", title: "护照收藏 / 旅行纪念", status: "done", note: "P1-7；印章、纪念品、照片、成就均为引擎真实记录" },
  { id: "hidden", title: "隐藏事件与特殊副本", status: "partial", note: "P1-8；纽约隐藏地点与随机事件已可运行" },
  { id: "all-routes", title: "Day1–30 全路线回归", status: "partial", note: "P1-9；引擎覆盖 30 天，逐路线人工试玩未完成" },
  { id: "ending-review", title: "结局回顾系统", status: "pending", note: "P1-10" },
  { id: "formal-art", title: "正式人物模型 / 骨骼动画 / 城市环境 / BGM / 过场", status: "pending", note: "P2；依赖正式美术资产" },
];

export const KNOWN_ISSUES: readonly string[] = [
  "正式 3D 人物模型、表情与骨骼动画缺失，当前入口使用数据层与文本呈现，不使用占位美术冒充正式资产",
  "7 张发布站参考 PNG 在本机与线上均返回 404，build:review 因此不可用；构建使用 build:ci-source 口径",
  "3 个 *.local-assets.test.ts 需要正式 GLB/Blend 资产，CI 测试口径排除它们",
  "其余九座城市现提供文字探索，未交付正式 3D 场所。",
  "逐路线人工试玩与移动端真机帧率实测尚未完成，当前仅通过无头浏览器 DOM 验证布局",
];

/** 版本记录（最早在上，最新在下）。 */
export const CHANGELOG: readonly { version: string; date: string; lines: readonly string[] }[] = [
  { version: "0.8.0-v4p1", date: "2026-12-16", lines: ["V4.0 P1：最后 3 项支线改为真实可运行逻辑", "12 类支线全部具备真实状态变化"] },
  { version: "0.9.0-entry", date: "2026-12-16", lines: ENTRY_NOTES },
  { version: GAME_VERSION, date: "2026-12-16", lines: RELEASE_NOTES },
];

export function completedModules(): readonly ModuleStatus[] {
  return MODULES.filter((m) => m.status === "done");
}
export function pendingModules(): readonly ModuleStatus[] {
  return MODULES.filter((m) => m.status !== "done");
}
