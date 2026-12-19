/**
 * 全球旅行设定与 32 天时间线 —— V3.0 恢复层 + 半开放世界扩展层
 *
 * 排期（gg 2026-12-18/19 拍板，new-design 调整）：统一路线 32 天，
 * 纽约 1–3、温哥华 4–5、里约 6–7、东京 8–9、首尔 10–11、日内瓦 12–13、
 * 都柏林 14–15、巴塞罗那 16–17、哥本哈根 18–19、新加坡汇合 20–22、
 * 锁线 23、路线 24–31（排他 29、补确认 31）、结局 32 回新加坡最终门站。
 * M/C/B 主题文本仍逐字恢复；新增 Day3 启程（T）与 Day20 Davis 汇合（R）
 * 两场为 new-design，零数值零旗标零印章，不改变九人主线公平（16/22）。
 *
 * 恢复来源：~/Downloads/世界心动护照_30天可玩版.zip
 *   - js/data/world/{cities,countries,continents}.js
 *   - index.html 内联 NineNationsRuntime（timeline / routeDays / cityByCharacter / themes）
 *   - index.html 内联 NineExploreData（10 城 × 3 地点的地点名、描述、纪念品、偶遇、地图 pin）
 *
 * 标注规则：
 *   source: "restored"    = 逐字/逐值取自历史 2D 剧情数据
 *   source: "new-design"  = V3.0 半开放世界新设计（场所、NPC、日夜、快速旅行、隐藏地点、随机事件等）
 * 旧版 2D 项目只作数据来源，不作为技术基线。
 */

import type { SourceTag } from "./NineLeads";

/** 32 天排期单一常量源：全仓天数判定从这里取，不再各处写死。 */
export const DAY_COUNT = 32;
export const EARLY_END_DAY = 22;
export const LOCK_DAY = 23;
export const ROUTE_START_DAY = 24;
export const ROUTE_END_DAY = 31;
export const EXCLUSIVITY_DAY = 29;
export const RECONFIRM_DAY = 31;
export const FINAL_DAY = 32;
export const SINGAPORE_START_DAY = 20;

export interface Continent {
  id: string; nameZh: string; nameEn: string; order: number; source: "restored";
}
export interface Country {
  id: string; continentId: string; nameZh: string; nameEn: string; cityIds: readonly string[]; source: "restored";
}
export interface City {
  id: string; countryId: string; nameZh: string; nameEn: string;
  characterIds: readonly string[]; source: "restored";
}

export interface ExploreChoice {
  id: "observe" | "talk" | "rest";
  text: string;
  preview: string;
  /** 历史 effects（简化为可读增量，语义与 index.html 一致） */
  effects: Readonly<Record<string, number>>;
  outcome: string;
}

export interface ExplorePlace {
  name: string;
  opening: string;
  keepsake: string;
  encounterId: string | null;
  localDetail: string | null;
  pin: readonly [number, number];
  choices: readonly ExploreChoice[];
  source: "restored";
}

export interface CityExploreData {
  key: string; country: string; city: string; characterId: string | null;
  pin: readonly [number, number];
  places: readonly ExplorePlace[];
  source: "restored";
}

export type TimelineEventType = "M" | "C" | "B" | "T" | "R";

export interface TimelineEvent {
  id: string;
  day: number;
  leadId: string;
  type: TimelineEventType;
  /** M/C/B 为历史 themes[leadId][type] 文本；T/R 为 new-design 覆盖表文本 */
  text: string;
  location: string;
  period: string;
  source: "restored" | "new-design";
  /** 远程事件（如 Day7 Davis 通话）：不占行程，玩家留在当前城市即可完成。 */
  remote?: boolean;
  /** 是否写入好感/信任/旗标/印章；T/R 两场为 false（零数值零旗标零印章）。 */
  numeric: boolean;
}

/** 特殊场景覆盖表（new-design）：T=启程过渡场，R=汇合重逢场，及个别地点覆盖。 */
export interface SpecialSceneDef {
  id?: string;
  location: string;
  period: string;
  text?: string;
  /** new-design 进场/过渡前缀，拼在 restored 主题文本之前，不吞原文。 */
  prefix?: string;
  remote?: boolean;
  numeric: boolean;
  source: "new-design";
}

