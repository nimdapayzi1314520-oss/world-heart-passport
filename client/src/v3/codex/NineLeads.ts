/**
 * 九位男主档案 —— V3.0 产品方向恢复层
 *
 * 数据来源（全部为「恢复」而非新编）：
 *   ~/Downloads/世界心动护照_30天可玩版.zip
 *     - js/data/characters/characters.js        （id / 姓名 / 城市 / 国家 / 职业 / 年龄）
 *     - index.html 内联 nineNationsCharacters   （routeTheme / keyFlags / auxiliaryFlags / defaults）
 *     - index.html 内联 NineNationsRuntime      （themes M/C/B/D、routeLines、cityByCharacter）
 *     - js/core/build-config.js                 （GAME_BALANCE.he.nineNations 数值门槛）
 *     - js/data/endings.js                     （结局优先级与判定字段）
 *
 * 明确缺失（不得冒充原有设定）：
 *   历史资料里没有九位男主的五官、身材、发型、服装、年龄气质文字设定、行为习惯、
 *   表情/骨骼动画、专属约会动画。只有 5 组「区域概念图」(东亚/欧洲/中东/拉美/非洲
 *   turnaround + scene)，位于 世界心动护照_完整包.zip/04_男主概念图/，
 *   无逐角色文字描述，也不与九位角色一一对应。
 *   本文件的 visual 字段一律标记 status: "missing"，并提供 newDesign 作为
 *   「V3.0 新设计方案」的可扩展结构，绝不标记为历史原有设定。
 */

export type SourceTag = "restored" | "new-design" | "missing";

export interface KeyFlags {
  positive: readonly string[];
  negative: readonly string[];
}

export interface EndingThresholds {
  A: number;
  T: number;
  C: number;
  S: number;
  I: number;
}

export interface CharacterDefaults {
  A: number;
  T: number;
  C: number;
  relationshipStatus: string;
  boundaryAgreement: boolean;
  routeStatus: string;
  boundaryBrokenCount: number;
}

/** V3.0 新设计：可扩展的视觉差异化结构，不是历史原有设定。 */
export interface VisualProfile {
  /** 区域概念图线索（仅作风格参考，非逐角色设定） */
  regionConcept: string;
  build: string;
  hair: string;
  face: string;
  wardrobe: string;
  temperament: string;
  habit: string;
  source: SourceTag;
}

export interface LeadProfile {
  id: string;
  name: string;
  englishName: string;
  localizedName: string;
  age: number;
  country: string;
  city: string;
  cityId: string;
  occupation: string;
  routeTheme: string;
  keyFlags: KeyFlags;
  auxiliaryFlags: KeyFlags;
  defaults: CharacterDefaults;
  endingThresholds: EndingThresholds;
  anchorThresholds: { A: number; T: number; S: number; I: number };
  maxBoundaryBrokenForHE: number;
  /** M=初遇 C=冲突 B=深夜谈心 D=最终抉择，逐字取自历史 themes */
  themes: { M: string; C: string; B: string; D: string };
  /** 锁线后 Day22-29 八天路线文案，逐字取自历史 routeLines */
  routeLines: readonly string[];
  /** 该角色在历史 30 天时间线中的登场日 */
  timelineDays: readonly number[];
  profileSource: SourceTag;
  visual: {
    status: "missing";
    note: string;
    newDesign: VisualProfile;
  };
}

const RESTORED_DEFAULTS: CharacterDefaults = {
  A: 0,
  T: 0,
  C: 50,
  relationshipStatus: "acquaintance",
  boundaryAgreement: false,
  routeStatus: "open",
  boundaryBrokenCount: 0,
};

const NINE_NATIONS_HE: EndingThresholds = { A: 55, T: 65, C: 50, S: 45, I: 50 };
const ANCHOR_THRESHOLDS = { A: 60, T: 60, S: 50, I: 50 };

