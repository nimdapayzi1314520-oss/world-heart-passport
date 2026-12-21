/**
 * 历史归档：纽约 30 天单人线大纲合同，已被 32 天统一路线取代
 * （纽约 Day1–3 → 十城 → 新加坡汇合 → 锁线/独行 → 结局）。
 * 仅供旧存档归档解释与开发试玩台核对，不得作为统一运行时口径引用；
 * 统一口径见 WorldAtlas TIMELINE_PAIRS 与 CampaignItinerary。
 */
/**
 * 30 天剧情脚本合同 —— 数据来源于项目自带的 docs/NYC_30_DAY_GAME_OUTLINE.md。
 *
 * 这是"系统连接层"：把大纲里已经写定的地点、主题、关键选择与结局标识变成
 * 可被运行时读取的类型化数据，不新增、不改写剧情事实。
 *
 * 重要边界（大纲原文）：「表中日期不表示对应 3D 关卡已经交付」。
 * 因此本文件只定义剧情推进合同，不宣称 Day 2–30 的 3D 场景、CG 或配音已存在。
 */
import { DAY_ROUTE_CATALOG } from "./DayRouteCatalog";

export type EndingId = "final_commit" | "final_part" | "final_self";

/** 大纲「关键选择与存档验收」中明确出现的记录项。 */
export type CampaignFlagId =
  | "consent_conflict_day3"
  | "honest_expression_day7"
  | "private_image_boundary_day19"
  | "choose_davis_day21"
  | "choose_solo_day21"
  | "joint_plan_day25"
  | "exclusivity_proposed_day27"
  | "exclusivity_confirmed_day27"
  | "exclusivity_declined_day27"
  | "repair_day28"
  | "avoid_day28";

export type ChoiceEffect = {
  /** 该选项写入的记录项；大纲规定「不补发错过的正向记录」，故只允许正向写入。 */
  grants: readonly CampaignFlagId[];
  /** 关系倾向变化，用于好感度/信任度的可测试数值层；数值为系统连接层参数，可由产品调整。 */
  affinityDelta: number;
};

export type ChoiceOption = { id: string; label: string; effect: ChoiceEffect };
export type CampaignChoice = {
  id: string;
  dayId: number;
  prompt: string;
  options: readonly ChoiceOption[];
  /** 大纲注明的验收来源，便于审计追溯。 */
  spec: string;
};

export type CampaignDay = {
  dayId: number;
  /** 大纲「每日场景与主题」的地点。 */
  location: string;
  /** 大纲「每日场景与主题」的主题。 */
  theme: string;
  /** DayRouteCatalog 的 3D 场景槽与发布状态，用于区分"剧情已定义"与"关卡已交付"。 */
  sceneSlotId: string;
  releaseState: "playable" | "planned";
  choiceIds: readonly string[];
  passportStampId: string;
};

const LOCATIONS: readonly string[] = [
  "时代广场 · 百老汇侧街", "布鲁克林 · 独立纪录片工作室", "曼哈顿 · 独立影院试映室",
  "哈德逊河岸 · 旧码头", "中央公园 · 湖边步道", "切尔西 · 24小时餐馆",
  "中城酒店 · 房间", "高线公园 · 西侧步道", "康尼岛 · 游乐园",
  "时代广场 · 雨夜", "布鲁克林 · 自助洗衣房", "独立影院 · 授权复审室",
  "曼哈顿 · 地铁站外", "中央公园 · 草坪边", "布鲁克林 · 工作室屋顶",
  "布鲁克林 · 剪辑室", "时代广场 · 拍摄外围", "中城酒店 · 房间",
  "布鲁克林 · 剪辑室", "纽约港 · 黄昏步道", "中城酒店 · 临时剪辑室",
  "哈德逊河畔 · 早餐店", "布鲁克林 · 自助洗衣房", "纽约纪录片节 · 临时剪辑室",
  "哈德逊河 · 滨水步道", "纽约纪录片节 · 后台", "中城酒店 · 走廊尽头",
  "布鲁克林 · 临时剪辑室", "纽约港 · 返程码头外", "纽约港 · 清晨返程区",
];

const THEMES: readonly string[] = [
  "第一次认出彼此", "误认与工作节奏", "真相不是免责条款", "冲突后的余波",
  "没有镜头的一小时", "截止日期和坏脾气", "他承认自己并不好", "高线公园的空白",
  "康尼岛：玩乐不是素材", "别人怎么看你们", "洗衣房的日常", "受访者回来",
  "地铁停运", "不完整的休息日", "工作吞掉晚餐", "前任留下的素材",
  "镜头扫到你之前", "照顾不是接管", "第一次真正伤到你", "把规则写成共同协议",
  "不用镜头完成承诺", "早餐不需要成为素材", "长期感藏在小事里",
  "作品价值不能买断同意", "共同计划不是冻结自由", "公开关系，私人故事仍属于你",
  "排他不是占有", "旧习惯再次回来", "未来不是 FINAL_FINAL", "把下一段留给生活本身",
];