export const SPECIAL_SCENES: Readonly<Record<string, SpecialSceneDef>> = {
  // Day1 Davis M 初遇正史：时代广场拍摄现场（与 lore firstMeeting 一致）；
  // DUMBO 书店降为探索/约会地点，不再是第二套初遇。
  "1:davis:M": { location: "美国 · 纽约 · 时代广场拍摄现场", period: "傍晚", numeric: true, source: "new-design",
    prefix: "航班落地后你在 Heartline 酒店安顿下来，傍晚走到时代广场。拍摄现场的灯还亮着，一个人把镜头先转向自己，问你是否愿意被记录。" },
  // Day2 Davis C 地点覆盖：布鲁克林独立纪录片工作室（主题文本仍为历史恢复）。
  "2:davis:C": { location: "美国 · 纽约 · 布鲁克林独立纪录片工作室", period: "下午", numeric: true, source: "new-design",
    prefix: "第二天下午，你按 Davis 留的地址找到布鲁克林的工作室。素材墙上贴着昨天时代广场的分镜，他把一段牵涉他人的真实素材推到你面前。" },
  // Day3 启程过渡场：曼哈顿试映室，零数值零旗标零印章。
  "3:davis:T": {
    id: "nine_day3_davis_departure",
    location: "美国 · 纽约 · 曼哈顿试映室", period: "上午", numeric: false, source: "new-design",
    prefix: "第三天上午退房后，你拖着行李来到曼哈顿试映室；下午的航班已经订好，下一站是温哥华的山海。",
    text: "试映室的灯亮起来时，Davis 把昨天的素材停在最后一帧。他问你愿不愿意在离开纽约前，亲口说一句这段旅程接下来想去哪里。屏幕上没有字幕，只有你们两个人的倒影。",
  },
  // Day20 Davis 新加坡汇合场：零数值零旗标零印章，Day7 远程仍是唯一数值 B。
  "20:davis:R": {
    id: "nine_day20_davis_reunion",
    location: "新加坡 · 海边夜间栈道", period: "深夜", numeric: false, source: "new-design",
    text: "海边夜间栈道上，Davis 带着那台没有关机的相机站在船灯前面。他说这次不是隔着屏幕：素材里缺的那一格，他想当面问你愿不愿意补上。",
  },
};

/** Day20 首场前的共享汇合交代（new-design），逐人原因见 LeadProfile.convergence。 */
export const CONVERGENCE_INTRO =
  "你收到护照旅程的汇合邀请：汇合站设在新加坡，九位同行者各自因工作交流、演出、培训或转机，在三天内陆续抵达这座城市。你们不再是隔着时差的联系人，而是要在同一座城市里把话说完的人。";

/**
 * 跨城过渡文案（new-design）：每城抵达时由行程系统呈现，
 * 交代上一城告别、航班/时差与为何来到下一城，不新增场景、不改印章逻辑。
 */
export const CITY_TRANSITIONS: Readonly<Record<string, string>> = {
  vancouver: "离开纽约的航班在夜里跨过大陆，你在温哥华清晨落地。护照下一页指向山海之间——这里有人常年在救援线上确认每个人的安全。",
  rio: "从温哥华南下的长途航班把时差拉得很长，里约的鼓声在午后迎上来。这一站不赶时间，先听完一整段节拍再说。",
  tokyo: "跨过太平洋的航班让你在东京的下午醒来。剧场后台很安静，这一站要听见面具之外的呼吸。",
  seoul: "短途航班落地首尔，训练中心的灯还亮着。这一站有人把失败停在屏幕上，等你一起复盘。",
  geneva: "飞往日内瓦的航班准点得像钟表。湖畔的钟声里，这一站要谈时间该怎么被对待。",
  dublin: "抵达都柏林时天色已晚，酒吧楼上的音乐室还留着一盏灯。这一站有一首歌只唱给一个人听。",
  barcelona: "从都柏林飞往巴塞罗那，旧城的清晨没有掌声。这一站要看舞台之外的人。",
  copenhagen: "北上的航班落在哥本哈根的港湾边。这一站的平面图上，有人为临时起意留了空白。",
  singapore_city: "飞往新加坡的航班穿过夜色，汇合站的提示光已经亮起。九个人将在三天里陆续抵达同一座城市。",
};

export interface RouteDay {
  day: number; title: string; source: "restored";
}

/** V3.0 新设计：半开放世界可进入场所 */
export interface Venue {
  id: string; name: string; type: "hotel" | "cafe" | "gym" | "mall" | "landmark" | "hidden" | "studio";
  cityId: string; description: string; openHours: readonly string[]; source: "new-design";
}
export interface Npc {
  id: string; name: string; role: string; cityId: string; venueId: string; line: string; source: "new-design";
  /** 本城男主偶遇 NPC 标记 leadId：初遇后首次对话发一次好感并发现本城隐藏场所。 */
  leadId?: string;
}
export interface TimeOfDay { id: string; label: string; source: "new-design" }
export interface RandomEvent {
  id: string; cityId: string; title: string; text: string; reward: string; source: "new-design";
  /** 真实结算效果：恢复精力 / 纪念品 / 印章 / 发现本城隐藏场所。 */
  effect: "energy" | "souvenir" | "stamp" | "hidden";
}

