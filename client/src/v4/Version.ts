/**
 * 《世界心动护照》V4.0 入口优先 · 版本与更新信息
 *
 * 对应「入口优先开发任务清单」任务 7（版本升级机制）与任务 8（开发者更新面板）。
 * 此处是真实运行数据：启动页、主菜单、存档系统与开发者面板都从这里读取，
 * 不是单独的文档副本。
 */

/** 游戏版本号：每次可运行版本升级时递增。 */
export const GAME_VERSION = "0.15.0-models";

/** 存档数据版本号：结构变化时才递增；迁移逻辑见 SaveSystem.ts。 */
export const SAVE_SCHEMA_VERSION = 3;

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
export const RELEASE_NOTES: readonly string[] = [
  "九位男主候选 GLB 模型接入（Codex leads_models 包）：每人 52 骨、Idle/Walk/Dialogue 动画，meshopt+WebP 压缩后每人 0.33–0.51MB 按城市懒加载，加载成功替换程序化代理、失败保留代理，走近切 Dialogue 动画；状态仍为 CANDIDATE 未冒充正式验收。玩家保留捏脸程序化人物；三个 Day1 场景 GLB 因低多边形/招牌镜像/布局不对齐未接入，保留候选。立绘换 Codex 高清包：54 张 512×576 透明原图转 WebP 约 1.4MB，卢卡已补高清、藤原凑克制笑容版。剧情/数值/存档未改",
  "九位男主立绘表情接入：每人六表情（平静/微笑/脸红/认真/疲惫/惊讶）切格去白底透明、宽 384px WebP 共 54 张约 1.0MB；对白框/约会框/剧情面板旁显示当前说话男主，表情按选择质量+好感+惊讶语气标记映射（positive 好感≥45 脸红、distant 认真、告别疲惫），人物图鉴用平静立绘（未相遇不露脸）；卢卡原图低清先行接入、待补高清。剧情/数值/存档未改",
  "审核修复（Codex PR #9 审核）：不可读存档槽（未来版本/损坏）不再被自动覆盖，原文保留可导出/隔离/明确重置；存储被禁时进入可读启动失败界面不白屏；关系数据损坏拒绝迁移不静默清零；结局/天数不一致的中途档拒绝读入；隐藏恋爱支线与正式约会共用路线守卫；约会副本好感计入关系、汇合地点合法 ID、非法下标扣费前拒绝；社交回精力改为每日一次；印章按集合计数；打包脚本自建输出目录。剧情/数值/判定规则未改，旧存档兼容",
  "细节优化第一批：旅行者创建对齐原版 TravelerStudio（性别/脸型/肤色/发型/发色/服装/鞋色实时预览并写入存档、3D 玩家形象同步，旧档兼容）；九位男主开发代理加五官/服装/配件细节与更自然走路待机；十城地标剪影+渐变天空+街面细节，纽约新增可进入的 Day2 纪录片工作室与 Day3 试映室（程序化室内，非正式 GLB）；修复标题页手机横向溢出与沙箱内 window.confirm 被拦截（换游戏内确认框）",
  "CG 重制：原版两段 CG 与开场图本体经核实不存在，Muse 按 Day One 视觉重做管家交护照、纽约抵达两段真视频 CG（可跳过、字幕叠加、失败兜底分镜）及管家图标、纽约港全景、出发封面，标注为重制版不冒充原件",
  "大框架返工：按最初纽约 Day One 原版统一全世界——护照标题页→出发页→管家 CG→创建旅行者→纽约抵达 CG→3D 世界，UI 全局换成 Day One 视觉语言（深海军蓝/护照金/酒红、衬线标题）；CG 媒体本体本机缺失，现为同语言分镜序列占位",
  "新增正式启动页：真实分阶段加载进度、失败重试、移动端适配与原 3D Day 1 基线安全回退",
  "新增主菜单：新旅程 / 继续游戏 / 选择存档 / 我的护照 / 设置 / 游戏说明 / 版本与更新记录，全部为真实功能",
  "新增新游戏流程：创建玩家档案 → 纽约 Day 1 开场 → 认识 Davis → 真实互动 → 第一项剧情选择 → 第一枚护照印章",
  "3D 世界成为主界面：创建/继续直接进入当前城市街头，第三人称摇杆走动、走近人物与地点互动，剧情/探索/约会/节日都在世界里触发，对白与菜单为覆盖层",
  "新增多存档槽系统：3 个手动槽 + 自动存档槽，显示存档时间 / Day / 城市 / 路线，支持关闭页面后继续",
  "新增存档版本迁移：v1（旧 V3 试玩台）→ v2 → v3（32 天排期整合，旧存档事件 id 自动映射），升级前自动备份，可回退，且不覆盖已有剧情选择、角色数据与护照",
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
  { id: "hud", title: "3D 世界主界面 + HUD/菜单覆盖层", status: "done", note: "3D化返工：进游戏即3D街头，光柱指引主线，走近互动出对白" },
  { id: "saves", title: "多存档槽 / 自动存档 / 继续游戏", status: "done", note: "任务 5" },
  { id: "loop", title: "试玩闭环", status: "done", note: "任务 6" },
  { id: "migration", title: "版本与存档迁移 / 备份 / 回退", status: "done", note: "任务 7" },
  { id: "devpanel", title: "开发者更新面板", status: "done", note: "任务 8" },
  { id: "codex", title: "九位男主 / 十座城市 / Day1–32 章节引擎", status: "done", note: "V3.0 已交付，本次复用未重做" },
  { id: "free-roam", title: "纽约半开放世界（场所 / NPC / 日夜 / 快速旅行 / 事件）", status: "done", note: "V3.0 已交付，本次复用未重做" },
  { id: "relationship", title: "好感度 / 信任 / 阶段 / 四类结局", status: "done", note: "V4 P0 已交付，本次复用未重做" },
  { id: "day-scenes", title: "Day1–22 剧情选项与 Day23–32 路线场景", status: "done", note: "V3/V4 已交付，本次复用未重做" },
  { id: "cities", title: "其余九座城市可进入场所", status: "pending", note: "P1-1；WorldAtlas 已有历史数据，尚未展开为场所" },
  { id: "dates", title: "九位男主完整互动与约会", status: "partial", note: "P1-2；关系引擎与专属约会地点数据已具备，约会流程待开发" },
  { id: "shop", title: "商店 / 购物 / 服装", status: "pending", note: "P1-3" },
  { id: "gifts", title: "礼物与好感度联动", status: "pending", note: "P1-4" },
  { id: "phone-chat", title: "手机聊天与联系方式", status: "partial", note: "P1-5；当前手机为真实关系数据面板，聊天功能待开发" },
  { id: "quests", title: "任务系统", status: "partial", note: "P1-6；当前任务由章节解锁引擎实时生成" },
  { id: "passport", title: "护照收藏 / 旅行纪念", status: "done", note: "P1-7；印章、纪念品、照片、成就均为引擎真实记录" },
  { id: "hidden", title: "隐藏事件与特殊副本", status: "partial", note: "P1-8；纽约隐藏地点与随机事件已可运行" },
  { id: "all-routes", title: "Day1–32 全路线回归", status: "partial", note: "P1-9；引擎覆盖 32 天，逐路线人工试玩未完成" },
  { id: "ending-review", title: "结局收集（跨存档）", status: "done", note: "第 5 批：四类结局收集 + 图鉴/回忆相册/护照印章页" },
  { id: "sound", title: "声音分轨（十城环境音/音乐/音效）", status: "done", note: "第 5 批：程序合成并标注来源，默认低音量，对话压低；正式授权音频仍缺" },
  { id: "mobile-landscape", title: "手机横屏 UI / 安全区 / 竖屏提示", status: "done", note: "第 5 批；真机实测留收尾批" },
  { id: "save-bundle", title: "存档导出 / 导入", status: "done", note: "第 5 批：整包校验、导入前自动备份" },
  { id: "formal-art", title: "正式人物模型 / 骨骼动画 / 城市环境 / BGM / 过场", status: "partial", note: "0.15.0 九位男主候选 GLB 已接入（CANDIDATE）；正式验收、场景、BGM 仍缺" },
];

