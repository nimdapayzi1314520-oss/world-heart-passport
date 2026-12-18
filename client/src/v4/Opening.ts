/**
 * 大框架返工（gg 2026-12-19 02:44 定方向）：按最初纽约 Day One 原版做框架。
 *
 * 原版锁定开场顺序（M31_LOCKED_OPENING_README / OpeningFlowContract）：
 *   开始页（护照）→ 打开护照 → 出发页（邮轮/高铁/飞机）→ 管家 CG
 *   → 创建旅行者 → 纽约 Day 1 抵达 CG → 纽约 Day 1（3D 世界）
 *
 * 资产实情（如实标注，不编造）：两段锁定 CG 本体
 * （butler_intro_final.mp4 / new_york_day1_arrival_final.mp4）与管家图标、
 * 纽约港全景 PNG 在本机只有清单与哈希登记，媒体本体缺失
 * （LOCKED_CINEMATICS_MANIFEST.json 有记录，文件不在仓库/本机资料中）。
 * 因此 CG 阶段用同一视觉语言（深海军蓝 #0D1B2A / 护照金 #C8A46B /
 * 酒红 #6B1D2A、衬线标题、字距 kicker、护照徽记）做电影化分镜序列
 * 占位，媒体本体到位后按同一阶段合同替换为视频播放即可。
 * 品牌徽记为仓库内真实资产（assets/brand/world-heart-passport-emblem.svg）。
 */

export const FRAMEWORK_MARKER = "dayone-framework";

export type OpeningStage =
  | "title"        // 开始页：护照封面
  | "departure"    // 出发页：邮轮 / 高铁 / 飞机
  | "butler_cg"    // 管家 CG（分镜序列占位，媒体本体缺失）
  | "creator"      // 创建旅行者（沿用现有档案创建）
  | "arrival_cg"   // 纽约抵达 CG（分镜序列占位，媒体本体缺失）
  | "world";       // 进入 3D 世界（纽约 Day 1）

export const OPENING_ORDER: readonly OpeningStage[] = [
  "title", "departure", "butler_cg", "creator", "arrival_cg", "world",
];

export function nextOpeningStage(stage: OpeningStage): OpeningStage {
  const i = OPENING_ORDER.indexOf(stage);
  return OPENING_ORDER[Math.min(i + 1, OPENING_ORDER.length - 1)];
}

export interface CinematicPanel {
  kicker: string;
  title: string;
  lines: readonly string[];
  /** 分镜画面语言：决定 CSS 场景（书房/海岸/城市），非媒体本体。 */
  scene: "study" | "coast" | "city";
}

/** 管家 CG 分镜（new-design 文案；管家形象按 canonical 锁定描述：成熟宽肩、
 *  胡须、墨镜、酒红西装——画面以剪影/氛围呈现，不冒充 CG 本体）。 */
export const BUTLER_CG_PANELS: readonly CinematicPanel[] = [
  {
    kicker: "PASSPORT HANDOVER",
    title: "管家正在等候",
    scene: "study",
    lines: [
      "旅程书房的灯还亮着。胡桃木、皮革与黄铜之间，一位管家站在书桌旁。",
      "他戴着墨镜，酒红西装一丝不苟，双手托着一本深蓝色的护照。",
    ],
  },
  {
    kicker: "WORLD HEART PASSPORT",
    title: "这本护照，交给你了",
    scene: "study",
    lines: [
      "「三十二天，十座城市。每一页，都等你亲自盖上印章。」",
      "「记住——心动不是行程，是你在路上遇见的人。」",
    ],
  },
];

/** 纽约 Day 1 抵达 CG 分镜（new-design 文案；金色时刻纽约港）。 */
export const ARRIVAL_CG_PANELS: readonly CinematicPanel[] = [
  {
    kicker: "NEW YORK · DAY 1",
    title: "跨越海岸线",
    scene: "coast",
    lines: [
      "金色时刻，海岸线在舷窗外展开。纽约港的水面碎成一片金箔。",
      "这是三十二天的第一天。护照的第一页，还空白着。",
    ],
  },
  {
    kicker: "GOLDEN HOUR",
    title: "抵达纽约",
    scene: "city",
    lines: [
      "走出航站楼，城市的喧哗扑面而来。时代广场的光已经亮起。",
      "有人正举着相机，站在人潮里——你的故事，从这里开始。",
    ],
  },
];

export const DEPARTURE_VEHICLES = [
  { id: "air", label: "客机", detail: "跨越大西洋" },
  { id: "sea", label: "邮轮", detail: "驶向纽约海岸" },
  { id: "rail", label: "高铁", detail: "穿行山海之间" },
] as const;

export type DepartureVehicle = (typeof DEPARTURE_VEHICLES)[number]["id"];
