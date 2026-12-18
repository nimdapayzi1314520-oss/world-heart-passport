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
  /** 锁线后 Day24-31 八天路线文案，逐字取自历史 routeLines */
  routeLines: readonly string[];
  /** 该角色在 32 天时间线中的登场日（与 WorldAtlas.TIMELINE_PAIRS 对齐，测试校验） */
  timelineDays: readonly number[];
  /** 新加坡汇合动机与场所（new-design）：为什么他会在汇合段出现在新加坡。 */
  convergence?: { reason: string; venue: string; source: "new-design" };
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
    timelineDays: [1, 2, 3, 7, 20], profileSource: "restored",
    convergence: { reason: "他带着纪录片的未完成剪辑来新加坡参加影像交流，想当面把缺的那一格补上。", venue: "新加坡 · 海边夜间栈道", source: "new-design" },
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
    timelineDays: [4, 5, 20], profileSource: "restored",
    convergence: { reason: "他受邀参加区域野外救援交流，培训间隙赶来汇合站与你碰面。", venue: "新加坡 · 滨海花园空中步道", source: "new-design" },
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
    timelineDays: [6, 7, 20], profileSource: "restored",
    convergence: { reason: "他来参加社区打击乐交流演出，散场后仍带着没敲完的节拍来见你。", venue: "新加坡 · 熟食中心边桌", source: "new-design" },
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
    timelineDays: [8, 9, 21], profileSource: "restored",
    convergence: { reason: "他随能乐海外文化交流来到新加坡，演出之外的声音只想说给你听。", venue: "新加坡 · 滨海艺术中心后台走廊", source: "new-design" },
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
    timelineDays: [10, 11, 21], profileSource: "restored",
    convergence: { reason: "他来参加电竞训练营交流，复盘室的灯为这次谈话留到深夜。", venue: "新加坡 · 电竞交流馆复盘室", source: "new-design" },
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("eastasian", "匀称偏瘦，坐姿笔直", "染过的浅棕短发、刘海齐整", "眼型利落、眉峰清晰、皮肤冷白", "队服外套＋连帽衫＋运动鞋", "理性、好胜，习惯把情绪压成数据", "复盘时会用笔尖点屏幕上的时间戳") },
  },
  {
    id: "elian", name: "Élian / 埃利安", englishName: "Élian", localizedName: "埃利安", age: 34,
    country: "瑞士", city: "日内瓦", cityId: "geneva", occupation: "精密钟表匠",
    routeTheme: "chaos_accepted",
    keyFlags: { positive: ["chaos_accepted", "imperfect_shared", "clock_unwound"], negative: ["over_control", "precision_defense", "plan_frozen"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "Élian的工坊精确到秒，偏偏一枚零件在你面前滑落。",
      C: "计划被临时打乱，他的控制感也出现裂缝。",
      B: "他把一只未校准的表留在桌上，允许时间暂时不准确。",
      D: "控制和信任之间，他决定给共同生活留下误差。",
    },
    routeLines: [
      "让锁线后的生活保留误差", "共同处理一顿延误的晚餐", "工坊事故打乱所有精确安排", "把不可控时间写进共同日历",
      "交付期限让控制欲再次升高", "确认排他和各自的私人刻度", "一枚错误零件引爆关系危机", "让未校准的钟陪你们走向终点",
    ],
    timelineDays: [12, 13, 21], profileSource: "restored",
    convergence: { reason: "他来参加钟表修复研讨会，难得允许自己的时间不按刻度走。", venue: "新加坡 · 旧钟表修复工作坊", source: "new-design" },
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("european", "中等偏瘦，仪态端正", "一丝不苟的深灰短发", "眉眼冷峻、颧骨清晰、法令纹浅", "高领毛衣＋剪裁合身的外套＋腕表", "精确、疏离，习惯把事情排进刻度", "听人说话时会不自觉看一眼表") },
  },
  {
    id: "conor", name: "Conor / 康纳", englishName: "Conor", localizedName: "康纳", age: 28,
    country: "爱尔兰", city: "都柏林", cityId: "dublin", occupation: "民谣歌手／酒吧主理",
    routeTheme: "home_chosen",
    keyFlags: { positive: ["home_chosen", "song_for_one", "stayed"], negative: ["drift_forever", "song_as_wall", "leave_again"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "Conor的歌唱到一半停下，问你是否愿意听没有掌声的版本。",
      C: "酒吧续约与下一次远行同时到来，归处变得具体。",
      B: "他写了一首只给一个人听的歌，没有上传到任何平台。",
      D: "漂泊仍在远方，但他第一次主动说出想回来的地方。",
    },
    routeLines: [
      "决定留下后面对真实日常", "一起整理酒吧开门前的桌椅", "巡演机会再次召唤漂泊", "共同安排远行与回家的周期",
      "家与自由被误解成彼此束缚", "确认排他但不取消远方", "他差点用一首歌代替解释", "亲口说完没有押韵的承诺",
    ],
    timelineDays: [14, 15, 22], profileSource: "restored",
    convergence: { reason: "他来参加民谣交流演出，那首只给一个人听的歌也带到了新加坡。", venue: "新加坡 · 河畔小酒馆", source: "new-design" },
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("european", "精瘦略驼，手指修长", "微卷红棕发、胡茬不整", "眼尾带笑、雀斑明显、鼻梁微钩", "粗针织开衫＋旧衬衫＋皮靴", "随性、念旧，习惯用歌代替寒暄", "想事情时会拨一下吉他拨片") },
  },
  {
    id: "mikkel", name: "Mikkel / 米克尔", englishName: "Mikkel", localizedName: "米克尔", age: 32,
    country: "丹麦", city: "哥本哈根", cityId: "copenhagen", occupation: "极简建筑设计师",
    routeTheme: "plan_revised",
    keyFlags: { positive: ["plan_revised", "mess_accepted", "space_opened"], negative: ["rigid_plan", "emotional_stoic", "blueprint_only"] },
    auxiliaryFlags: { positive: ["plan_coauthored"], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "Mikkel摊开一张极简路线图，给你的临时起意留了空白。",
      C: "完美蓝图遇到现实修改，他必须接受共同决定会留下痕迹。",
      B: "他把两个人的需求画进同一张可修改的平面图。",
      D: "计划不再是命令，而成为可以一起修订的承诺。",
    },
    routeLines: [
      "允许锁线后的第一天没有图纸", "共同改变房间里一把椅子的位置", "施工变更触发对失控的恐惧", "把两个人写成共同决策者",
      "预算压力让他重新变得冷硬", "确认排他与修改计划的权利", "旧蓝图几乎覆盖你的需求", "在空白处画下最终同行路线",
    ],
    timelineDays: [18, 19, 22], profileSource: "restored",
    convergence: { reason: "他来参加公共空间设计论坛，平面图上为两个人留了可修改的空白。", venue: "新加坡 · 设计展览馆", source: "new-design" },
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("european", "高挑清瘦，骨架分明", "极短浅金发、发际线整齐", "五官清淡、眼距略宽、下颌平直", "单色高领＋廓形大衣＋细框眼镜", "冷静、留白，习惯先画草图再表态", "谈话时会在纸上无意识画方格") },
  },
  {
    id: "alonso", name: "Alonso / 阿隆索", englishName: "Alonso", localizedName: "阿隆索", age: 30,
    country: "西班牙", city: "巴塞罗那", cityId: "barcelona", occupation: "弗拉明戈舞者／剧场演员",
    routeTheme: "mask_off",
    keyFlags: { positive: ["mask_off", "truth_on_stage", "stayed_visible"], negative: ["stage_forever", "pride_wall", "perform_love"] },
    auxiliaryFlags: { positive: [], negative: [] },
    defaults: { ...RESTORED_DEFAULTS }, endingThresholds: { ...NINE_NATIONS_HE }, anchorThresholds: { ...ANCHOR_THRESHOLDS }, maxBoundaryBrokenForHE: 0,
    themes: {
      M: "舞台灯熄灭后，Alonso仍没有立刻摘下面具。",
      C: "谢幕后的沉默迫使他区分表演的爱与真实的靠近。",
      B: "他在没有观众的排练厅里，允许你看见失误与迟疑。",
      D: "当掌声不存在，他仍选择留在真实关系里。",
    },
    routeLines: [
      "谢幕后以真实身份开始一天", "一起练习没有观众的早餐", "剧场要求他把关系包装成宣传", "共同决定哪些故事不属于舞台",
      "新角色让骄傲与不安同时升高", "确认排他而不是表演承诺", "首演失误让他重新戴上面具", "不开灯，也把最终真话说完",
    ],
    timelineDays: [16, 17, 22], profileSource: "restored",
    convergence: { reason: "他来参加弗拉明戈交流演出，借用社区排练室排练，没有观众也没有掌声。", venue: "新加坡 · 借用的社区排练室", source: "new-design" },
    visual: { status: "missing", note: "历史资料无逐角色外貌文字设定；以下为 V3.0 新设计占位，不是原有设定，也不是正式美术成果。",
      newDesign: newVisual("latinamerican", "舞者体型，腰背有力、线条修长", "后梳黑发、鬓角利落", "眉浓眼深、鼻梁高、唇线清晰", "修身衬衫＋深色长裤＋短靴", "骄傲、戏剧感，习惯用姿态先说话", "紧张时会转一下手上的戒指") },
  },
];