export const KNOWN_ISSUES: readonly string[] = [
  "九位男主为候选 GLB 模型（CANDIDATE，未过正式美术验收；藤原凑模型为西装而非立绘和服、阿隆索为红条纹衬衫，与立绘服装不完全一致）；玩家与 NPC 仍程序化人物，城市仍开发街区",
  "三个 Day1 场景候选 GLB 未接入：低多边形、招牌文字镜像、尺度碰撞与现行街区互动布局不对齐，待按现行坐标重做",
  "7 张发布站参考 PNG 在本机与线上均返回 404，build:review 因此不可用；构建使用 build:ci-source 口径",
  "3 个 *.local-assets.test.ts 需要正式 GLB/Blend 资产，CI 测试口径排除它们",
  "十城 3D 街区配色/地标各异但仍为程序化开发场景，无正式贴图/室内 venue_2/3，人物为开发代理",
  "声音为程序合成（第 5 批），正式授权环境音/音乐/真人配音仍缺失，已在设置中标注来源",
  "逐路线人工试玩与移动端真机帧率实测尚未完成，当前仅通过无头浏览器 DOM 验证布局",
  "构建注入的 manus-runtime 内联脚本使用 window.addEventListener(\"unload\")，Chrome 报 2 条 Permissions policy violation（source=violation）；非游戏代码错误、无 JS 异常，不影响功能",
];

/** 版本记录（最早在上，最新在下）。 */
export const CHANGELOG: readonly { version: string; date: string; lines: readonly string[] }[] = [
  { version: "0.8.0-v4p1", date: "2026-12-16", lines: ["V4.0 P1：最后 3 项支线改为真实可运行逻辑", "12 类支线全部具备真实状态变化"] },
  { version: "0.9.0-entry", date: "2026-12-16", lines: ["入口优先：启动页/主菜单/开场/存档/迁移"] },
  { version: "0.10.0-3d-world", date: "2026-12-19", lines: ["3D 世界成为主界面，剧情在世界里推进"] },
  { version: "0.11.0-dayone-framework", date: "2026-12-19", lines: ["Day One 大框架：护照标题→出发页→管家 CG→创建旅行者→抵达 CG→3D 世界，UI 统一 Day One 语言"] },
  { version: "0.12.0-cg-remake", date: "2026-12-19", lines: ["CG 重制：两段真视频 CG 与开场图替换分镜占位"] },
  { version: "0.13.0-detail-1", date: "2026-12-19", lines: ["细节优化第一批：捏脸、人物五官动作、十城地标、纽约室内"] },
  { version: "0.13.1-audit-fixes", date: "2026-12-20", lines: ["审核修复（Codex PR #9 审核）：存档槽保护、存储被禁不白屏、关系/中途档校验、支线路线守卫、约会副本口径、社交日标记、印章集合计数、打包自建目录；剧情/数值未改，旧存档兼容"] },
  { version: "0.14.0-portraits", date: "2026-12-21", lines: ["九位男主立绘表情接入"] },
  { version: "0.15.0-models", date: "2026-12-21", lines: RELEASE_NOTES },
];

export function completedModules(): readonly ModuleStatus[] {
  return MODULES.filter((m) => m.status === "done");
}
export function pendingModules(): readonly ModuleStatus[] {
  return MODULES.filter((m) => m.status !== "done");
}