export const CONTINENTS: readonly Continent[] = [
  { id: "asia", nameZh: "亚洲", nameEn: "Asia", order: 1, source: "restored" },
  { id: "europe", nameZh: "欧洲", nameEn: "Europe", order: 2, source: "restored" },
  { id: "north_america", nameZh: "北美洲", nameEn: "North America", order: 3, source: "restored" },
  { id: "south_america", nameZh: "南美洲", nameEn: "South America", order: 4, source: "restored" },
  { id: "africa", nameZh: "非洲", nameEn: "Africa", order: 5, source: "restored" },
  { id: "oceania", nameZh: "大洋洲", nameEn: "Oceania", order: 6, source: "restored" },
];

export const COUNTRIES: readonly Country[] = [
  { id: "usa", continentId: "north_america", nameZh: "美国", nameEn: "United States", cityIds: ["new_york"], source: "restored" },
  { id: "canada", continentId: "north_america", nameZh: "加拿大", nameEn: "Canada", cityIds: ["vancouver"], source: "restored" },
  { id: "brazil", continentId: "south_america", nameZh: "巴西", nameEn: "Brazil", cityIds: ["rio"], source: "restored" },
  { id: "japan", continentId: "asia", nameZh: "日本", nameEn: "Japan", cityIds: ["tokyo"], source: "restored" },
  { id: "korea", continentId: "asia", nameZh: "韩国", nameEn: "Korea", cityIds: ["seoul"], source: "restored" },
  { id: "switzerland", continentId: "europe", nameZh: "瑞士", nameEn: "Switzerland", cityIds: ["geneva"], source: "restored" },
  { id: "ireland", continentId: "europe", nameZh: "爱尔兰", nameEn: "Ireland", cityIds: ["dublin"], source: "restored" },
  { id: "spain", continentId: "europe", nameZh: "西班牙", nameEn: "Spain", cityIds: ["barcelona"], source: "restored" },
  { id: "denmark", continentId: "europe", nameZh: "丹麦", nameEn: "Denmark", cityIds: ["copenhagen"], source: "restored" },
  { id: "singapore", continentId: "asia", nameZh: "新加坡", nameEn: "Singapore", cityIds: ["singapore_city"], source: "restored" },
];

export const CITIES: readonly City[] = [
  { id: "new_york", countryId: "usa", nameZh: "纽约", nameEn: "New York", characterIds: ["davis"], source: "restored" },
  { id: "vancouver", countryId: "canada", nameZh: "温哥华", nameEn: "Vancouver", characterIds: ["noah"], source: "restored" },
  { id: "rio", countryId: "brazil", nameZh: "里约热内卢", nameEn: "Rio de Janeiro", characterIds: ["luca"], source: "restored" },
  { id: "tokyo", countryId: "japan", nameZh: "东京", nameEn: "Tokyo", characterIds: ["minato"], source: "restored" },
  { id: "seoul", countryId: "korea", nameZh: "首尔", nameEn: "Seoul", characterIds: ["jaewon"], source: "restored" },
  { id: "geneva", countryId: "switzerland", nameZh: "日内瓦", nameEn: "Geneva", characterIds: ["elian"], source: "restored" },
  { id: "dublin", countryId: "ireland", nameZh: "都柏林", nameEn: "Dublin", characterIds: ["conor"], source: "restored" },
  { id: "barcelona", countryId: "spain", nameZh: "巴塞罗那", nameEn: "Barcelona", characterIds: ["alonso"], source: "restored" },
  { id: "copenhagen", countryId: "denmark", nameZh: "哥本哈根", nameEn: "Copenhagen", characterIds: ["mikkel"], source: "restored" },
  { id: "singapore_city", countryId: "singapore", nameZh: "新加坡", nameEn: "Singapore", characterIds: [], source: "restored" },
];

/** 历史 cityByCharacter 的 hub 简名（3 个/城），与详细探索地点是两套数据，均如实保留。 */
export const HUB_PLACES: Readonly<Record<string, readonly string[]>> = {
  davis: ["布鲁克林街区", "河畔咖啡店", "哈德逊河公园"],
  noah: ["煤气镇街区", "英吉利湾", "北岸山脚"],
  luca: ["拉帕街区", "植物园静径", "海滨夜市"],
  minato: ["神乐坂", "庭园茶室", "深夜食堂"],
  jaewon: ["弘大街区", "汉江步道", "夜间训练室"],
  elian: ["老城钟楼", "湖畔阅览室", "工坊夜街"],
  conor: ["石板街巷", "运河书店", "社区酒吧"],
  mikkel: ["新港街区", "设计图书馆", "运河夜岸"],
  alonso: ["旧城广场", "剧场休息厅", "海边夜路"],
};