/** 视觉新设计方案：仅用于明确标记的「开发代理/占位设计」，不是正式美术成果。 */
function newVisual(regionConcept: string, build: string, hair: string, face: string, wardrobe: string, temperament: string, habit: string): VisualProfile {
  return { regionConcept, build, hair, face, wardrobe, temperament, habit, source: "new-design" };
}

export const NINE_LEADS: readonly LeadProfile[] = [
  {
    id: "davis", name: "Davis / 戴维斯", englishName: "Davis", localizedName: "戴维斯", age: 31,
    country: "美国", city: "纽约", cityId: "new_york", occupation: "独立纪录片导演",
    routeTheme: "truth_over_comfort",
    keyFlags: { positive: ["truth_over_comfort", "honest_cut", "commitment_chosen"], negative: ["fear_of_commitment", "edited_truth", "runaway"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "镜头第一次对准你时，Davis先问你愿不愿意被记录。",
      C: "一段真实素材牵涉他人的边界，你们必须决定怎样剪辑。",
      B: "远程通话里，他承认自由也意味着为选择负责。",
      D: "他把最终剪辑权放在桌上：自由与责任不能只选一边。",
    },
    routeLines: [
      "一起检查没有被镜头记录的生活", "把沉默也留进日常", "一段素材再次碰到真实边界", "共同写下公开与保留的规则",
      "项目邀约考验彼此责任", "确认排他与各自工作的空间", "最终剪辑引发信任危机", "把可修改的未来写进片尾",
    ],
    timelineDays: [1, 2, 7], profileSource: "restored",
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("european", "修长结实，肩线平直", "短而略乱的深棕发", "眉骨明显、眼窝偏深、下颌利落", "深色工装外套＋素色T恤＋旧运动鞋", "克制、观察型，习惯先问再拍", "思考时用指节轻敲相机背带") },
  },
  {
    id: "noah", name: "Noah / 诺亚", englishName: "Noah", localizedName: "诺亚", age: 29,
    country: "加拿大", city: "温哥华", cityId: "vancouver", occupation: "野外救援向导",
    routeTheme: "asked_for_help",
    keyFlags: { positive: ["asked_for_help", "trust_handover", "let_me_in"], negative: ["silent_endurance", "self_sacrifice", "shut_out"] },
    auxiliaryFlags: { positive: ["waiting_outside"], negative: ["boundary_pressed"] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "山脚的救援演练结束后，Noah仍在确认每个人是否安全。",
      C: "他把疲惫藏进沉默，你可以靠近，也可以尊重他关上的门。",
      B: "新加坡转运站里，他第一次把求助说成完整的一句话。",
      D: "守护别人和允许自己被接住，终于成为同一道选择题。",
    },
    routeLines: [
      "学习在安全之外相处", "他让你看见休息的一天", "一次救援召回触发旧习惯", "共同制作求助与联络清单",
      "守护责任压缩了关系时间", "确认排他也保留求助权", "他再次试图独自承担风险", "把“我需要你”写进返程计划",
    ],
    timelineDays: [3, 4, 18], profileSource: "restored",
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("european", "宽肩厚背，体格强壮", "被风吹乱的浅棕短发", "眉眼温和、鼻梁挺直、晒痕明显", "防水冲锋衣＋抓绒内胆＋登山靴", "可靠、慢热，习惯把别人先安置好", "说话前会先扫一眼天气和出口") },
  },
  {
    id: "luca", name: "Luca / 卢卡", englishName: "Luca", localizedName: "卢卡", age: 27,
    country: "巴西", city: "里约热内卢", cityId: "rio", occupation: "打击乐手／街头艺术家",
    routeTheme: "boundary_respected",
    keyFlags: { positive: ["boundary_respected", "real_self_shown", "passion_shared"], negative: ["perform_for_others", "wall_up", "crowd_mask"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "街头鼓点穿过广场，Luca先为你留出一个不被人群挤压的位置。",
      C: "舞台邀请与私人边界发生冲突，他等你说出真实意愿。",
      B: "热情褪去之后，你们讨论怎样让靠近不吞没彼此。",
      D: "他问：热烈是否也能尊重每一次停下。",
    },
    routeLines: [
      "热情之后仍保留各自节奏", "一起逛没有观众的市场", "公开演出触碰私人边界", "共同约定舞台与生活的分界",
      "人群期待让真实关系承压", "确认排他而不占有彼此", "一次越界邀请引发争执", "用清醒同意准备最终旅程",
    ],
    timelineDays: [5, 6, 18], profileSource: "restored",
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("latinamerican", "精瘦灵活，肌肉线条紧实", "卷曲黑发、鬓角略长", "眼型圆亮、笑纹深、肤色偏暖", "印花短袖＋宽松长裤＋手链", "外放、体贴，习惯先给对方留出空间", "无意识用手指在腿上打四拍节奏") },
  },
  {
    id: "minato", name: "Fujiwara Minato / 藤原凑", englishName: "Fujiwara Minato", localizedName: "藤原凑", age: 30,
    country: "日本", city: "东京", cityId: "tokyo", occupation: "能乐师",
    routeTheme: "broke_protocol",
    keyFlags: { positive: ["broke_protocol", "voice_outside_noh", "self_chosen"], negative: ["inherit_burden", "silence_for_family", "role_locked"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "能舞台后的安静里，藤原凑让你听见面具之外的呼吸。",
      C: "家族协议要求他继续沉默，而一次排练给了他偏离的机会。",
      B: "在新加坡，他用自己的声音读出一段未写进谱本的话。",
      D: "传承与自我不再被假装成只能牺牲一边。",
    },
    routeLines: [
      "在仪式之外第一次并肩醒来", "学习共享无须完美的日常", "家族召回要求他恢复旧角色", "把传承与个人声音同时排进计划",
      "舆论压力逼他重新沉默", "确认排他且不替彼此发言", "演出前夜他几乎锁回角色里", "以自己的名字签下最终决定",
    ],
    timelineDays: [8, 9, 19], profileSource: "restored",
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("eastasian", "清瘦挺拔，肩颈线条克制", "整齐黑发、后颈略长", "眼型细长、鼻梁窄、表情幅度很小", "深色作务衣／简洁西装＋布履", "内敛、精准，习惯先停一拍再开口", "说话前会先把袖口理平") },
  },
  {
    id: "jaewon", name: "Han Jae-won / 韩载元", englishName: "Han Jae-won", localizedName: "韩载元", age: 26,
    country: "韩国", city: "首尔", cityId: "seoul", occupation: "电竞教练／战术分析师",
    routeTheme: "loss_shared",
    keyFlags: { positive: ["loss_shared", "teammate_chosen", "worth_beyond_win"], negative: ["win_at_all_cost", "blame_self", "push_away"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "韩载元把比赛复盘暂停在失败的一帧，没有急着找替罪羊。",
      C: "连败压力逼近，他必须决定输赢是否等于人的价值。",
      B: "他把最难启齿的失败交给你共同复盘。",
      D: "屏幕熄灭后，他第一次谈论胜负之外的自己。",
    },
    routeLines: [
      "不以胜负定义锁线后的关系", "一起度过没有排名的一天", "关键比赛失利触发自我否定", "把训练与休息写进共同计划",
      "舆论把关系当成新的战术弱点", "确认排他但不互做教练", "他想用推开你保护战队", "关闭比分屏后准备最终选择",
    ],
    timelineDays: [10, 11, 19], profileSource: "restored",
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("eastasian", "匀称偏瘦，坐姿笔直", "染过的浅棕短发、刘海齐整", "眼型利落、眉峰清晰、皮肤冷白", "队服外套＋连帽衫＋运动鞋", "理性、好胜，习惯把情绪…8780 tokens truncated…: "high_line", name: "高架公园旧轨道", type: "landmark", cityId: "new_york", description: "历史探索地点，拍照打卡与城市寻宝节点。", openHours: ["morning", "afternoon", "evening"], source: "new-design" },
  { id: "dumbo_bookstore", name: "DUMBO 独立书店", type: "landmark", cityId: "new_york", description: "Davis 偶遇地点，也是隐藏恋爱剧情入口。", openHours: ["afternoon", "evening"], source: "new-design" },
  { id: "rooftop_hidden", name: "无标识天台", type: "hidden", cityId: "new_york", description: "满足隐藏条件后才出现的观景地点。", openHours: ["night"], source: "new-design" },
];

export const NEW_YORK_NPCS: readonly Npc[] = [
  { id: "caretaker", name: "高架公园养护员", role: "居民", cityId: "new_york", venueId: "high_line", line: "保留旧轨不是怀旧，而是让城市承认自己改过方向。", source: "new-design" },
  { id: "diner_owner", name: "午夜餐车老板", role: "店主", cityId: "new_york", venueId: "riverside_cafe", line: "我记得每位常客的糖量，却从不追问他们为什么这么晚还不回家。", source: "new-design" },
  { id: "bookseller", name: "书店店员", role: "店员", cityId: "new_york", venueId: "dumbo_bookstore", line: "今天到了一批没有署名的社区影像集。", source: "new-design" },
  { id: "trainer", name: "公园健身教练", role: "教练", cityId: "new_york", venueId: "hudson_gym", line: "先热身，再决定今天要练到哪里。", source: "new-design" },
  { id: "davis_encounter", name: "Davis", role: "九位男主之一", cityId: "new_york", venueId: "dumbo_bookstore", line: "这里最好的部分是没有人逼故事变得完整。", source: "new-design" },
];

export const TIMES_OF_DAY: readonly TimeOfDay[] = [
  { id: "morning", label: "清晨", source: "new-design" },
  { id: "afternoon", label: "午后", source: "new-design" },
  { id: "evening", label: "傍晚", source: "new-design" },
  { id: "night", label: "夜晚", source: "new-design" },
];

export const NEW_YORK_RANDOM_EVENTS: readonly RandomEvent[] = [
  { id: "street_photo", title: "街头摄影邀约", text: "一位街头摄影师问你愿不愿意被拍进一组关于旅客的系列。", reward: "独立 +1 · 拍照打卡记录", source: "new-design" },
  { id: "lost_stamp", title: "遗落的印章册", text: "长椅上有一本盖到一半的印章册，旁边留着一张没写完的便条。", reward: "护照印章线索", source: "new-design" },
  { id: "rain_shelter", title: "突来的雨", text: "雨落下来，你和其他人一起挤进雨棚，短暂地共享了一小段空白。", reward: "精力 +2", source: "new-design" },
  { id: "busker", title: "地铁口的即兴演出", text: "一段没有预告的演奏让路口慢了下来。", reward: "纪念品线索", source: "new-design" },
  { id: "night_taxi", title: "夜班司机的建议", text: "司机指给你一条旅游指南上不会写的夜路。", reward: "隐藏地点线索", source: "new-design" },
];

export const DATE_SPOTS: Readonly<Record<string, readonly string[]>> = {
  davis: ["DUMBO 独立书店", "高架公园旧轨道"],
  noah: ["北岸森林栈道", "海堤雨棚"],
  luca: ["社区排练院落", "圣特雷莎石阶"],
  minato: ["面具修复小店", "旧式喫茶店"],
  jaewon: ["地下街机厅", "汉江便利店露台"],
  elian: ["周末零件市集", "湖畔旧码头"],
  conor: ["二手唱片店", "大运河长椅"],
  mikkel: ["城市设计图书馆", "港湾公共台阶"],
  alonso: ["街区花摊", "蒙锥克侧台阶"],
};

export const SOURCE_LEGEND: Readonly<Record<SourceTag, string>> = {
  restored: "从历史 2D 剧情/人物数据逐条恢复",
  "new-design": "V3.0 新设计（半开放世界与支线扩展），不是历史原有设定",
  missing: "历史资料缺失，明确标记，不冒充原有设定",
};