export const LEAD_IDS: readonly string[] = NINE_LEADS.map((l) => l.id);
export const LEAD_BY_ID: ReadonlyMap<string, LeadProfile> = new Map(NINE_LEADS.map((l) => [l.id, l]));

export function getLead(id: string): LeadProfile | undefined {
  return LEAD_BY_ID.get(id);
}

/**
 * 结局优先级：角色 HE → 角色 BE → single_he → 角色 NE → 默认 NE。
 * 历史 memory_burn 为不可达结局，已按自主完成路线图移除（旧存档迁移为 ne）。
 */
export const ENDING_PRIORITY = ["he", "be", "single_he", "ne"] as const;
export const ENDING_IDS = ["he", "ne", "be", "single_he"] as const;
export type EndingId = (typeof ENDING_IDS)[number];

/** 独行路线 8 段（历史 singleLines，逐字恢复）。 */
export const SINGLE_ROUTE_LINES: readonly string[] = [
  "独自抵达新加坡清晨", "与九位朋友保持不占有的联系", "重新整理自己的旅行计划",
  "把自由与孤独分别写下", "拒绝用关系证明旅程价值", "确认此刻不进入排他关系",
  "回看九国里每一次真实选择", "为独自返程准备稳定的自我锚",
];

/** 历史资料中的区域概念图（仅登记存在，不冒充逐角色设定）。 */
export const REGION_CONCEPT_ART: readonly { file: string; region: string; source: SourceTag }[] = [
  { file: "eastasian_turnaround.png", region: "东亚", source: "restored" },
  { file: "eastasian_scene.png", region: "东亚", source: "restored" },
  { file: "european_turnaround.png", region: "欧洲", source: "restored" },
  { file: "european_scene.png", region: "欧洲", source: "restored" },
  { file: "middleeastern_turnaround.png", region: "中东", source: "restored" },
  { file: "middleeastern_scene.png", region: "中东", source: "restored" },
  { file: "latinamerican_turnaround.png", region: "拉美", source: "restored" },
  { file: "latinamerican_scene.png", region: "拉美", source: "restored" },
  { file: "african_turnaround.png", region: "非洲", source: "restored" },
  { file: "african_scene.png", region: "非洲", source: "restored" },
];

/** 已确认缺失、需要后续美术/剧情补齐的项目（明确列出，不假装存在）。 */
export const MISSING_LEGACY_ASSETS: readonly string[] = [
  "九位男主逐角色五官 / 身材 / 发型 / 服装文字设定",
  "九位男主性格行为习惯与专属表情、骨骼动画清单",
  "九位男主专属约会动画与约会副本剧情文本",
  "正式 3D 人物模型（当前 3D 基线使用明确标记的 DEV_PROXY 几何代理）",
  "正式环境 PNG / 音效 / 配音（历史 2D 版 README 亦记录原图片、CG、锁定视频、地图、配音文件已丢失）",
];

export const CODEX_SOURCE = {
  archive: "~/Downloads/世界心动护照_30天可玩版.zip",
  files: [
    "js/data/characters/characters.js",
    "js/data/routes/routes.js",
    "js/data/world/cities.js",
    "js/data/world/countries.js",
    "js/data/world/continents.js",
    "js/data/endings.js",
    "js/core/build-config.js",
    "index.html (内联 NineNationsRuntime / NineExploreData / nineNationsCharacters)",
  ],
  note: "旧版 2D 项目仅作为剧情、人物与玩法数据来源，不作为 V3.0 技术基线。",
} as const;