function place(name: string, opening: string, keepsake: string, encounterId: string | null, localDetail: string | null, pin: readonly [number, number]): ExplorePlace {
  return {
    name, opening, keepsake, encounterId, localDetail, pin, source: "restored",
    choices: [
      { id: "observe", text: "停下来，把最容易被忽略的细节记进护照。", preview: "观察城市 · 收藏纪念品与观察印章",
        effects: { I: 1, S: 1 }, outcome: `你没有急着拍下一张标准旅行照，而是先记住光线、温度和脚边的声音。离开前，你为护照收藏了「${keepsake}」。这段记忆没有宏大转折，却因此更像真正属于你的旅程。` },
      { id: "talk", text: encounterId ? "走近那个熟悉的背影，问他为什么也会来这里。" : "和附近的人聊聊这里平常是什么样子。",
        preview: encounterId ? "偶遇同行者 · 关系小幅变化" : "听见在地生活 · 精力小幅恢复",
        effects: encounterId ? { A: 1, T: 1 } : { E: 2, I: 1 },
        outcome: encounterId
          ? `${localDetail ?? ""}你们没有把偶遇解释成命运，只并肩停留了一会儿。他记得你愿意在主线之外认识真实的生活，而你收下了「${keepsake}」。`
          : `${localDetail ?? ""}对方说完便回到自己的日常，没有要求你为这段交谈赋予意义。你带走「${keepsake}」，也带走一条旅游指南不会写下的城市注脚。` },
      { id: "rest", text: "不追赶下一处地点，按自己的节奏坐一会儿再走。", preview: "保留空白 · 恢复精力",
        effects: { E: 3, S: 1 }, outcome: `你把手机调成静音，没有查下一班车，也没有计算这次停留值不值得。城市在你面前继续运转，你只是安静地恢复呼吸。离开时，「${keepsake}」成为一段不需要向任何人证明的纪念。` },
    ],
  };
}