export const CAMPAIGN_CHOICES: readonly CampaignChoice[] = [
  {
    id: "day3_consent", dayId: 3, prompt: "授权冲突：受访者的同意是否可以被作品价值覆盖？",
    spec: "第 3 天记录授权冲突；后续剧情读取真实选择，不补发错过的正向记录。",
    options: [
      { id: "day3_uphold_consent", label: "坚持同意不可被买断", effect: { grants: ["consent_conflict_day3"], affinityDelta: 8 } },
      { id: "day3_defer", label: "暂不表态", effect: { grants: [], affinityDelta: 0 } },
    ],
  },
  {
    id: "day7_honesty", dayId: 7, prompt: "他承认自己并不好时，是否诚实表达？",
    spec: "第 7 天记录诚实表达。",
    options: [
      { id: "day7_speak", label: "诚实说出自己的感受", effect: { grants: ["honest_expression_day7"], affinityDelta: 8 } },
      { id: "day7_withhold", label: "保持沉默", effect: { grants: [], affinityDelta: 0 } },
    ],
  },
  {
    id: "day19_boundary", dayId: 19, prompt: "私人影像越界后如何回应？",
    spec: "第 19 天记录私人影像越界。",
    options: [
      { id: "day19_name_boundary", label: "明确指出边界", effect: { grants: ["private_image_boundary_day19"], affinityDelta: 6 } },
      { id: "day19_let_pass", label: "不再提起", effect: { grants: [], affinityDelta: -4 } },
    ],
  },
  {
    id: "day21_lock", dayId: 21, prompt: "是否锁定 Davis 路线？",
    spec: "第 21 天可选择 Davis 或不锁定任何人；选择后续不能换人，此时尚未确认排他。",
    options: [
      { id: "day21_davis", label: "选择 Davis", effect: { grants: ["choose_davis_day21"], affinityDelta: 10 } },
      { id: "day21_solo", label: "不锁定任何人，继续独行", effect: { grants: ["choose_solo_day21"], affinityDelta: 0 } },
    ],
  },
  {
    id: "day25_plan", dayId: 25, prompt: "是否共同制定成熟计划？",
    spec: "第 25 天只有双方共同制定成熟计划才记录 joint_plan，独行路线禁止写入。",
    options: [
      { id: "day25_joint", label: "共同制定计划", effect: { grants: ["joint_plan_day25"], affinityDelta: 8 } },
      { id: "day25_independent", label: "各自保留计划", effect: { grants: [], affinityDelta: 0 } },
    ],
  },
  {
    id: "day27_exclusivity", dayId: 27, prompt: "关于排他：提出、确认还是暂缓？",
    spec: "第 27 天仅明确同意才依次记录提出、确认、写入；暂缓或拒绝不得算作同意。",
    options: [
      { id: "day27_confirm", label: "提出并明确确认", effect: { grants: ["exclusivity_proposed_day27", "exclusivity_confirmed_day27"], affinityDelta: 10 } },
      { id: "day27_defer", label: "暂缓", effect: { grants: ["exclusivity_declined_day27"], affinityDelta: 0 } },
      { id: "day27_decline", label: "明确拒绝", effect: { grants: ["exclusivity_declined_day27"], affinityDelta: -6 } },
    ],
  },
  {
    id: "day28_repeat", dayId: 28, prompt: "旧习惯再次回来时，如何回应？",
    spec: "第 28 天保留再次越界后修复或逃避的差异。",
    options: [
      { id: "day28_repair", label: "修复", effect: { grants: ["repair_day28"], affinityDelta: 8 } },
      { id: "day28_avoid", label: "逃避", effect: { grants: ["avoid_day28"], affinityDelta: -8 } },
    ],
  },
];

const choicesByDay = (dayId: number): readonly string[] =>
  CAMPAIGN_CHOICES.filter((choice) => choice.dayId === dayId).map((choice) => choice.id);

export const CAMPAIGN_SCRIPT: readonly CampaignDay[] = Array.from({ length: 30 }, (_, index) => {
  const dayId = index + 1;
  const route = DAY_ROUTE_CATALOG.find((item) => item.dayId === dayId);
  if (!route) throw new Error(`Missing Day ${dayId} route contract.`);
  return {
    dayId,
    location: LOCATIONS[index],
    theme: THEMES[index],
    sceneSlotId: route.sceneSlotId,
    releaseState: route.releaseState,
    choiceIds: choicesByDay(dayId),
    passportStampId: `nyc_day${dayId}_stamp`,
  };
});

export const getCampaignDay = (dayId: number): CampaignDay => {
  const day = CAMPAIGN_SCRIPT.find((item) => item.dayId === dayId);
  if (!day) throw new Error(`Missing Day ${dayId} campaign script.`);
  return day;
};

export const getCampaignChoice = (choiceId: string): CampaignChoice => {
  const choice = CAMPAIGN_CHOICES.find((item) => item.id === choiceId);
  if (!choice) throw new Error(`Unknown campaign choice: ${choiceId}`);
  return choice;
};

export const getChoiceOption = (choiceId: string, optionId: string): ChoiceOption => {
  const option = getCampaignChoice(choiceId).options.find((item) => item.id === optionId);
  if (!option) throw new Error(`Unknown option ${optionId} for ${choiceId}`);
  return option;
};

/** 合同自检：30 天连续、地点/主题齐全、选择日与大纲一致。 */
export const validateCampaignScript = (): string[] => {
  const errors: string[] = [];
  if (CAMPAIGN_SCRIPT.length !== 30) errors.push("script must contain 30 days");
  for (const day of CAMPAIGN_SCRIPT) {
    if (!day.location || !day.theme) errors.push(`day ${day.dayId} missing location/theme`);
    if (!day.sceneSlotId) errors.push(`day ${day.dayId} missing scene slot`);
    for (const choiceId of day.choiceIds) {
      const choice = CAMPAIGN_CHOICES.find((item) => item.id === choiceId);
      if (!choice) errors.push(`day ${day.dayId} references unknown choice ${choiceId}`);
      else if (choice.dayId !== day.dayId) errors.push(`choice ${choiceId} day mismatch`);
    }
  }
  for (const choice of CAMPAIGN_CHOICES) {
    if (!CAMPAIGN_SCRIPT[choice.dayId - 1]?.choiceIds.includes(choice.id)) errors.push(`choice ${choice.id} not linked to its day`);
    if (choice.options.length < 2) errors.push(`choice ${choice.id} needs at least 2 options`);
  }
  return errors;
};