/** 10 城 × 3 探索地点，逐条取自历史 NineExploreData。 */
export const EXPLORE_DATA: Readonly<Record<string, CityExploreData>> = {
  davis: { key: "davis", country: "美国", city: "纽约", characterId: "davis", pin: [29.4, 30.6], source: "restored", places: [
    place("高架公园旧轨道", "午后的高架公园把废弃铁轨留在花草之间，办公楼的玻璃反射着缓慢移动的云。", "铁轨间的一片黄叶", null, "一位养护员告诉你，保留旧轨不是怀旧，而是让城市承认自己改过方向。", [29.4, 30.6]),
    place("DUMBO 独立书店", "桥下的小书店把纪录片画册和居民口述史放在同一张旧木桌上，门外列车震动从砖墙传进来。", "一张无字书签", "davis", "Davis 正在翻一本没有署名的社区影像集。他合上书，说这里最好的部分是没有人逼故事变得完整。", [29.4, 30.6]),
    place("午夜餐车", "银色餐车停在仍亮着灯的街角，咖啡壶冒着热气，夜班司机在窗边安静吃完迟来的晚餐。", "咖啡杯套上的蓝线", null, "老板记得每位常客的糖量，却从不追问他们为什么这么晚还不回家。", [29.4, 30.6]),
  ] },
  noah: { key: "noah", country: "加拿大", city: "温哥华", characterId: "noah", pin: [15.8, 22.9], source: "restored", places: [
    place("海堤雨棚", "细雨沿着海堤斜落，骑行者从远处经过，木质雨棚下留下海水和雪松混合的气味。", "一枚潮湿的枫叶", null, "一位遛狗的老人说，雨天不意味着计划取消，只是城市换了一种走法。", [15.8, 22.9]),
    place("北岸森林栈道", "森林把城市噪声隔在树冠之外，湿润木板上留着救援靴和普通游客交错的脚印。", "雪松木纹拓片", "noah", "Noah 正蹲下检查一块松动的警示牌。他没有说自己在工作，只问你鞋底够不够防滑。", [15.8, 22.9]),
    place("格兰维尔清晨市场", "市场刚开门，鱼档的冰还没有融，面包香从另一排摊位慢慢越过空走道。", "手写摊位号码", null, "摊主把形状不完美的水果单独装篮，说味道从来不按外观分级。", [15.8, 22.9]),
  ] },
  luca: { key: "luca", country: "巴西", city: "里约热内卢", characterId: "luca", pin: [37.9, 74.4], source: "restored", places: [
    place("圣特雷莎石阶", "旧电车声从坡道另一侧传来，彩色石阶经过午后暴雨后显得更亮，墙角还有没干的颜料。", "一块手绘色票", null, "附近画匠说，真正属于街区的颜色每天都会被阳光、雨水和脚步重新修改。", [37.9, 74.4]),
    place("社区排练院落", "院落里没有舞台，孩子们用水桶练节拍，楼上晾晒的衣物被风吹出不整齐的影子。", "四拍节奏卡", "luca", "Luca 坐在台阶上替一只旧鼓重新绷皮。他把空水桶推给你，说今天不需要跟上任何人的速度。", [37.9, 74.4]),
    place("海边清晨摊位", "海滩还没有拥挤起来，椰水摊刚把遮阳布撑开，远处跑步的人影被薄雾压成柔和轮廓。", "一截绿色吸管套", null, "摊主把第一杯太甜的椰水重新调淡，说清晨允许所有人先试一次。", [37.9, 74.4]),
  ] },
  minato: { key: "minato", country: "日本", city: "东京", characterId: "minato", pin: [88.8, 33.9], source: "restored", places: [
    place("旧式喫茶店", "窄楼梯通向一间仍用手冲壶计时的喫茶店，唱片转速很慢，窗外电车灯一格格掠过。", "一张咖啡计时纸", null, "店主说每天第一首唱片由当天最早进门的客人选择，传统因此保留，也因此持续变化。", [88.8, 33.9]),
    place("隅田川晚风", "河面把东京的灯拉成长线，桥下有人练习并不熟练的萨克斯，错音被晚风带得很远。", "河岸风声记录", null, "练习者笑着说，在没有观众的地方出错，反而比较容易听见自己真正想吹什么。", [88.8, 33.9]),
    place("面具修复小店", "木格门后陈列着等待修复的旧面具，每一道裂纹旁都贴着很小的年代说明。", "一片和纸修复样", "minato", "Minato 正把一张裂开的面具交还给师傅。他说修复不是把裂纹藏掉，而是让它还能继续被使用。", [88.8, 33.9]),
  ] },
  jaewon: { key: "jaewon", country: "韩国", city: "首尔", characterId: "jaewon", pin: [85.4, 35.8], source: "restored", places: [
    place("汉江便利店露台", "晚风吹动便利店外的塑料帘，骑行灯沿河岸闪过，泡面蒸汽短暂遮住对岸高楼。", "一枚饮料拉环", null, "隔壁桌的学生争论一场比赛，却在最后把最好吃的一口留给迟到的朋友。", [85.4, 35.8]),
    place("地下街机厅", "地下街机厅没有直播镜头，旧机器的按钮被磨得发亮，失败音效和重新投币声不断重叠。", "一张旧游戏代币", "jaewon", "Jae-won 在一台合作游戏前输了第三次。他没有找借口，只把另一支手柄递给你，说这局不算训练。", [85.4, 35.8]),
    place("书店后巷", "大型书店背后藏着一条安静窄巷，二手战术书、漫画和诗集被放在同一个折叠书架上。", "一张折角收据", null, "摊主说人不会只靠一种书生活，教练、选手和普通人也不该只剩一种身份。", [85.4, 35.8]),
  ] },
  elian: { key: "elian", country: "瑞士", city: "日内瓦", characterId: "elian", pin: [51.7, 29.4], source: "restored", places: [
    place("湖畔旧码头", "整点钟声从旧城方向传来，湖面却没有因此加快，停泊的小船轻轻撞着木桩。", "一段码头系绳结", null, "船主说风向改变时，准时出发不一定比安全等待更负责任。", [51.7, 29.4]),
    place("旧城慢车站", "黄色电车在坡道上停得比时刻表多了半分钟，一位乘客耐心扶着老人走下车。", "一张作废车票", null, "司机重新关门时没有看表，只确认站台上的人都站稳了。", [51.7, 29.4]),
    place("周末零件市集", "摊位上混着老怀表、缺齿齿轮和不知道属于什么机器的黄铜零件，没有一件被排列得完全对称。", "一枚不完整齿轮", "elian", "Élian 拿起一枚无法配套的齿轮看了很久，最后没有纠正摊主随意的分类，只说它单独也很好看。", [51.7, 29.4]),
  ] },
  conor: { key: "conor", country: "爱尔兰", city: "都柏林", characterId: "conor", pin: [48.2, 31.3], source: "restored", places: [
    place("大运河长椅", "运河边的长椅还沾着昨夜雨水，一艘窄船缓慢经过，船主朝岸上不认识的人挥手。", "一张船票形明信片", null, "慢跑者说这段河道最好的地方，是无论走多远都能找到另一座桥回来。", [48.2, 31.3]),
    place("二手唱片店", "唱片店把现场录音放在最里面，纸套边角磨损，试听机耳罩残留着许多人听过同一首歌的温度。", "一张空白唱片标签", "conor", "Conor 正把一张自己的旧演出唱片放回架上。他说今天不想听掌声，只想找一首没唱过的歌。", [48.2, 31.3]),
    place("周末面包市场", "石板路上的小市场刚开始收摊，卖不完的苏打面包被分给附近住户和夜班店员。", "牛皮纸上的麦穗印", null, "摊主说留下不等于卖不出去，有些东西本来就应该带回家。", [48.2, 31.3]),
  ] },
  mikkel: { key: "mikkel", country: "丹麦", city: "哥本哈根", characterId: "mikkel", pin: [53.5, 28.1], source: "restored", places: [
    place("港湾公共台阶", "港湾边的木台阶被不同年龄的人随意占据，没有规定哪里是座位，哪里只是通往水面的路。", "一张公共空间草图", null, "附近居民说好用的地方会被人改变用途，设计者必须接受图纸不是最后答案。", [53.5, 28.1]),
    place("城市设计图书馆", "图书馆展示失败的公共建筑方案，修改痕迹和居民反对意见都被完整保留在透明柜里。", "一张红笔修改卡", "mikkel", "Mikkel 停在一张被改过七次的平面图前。他承认第七版最好，因为前六次都没有真正问过使用者。", [53.5, 28.1]),
    place("清晨面包房", "面包房的玻璃起着薄雾，肉桂卷大小不一，店员把烤得稍深的那盘留给熟客挑选。", "一圈肉桂纸带", null, "烘焙师说统一尺寸方便计算，但不统一的边缘才让人知道每个都是今天做的。", [53.5, 28.1]),
  ] },
  alonso: { key: "alonso", country: "西班牙", city: "巴塞罗那", characterId: "alonso", pin: [50.6, 39.6], source: "restored", places: [
    place("哥特区清晨巷道", "游客还没涌进来，石墙间只剩送货车和楼上晾衣绳的影子，脚步声没有掌声陪伴。", "一片旧墙色样", null, "住户说巷子不需要每天都像明信片，普通清晨也是它真正的样子。", [50.6, 39.6]),
    place("蒙锥克侧台阶", "剧场背后的台阶看不见舞台，清洁人员收走昨夜散落的节目单，阳光照出道具留下的灰。", "一角无字节目单", null, "清洁人员说谢幕之后还愿意留下整理的人，往往比台上的角色更接近自己。", [50.6, 39.6]),
    place("街区花摊", "花摊把折断花梗单独插在小玻璃瓶里，它们没有被丢掉，也没有被包装成完美花束。", "一段红色花梗", "alonso", "Alonso 正在挑一支不适合上镜的花。他看见你便笑，说这次不需要猜他准备把花送给谁。", [50.6, 39.6]),
  ] },
  singapore: { key: "singapore", country: "新加坡", city: "新加坡", characterId: null, pin: [78.9, 56.7], source: "restored", places: [
    place("滨海花园空中步道", "温室灯光穿过潮湿夜色，空中步道连接不同方向，脚下的人群逐渐变成安静流动的光点。", "一张叶脉透光照片", null, "园艺员说热带植物不会按游客的日程开花，照料只能创造条件，不能替它决定时间。", [78.9, 56.7]),
    place("熟食中心边桌", "午餐高峰过后，熟食中心只剩餐具碰撞声，几种语言在相邻桌面自然交错。", "一枚摊位纸牌", null, "收桌阿姨指给你一张不会挡住风扇的边桌，说一个人吃饭也该坐得舒服。", [78.9, 56.7]),
    place("海边夜间栈道", "远处船灯在海面排成缓慢移动的线，城市门站的提示光已经亮起，栈道仍有人按自己的速度散步。", "最终栈道风声", null, "一位夜钓者说等待不是为了保证有收获，只是愿意给答案一点出现的时间。", [78.9, 56.7]),
  ] },
};

/**
 * 32 天时间线（排期为 new-design 调整，M/C/B 主题文本为历史恢复）：
 * Day1–22 核心事件（含 Day3 T、Day20 R 两场零数值 new-design）、
 * Day23 锁线、Day24–31 路线、Day32 最终。
 */
export const TIMELINE_PAIRS: Readonly<Record<number, readonly (readonly [string, TimelineEventType])[]>> = {
  1: [["davis", "M"]], 2: [["davis", "C"]], 3: [["davis", "T"]],
  4: [["noah", "M"]], 5: [["noah", "C"]],
  6: [["luca", "M"]], 7: [["luca", "C"], ["davis", "B"]],
  8: [["minato", "M"]], 9: [["minato", "C"]], 10: [["jaewon", "M"]], 11: [["jaewon", "C"]],
  12: [["elian", "M"]], 13: [["elian", "C"]],
  14: [["conor", "M"]], 15: [["conor", "C"]],
  16: [["alonso", "M"]], 17: [["alonso", "C"]],
  18: [["mikkel", "M"]], 19: [["mikkel", "C"]],
  20: [["noah", "B"], ["luca", "B"], ["davis", "R"]],
  21: [["minato", "B"], ["jaewon", "B"], ["elian", "B"]],
  22: [["conor", "B"], ["mikkel", "B"], ["alonso", "B"]],
};

export const ROUTE_DAYS: readonly RouteDay[] = [
  { day: 24, title: "锁线后的第一天", source: "restored" },
  { day: 25, title: "日常亲密", source: "restored" },
  { day: 26, title: "现实冲突", source: "restored" },
  { day: 27, title: "共同计划", source: "restored" },
  { day: 28, title: "关系压力", source: "restored" },
  { day: 29, title: "排他确认", source: "restored" },
  { day: 30, title: "关系危机", source: "restored" },
  { day: 31, title: "最终准备", source: "restored" },
];

/** B 场同夜拆时段：傍晚 / 夜晚 / 深夜，避免三场挤在同一时刻。 */
export const B_PERIODS: readonly string[] = ["傍晚", "夜晚", "深夜"];

/** 从历史 themes 与 timeline 生成逐日核心事件清单（供章节解锁与剧情呈现使用）。 */
export function buildTimelineEvents(themesByLead: Readonly<Record<string, { M: string; C: string; B: string; D: string }>>, cityByLead: Readonly<Record<string, string>>): readonly TimelineEvent[] {
  const out: TimelineEvent[] = [];
  for (let day = 1; day <= EARLY_END_DAY; day++) {
    const pairs = TIMELINE_PAIRS[day] ?? [];
    pairs.forEach(([leadId, type], index) => {
      const special = SPECIAL_SCENES[`${day}:${leadId}:${type}`];
      // Day7 Davis B 的恢复文本是远程通话，不要求玩家身在纽约。
      const remote = special?.remote ?? (day === 7 && leadId === "davis" && type === "B");
      out.push({
        id: special?.id ?? `nine_day${day}_${leadId}_${type.toLowerCase()}`,
        day, leadId, type,
        text: special?.text ?? (type === "M" || type === "C" || type === "B" ? themesByLead[leadId]?.[type] ?? "" : ""),
        location: special?.location ?? (remote ? "远程通话" : day >= SINGAPORE_START_DAY ? "新加坡 · 汇合节点" : (cityByLead[leadId] ?? "")),
        period: special?.period ?? (type === "B" ? B_PERIODS[Math.min(index, B_PERIODS.length - 1)] : "下午"),
        source: special && special.text ? "new-design" : "restored",
        ...(remote ? { remote: true } : {}),
        numeric: special?.numeric ?? true,
      });
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// V3.0 新设计：半开放世界扩展（明确标记，不冒充历史原有设定）
// ---------------------------------------------------------------------------

export const NEW_YORK_VENUES: readonly Venue[] = [
  { id: "heartline_hotel", name: "Heartline 酒店大堂", type: "hotel", cityId: "new_york", description: "Day 1 入住的酒店；大堂可休息、查看房间手机与自动存档。", openHours: ["morning", "afternoon", "evening", "night"], source: "new-design" },
  { id: "riverside_cafe", name: "河畔咖啡店", type: "cafe", cityId: "new_york", description: "可坐下恢复精力，触发与本地居民的对话。", openHours: ["morning", "afternoon", "evening"], source: "new-design" },
  { id: "hudson_gym", name: "哈德逊河公园健身区", type: "gym", cityId: "new_york", description: "健身及运动互动副本入口。", openHours: ["morning", "afternoon"], source: "new-design" },
  { id: "midtown_mall", name: "中城商场", type: "mall", cityId: "new_york", description: "旅行纪念品、美食探索与兼职机会。", openHours: ["afternoon", "evening"], source: "new-design" },
  { id: "high_line", name: "高架公园旧轨道", type: "landmark", cityId: "new_york", description: "历史探索地点，拍照打卡与城市寻宝节点。", openHours: ["morning", "afternoon", "evening"], source: "new-design" },
  { id: "times_square", name: "时代广场拍摄现场", type: "landmark", cityId: "new_york", description: "Day 1 与 Davis 初遇的地方；拍摄灯与人流之间，他先问你是否愿意被记录。", openHours: ["afternoon", "evening", "night"], source: "new-design" },
  { id: "dumbo_bookstore", name: "DUMBO 独立书店", type: "landmark", cityId: "new_york", description: "探索与约会地点，也是隐藏恋爱剧情入口。", openHours: ["afternoon", "evening"], source: "new-design" },
  { id: "rooftop_hidden", name: "无标识天台", type: "hidden", cityId: "new_york", description: "满足隐藏条件后才出现的观景地点。", openHours: ["night"], source: "new-design" },
  { id: "brooklyn_studio", name: "布鲁克林独立纪录片工作室", type: "studio", cityId: "new_york", description: "Davis 的剪辑工作室，Day 2 冲突场发生地；素材墙与旧木桌并排。", openHours: ["morning", "afternoon", "evening"], source: "new-design" },
  { id: "screening_room", name: "曼哈顿试映室", type: "studio", cityId: "new_york", description: "Day 3 启程过渡场：离开纽约前的小型试映与告别。", openHours: ["morning", "afternoon", "evening"], source: "new-design" },
];

export const NEW_YORK_NPCS: readonly Npc[] = [
  { id: "caretaker", name: "高架公园养护员", role: "居民", cityId: "new_york", venueId: "high_line", line: "保留旧轨不是怀旧，而是让城市承认自己改过方向。", source: "new-design" },
  { id: "diner_owner", name: "午夜餐车老板", role: "店主", cityId: "new_york", venueId: "riverside_cafe", line: "我记得每位常客的糖量，却从不追问他们为什么这么晚还不回家。", source: "new-design" },
  { id: "bookseller", name: "书店店员", role: "店员", cityId: "new_york", venueId: "dumbo_bookstore", line: "今天到了一批没有署名的社区影像集。", source: "new-design" },
  { id: "trainer", name: "公园健身教练", role: "教练", cityId: "new_york", venueId: "hudson_gym", line: "先热身，再决定今天要练到哪里。", source: "new-design" },
  { id: "davis_encounter", name: "Davis", role: "九位男主之一", cityId: "new_york", venueId: "dumbo_bookstore", line: "这里最好的部分是没有人逼故事变得完整。", source: "new-design", leadId: "davis" },
  { id: "davis_times_square", name: "Davis", role: "九位男主之一", cityId: "new_york", venueId: "times_square", line: "先问一句：你愿意被记录吗？不愿意的话，我就把镜头转向自己。", source: "new-design", leadId: "davis" },
];

export function exploreDataForCity(cityId: string): CityExploreData | undefined {
  const city = CITIES.find((c) => c.id === cityId);
  if (!city) return undefined;
  const key = city.characterIds[0] ?? (cityId === "singapore_city" ? "singapore" : "");
  return EXPLORE_DATA[key];
}

/** 首访由真实剧情日解锁，之后也兼容旧存档中的印章和已探索城市。 */
export function unlockTravelCities(chapterDay: number, stamps: readonly string[] = [], exploredCityIds: readonly string[] = []): string[] {
  const available = new Set(["new_york"]);
  for (let day = 1; day <= Math.min(chapterDay, EARLY_END_DAY); day++) {
    for (const [leadId, type] of TIMELINE_PAIRS[day] ?? []) {
      if (type !== "M") continue;
      const city = CITIES.find((entry) => entry.characterIds.includes(leadId));
      if (city) available.add(city.id);
    }
  }
  if (chapterDay >= SINGAPORE_START_DAY) available.add("singapore_city");
  return CITIES.filter((city) => available.has(city.id) || exploredCityIds.includes(city.id) ||
    stamps.some((stamp) => stamp.startsWith(city.nameZh + " ·"))).map((city) => city.id);
}

export const TIMES_OF_DAY: readonly TimeOfDay[] = [
  { id: "morning", label: "清晨", source: "new-design" },
  { id: "afternoon", label: "午后", source: "new-design" },
  { id: "evening", label: "傍晚", source: "new-design" },
  { id: "night", label: "夜晚", source: "new-design" },
];

export const NEW_YORK_RANDOM_EVENTS: readonly RandomEvent[] = [
  { id: "street_photo", cityId: "new_york", effect: "souvenir", title: "街头摄影邀约", text: "一位街头摄影师问你愿不愿意被拍进一组关于旅客的系列。", reward: "一段街头见闻", source: "new-design" },
  { id: "lost_stamp", cityId: "new_york", effect: "stamp", title: "遗落的印章册", text: "长椅上有一本盖到一半的印章册，旁边留着一张没写完的便条。", reward: "护照印章线索", source: "new-design" },
  { id: "rain_shelter", cityId: "new_york", effect: "energy", title: "突来的雨", text: "雨落下来，你和其他人一起挤进雨棚，短暂地共享了一小段空白。", reward: "精力 +2", source: "new-design" },
  { id: "busker", cityId: "new_york", effect: "souvenir", title: "地铁口的即兴演出", text: "一段没有预告的演奏让路口慢了下来。", reward: "纪念品线索", source: "new-design" },
  { id: "night_taxi", cityId: "new_york", effect: "hidden", title: "夜班司机的建议", text: "司机指给你一条旅游指南上不会写的夜路。", reward: "隐藏地点线索", source: "new-design" },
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
