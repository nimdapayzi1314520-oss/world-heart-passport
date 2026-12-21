/**
 * 十城深度数据层 —— V4.0 新设计（第 4 批：十城深度对齐）
 *
 * 此前只有纽约展开为可进入场所/NPC/随机事件，其余九城只有历史探索地点，
 * 场所面板在其他城市仍显示纽约场所（死按钮）。本文件按纽约同一结构为
 * 其余九城补齐：每城 6 个可进入场所（含 1 个隐藏场所）、3 位 NPC
 * （含本城男主偶遇，新加坡为汇合城无专属男主，3 位均为居民）、
 * 3 个确定性随机事件。全部 source:"new-design"，不冒充历史设定，
 * 也不标正式美术；3D 缩景仍为开发灰盒（GREYBOX_PREVIEW）。
 *
 * 场所名尽量复用历史探索地点/约会地点名（restored 名称），
 * 描述与 NPC 台词为新设计，与第 3 批 scripts 口径一致（阳光、克制）。
 */

import {
  NEW_YORK_NPCS, NEW_YORK_RANDOM_EVENTS, NEW_YORK_VENUES,
  type Npc, type RandomEvent, type Venue,
} from "./WorldAtlas";

const ALL_DAY = ["morning", "afternoon", "evening", "night"] as const;
const DAYTIME = ["morning", "afternoon", "evening"] as const;
const AFTERNOON = ["afternoon", "evening"] as const;

function venue(id: string, name: string, type: Venue["type"], cityId: string, description: string, openHours: readonly string[] = DAYTIME): Venue {
  return { id, name, type, cityId, description, openHours, source: "new-design" };
}
function npc(id: string, name: string, role: string, cityId: string, venueId: string, line: string, leadId?: string): Npc {
  return { id, name, role, cityId, venueId, line, source: "new-design", ...(leadId ? { leadId } : {}) };
}
function event(id: string, cityId: string, title: string, text: string, reward: string, effect: RandomEvent["effect"]): RandomEvent {
  return { id, cityId, title, text, reward, effect, source: "new-design" };
}

export const CITY_VENUES: readonly Venue[] = [
  // 温哥华（Noah）
  venue("harbour_hotel", "港湾旅馆", "hotel", "vancouver", "推开窗能看见海堤和远山，楼下有自助洗衣和热水。", ALL_DAY),
  venue("seawall_cafe", "海堤咖啡小屋", "cafe", "vancouver", "雨棚下的小咖啡摊，骑行者在这里躲一阵雨再走。"),
  venue("north_shore_gym", "北岸攀岩馆", "gym", "vancouver", "救援队也来这里训练，墙面路线按难度分了颜色。", ["morning", "afternoon"]),
  venue("forest_boardwalk", "北岸森林栈道", "landmark", "vancouver", "森林把城市噪声隔在树冠之外，木板上留着交错的脚印。"),
  venue("granville_market", "格兰维尔清晨市场", "mall", "vancouver", "鱼档的冰还没有融，面包香越过空走道。", ["morning", "afternoon"]),
  venue("cedar_clearing", "雪松林间空地", "hidden", "vancouver", "栈道岔口后面的一小片空地，只有常来的人知道。", AFTERNOON),
  // 里约热内卢（Luca）
  venue("lapa_hotel", "拉帕小旅馆", "hotel", "rio", "旧楼改的旅馆，夜里能听见远处排练的鼓点。", ALL_DAY),
  venue("beach_stall", "海边清晨摊位", "cafe", "rio", "椰水摊刚把遮阳布撑开，清晨允许所有人先试一次。", ["morning", "afternoon"]),
  venue("rehearsal_yard", "社区排练院落", "studio", "rio", "没有舞台的院落，孩子们用水桶练节拍。"),
  venue("santa_teresa_steps", "圣特雷莎石阶", "landmark", "rio", "彩色石阶被雨水洗亮，墙角还有没干的颜料。"),
  venue("botanical_path", "植物园静径", "landmark", "rio", "高大的棕榈把正午的太阳切成细条，适合慢慢走。"),
  venue("rio_rooftop", "屋顶水箱旁", "hidden", "rio", "排练院落的屋顶，能看见整片街区的灯次第亮起。", ["evening", "night"]),
  // 东京（Minato）
  venue("kagurazaka_hotel", "神乐坂旅馆", "hotel", "tokyo", "坡道边的安静旅馆，前台留着手写的手绘地图。", ALL_DAY),
  venue("kissaten", "旧式喫茶店", "cafe", "tokyo", "窄楼梯通向仍用手冲壶计时的喫茶店，唱片转速很慢。"),
  venue("mask_shop", "面具修复小店", "landmark", "tokyo", "木格门后陈列着等待修复的旧面具，裂纹旁贴着年代说明。", AFTERNOON),
  venue("sumida_river", "隅田川晚风", "landmark", "tokyo", "河面把东京的灯拉成长线，桥下有人练习萨克斯。", AFTERNOON),
  venue("theatre_backstage", "剧场后台走廊", "studio", "tokyo", "化妆镜的灯一排排亮着，走廊里堆着待修的道具。", AFTERNOON),
  venue("garden_tearoom", "庭园茶室后院", "hidden", "tokyo", "茶室后院只在傍晚开一小会儿，石灯笼刚点上。", ["evening", "night"]),
  // 首尔（Jaewon）
  venue("hongdae_hotel", "弘大旅馆", "hotel", "seoul", "楼下就是热闹的街区，房间却意外地安静。", ALL_DAY),
  venue("hangang_cafe", "汉江便利店露台", "cafe", "seoul", "晚风吹动塑料帘，骑行灯沿河岸闪过。", AFTERNOON),
  venue("arcade", "地下街机厅", "landmark", "seoul", "没有直播镜头，旧机器的按钮被磨得发亮。"),
  venue("training_room", "夜间训练室", "gym", "seoul", "训练中心的灯还亮着，屏幕上停着昨天的复盘。", AFTERNOON),
  venue("book_alley", "书店后巷", "landmark", "seoul", "二手战术书、漫画和诗集放在同一个折叠书架上。"),
  venue("training_rooftop", "训练中心天台", "hidden", "seoul", "天台上只有一张长椅和看得见汉江的角度。", ["evening", "night"]),
  // 日内瓦（Élian）
  venue("lake_hotel", "湖畔旅馆", "hotel", "geneva", "整点钟声从旧城方向传来，湖面没有因此加快。", ALL_DAY),
  venue("oldtown_cafe", "老城咖啡馆", "cafe", "geneva", "靠窗的位置能看见电车在坡道上多停半分钟。"),
  venue("parts_market", "周末零件市集", "landmark", "geneva", "老怀表、缺齿齿轮和黄铜零件，没有一件排列得完全对称。", ["morning", "afternoon"]),
  venue("old_dock", "湖畔旧码头", "landmark", "geneva", "停泊的小船轻轻撞着木桩，船主不催任何人出发。"),
  venue("watch_workshop", "钟表工坊", "studio", "geneva", "放大镜下是一整排等待校准的机芯，声音很轻。", ["morning", "afternoon"]),
  venue("clock_tower_room", "钟楼维修间", "hidden", "geneva", "维修间的窗正对湖面，工具按使用顺序排好。", AFTERNOON),
  // 都柏林（Conor）
  venue("canal_hotel", "运河边旅馆", "hotel", "dublin", "窄船从窗下缓慢经过，船主朝岸上的人挥手。", ALL_DAY),
  venue("pub_music_room", "社区酒吧楼上音乐室", "cafe", "dublin", "楼下是日常的喧闹，楼上留着一盏灯和一把旧吉他。", AFTERNOON),
  venue("record_shop", "二手唱片店", "landmark", "dublin", "现场录音放在最里面，试听机耳罩残留着许多人的温度。"),
  venue("grand_canal", "大运河长椅", "landmark", "dublin", "长椅还沾着昨夜雨水，无论走多远都能找到另一座桥回来。"),
  venue("bread_market", "周末面包市场", "mall", "dublin", "卖不完的苏打面包会被分给附近住户和夜班店员。", ["morning", "afternoon"]),
  venue("canal_bridge_nook", "运河桥洞小平台", "hidden", "dublin", "桥洞下的小平台，雨声在这里变得很远。", AFTERNOON),
  // 巴塞罗那（Alonso）
  venue("gothic_hotel", "旧城旅馆", "hotel", "barcelona", "石墙间的老房子，清晨只有送货车和晾衣绳的影子。", ALL_DAY),
  venue("theatre_lounge", "剧场休息厅", "cafe", "barcelona", "没有检票口的休息厅，谁都可以停下喝杯咖啡。"),
  venue("flower_stall", "街区花摊", "landmark", "barcelona", "折断花梗单独插在小玻璃瓶里，没有被包装成完美花束。"),
  venue("montjuic_steps", "蒙锥克侧台阶", "landmark", "barcelona", "剧场背后的台阶看不见舞台，阳光照出道具留下的灰。"),
  venue("gothic_alley", "哥特区清晨巷道", "landmark", "barcelona", "游客还没涌进来，脚步声没有掌声陪伴。", ["morning", "afternoon"]),
  venue("prop_room", "剧场道具间", "hidden", "barcelona", "道具间里堆着上一出戏的布景，标签写得整整齐齐。", AFTERNOON),
  // 哥本哈根（Mikkel）
  venue("nyhavn_hotel", "新港旅馆", "hotel", "copenhagen", "彩色房子对面的小旅馆，自行车停满了门口。", ALL_DAY),
  venue("bakery", "清晨面包房", "cafe", "copenhagen", "玻璃起着薄雾，肉桂卷大小不一。", ["morning", "afternoon"]),
  venue("design_library", "城市设计图书馆", "landmark", "copenhagen", "失败的公共建筑方案和居民反对意见都被完整保留。"),
  venue("harbour_steps", "港湾公共台阶", "landmark", "copenhagen", "木台阶被不同年龄的人随意占据，没有规定哪里是座位。"),
  venue("canal_night_bank", "运河夜岸", "landmark", "copenhagen", "夜里运河边的灯倒映在水里，骑行的人放慢了速度。", AFTERNOON),
  venue("library_archive", "图书馆地下档案室", "hidden", "copenhagen", "地下档案室存着被改过七次的平面图原稿。", ["morning", "afternoon"]),
  // 新加坡（汇合城，无专属男主）
  venue("transit_hotel", "转运站旅馆", "hotel", "singapore_city", "汇合站旁的旅馆，大堂的提示光整夜亮着。", ALL_DAY),
  venue("hawker_corner", "熟食中心边桌", "cafe", "singapore_city", "几种语言在相邻桌面自然交错，一个人吃饭也坐得舒服。"),
  venue("gardens_walk", "滨海花园空中步道", "landmark", "singapore_city", "温室灯光穿过潮湿夜色，脚下的人群变成流动的光点。", AFTERNOON),
  venue("night_boardwalk", "海边夜间栈道", "landmark", "singapore_city", "远处船灯排成缓慢移动的线，栈道上有人按自己的速度散步。", AFTERNOON),
  venue("marina_mall", "滨海商场", "mall", "singapore_city", "冷气很足的商场，适合在汇合间隙补给和休息。"),
  venue("nursery_hidden", "温室后方的苗圃", "hidden", "singapore_city", "园艺员照料幼苗的地方，不按游客的日程开花。", ["morning", "afternoon"]),
];

export const CITY_NPCS: readonly Npc[] = [
  npc("noah_encounter", "Noah", "九位男主之一", "vancouver", "forest_boardwalk", "鞋底够不够防滑？这段栈道雨后有点滑，我陪你走完这一段。", "noah"),
  npc("market_vendor_van", "市场摊主", "摊主", "vancouver", "granville_market", "形状不完美的水果味道一样好，别按外观分级。"),
  npc("dog_walker", "遛狗的老人", "居民", "vancouver", "seawall_cafe", "雨天不意味着计划取消，只是城市换了一种走法。"),
  npc("luca_encounter", "Luca", "九位男主之一", "rio", "rehearsal_yard", "今天不需要跟上任何人的速度。先听完一整段节拍，再决定要不要加入。", "luca"),
  npc("tile_painter", "石阶画匠", "手艺人", "rio", "santa_teresa_steps", "真正属于街区的颜色，每天都会被阳光和脚步重新修改。"),
  npc("coconut_vendor", "椰水摊主", "摊主", "rio", "beach_stall", "第一杯太甜就重新调淡，清晨允许所有人先试一次。"),
  npc("minato_encounter", "Minato", "九位男主之一", "tokyo", "mask_shop", "修复不是把裂纹藏掉，而是让它还能继续被使用。你来得正好，师傅刚把这张交回来。", "minato"),
  npc("kissaten_owner", "喫茶店店主", "店主", "tokyo", "kissaten", "每天第一首唱片由最早进门的客人选，传统因此保留，也因此变化。"),
  npc("sax_player", "桥下练习者", "居民", "tokyo", "sumida_river", "在没有观众的地方出错，反而比较容易听见自己想吹什么。"),
  npc("jaewon_encounter", "Jae-won", "九位男主之一", "seoul", "arcade", "这局不算训练。输了也不用找借口，另一支手柄给你。", "jaewon"),
  npc("book_stall_owner", "书摊摊主", "摊主", "seoul", "book_alley", "人不会只靠一种书生活，选手也不该只剩一种身份。"),
  npc("convenience_student", "便利店学生", "居民", "seoul", "hangang_cafe", "我们把最好吃的一口留给迟到的朋友了，你要不要也来一点？"),
  npc("elian_encounter", "Élian", "九位男主之一", "geneva", "parts_market", "这枚齿轮配不上任何一只表。但它单独也很好看，不是吗。", "elian"),
  npc("boat_owner", "码头船主", "船主", "geneva", "old_dock", "风向改变时，准时出发不一定比安全等待更负责任。"),
  npc("tram_driver", "电车司机", "司机", "geneva", "oldtown_cafe", "我多停了半分钟。确认站台上的人都站稳了，再关门。"),
  npc("conor_encounter", "Conor", "九位男主之一", "dublin", "record_shop", "今天不想听掌声，只想找一首没唱过的歌。你帮我挑一张？", "conor"),
  npc("bread_vendor", "面包摊主", "摊主", "dublin", "bread_market", "留下不等于卖不出去，有些东西本来就应该带回家。"),
  npc("canal_runner", "运河慢跑者", "居民", "dublin", "grand_canal", "这段河道最好的地方，是无论走多远都能找到另一座桥回来。"),
  npc("alonso_encounter", "Alonso", "九位男主之一", "barcelona", "flower_stall", "这次不需要猜我准备把花送给谁。挑一支不适合上镜的，送给你。", "alonso"),
  npc("alley_resident", "巷子住户", "居民", "barcelona", "gothic_alley", "巷子不需要每天都像明信片，普通清晨也是它真正的样子。"),
  npc("stage_cleaner", "剧场清洁人员", "工作人员", "barcelona", "montjuic_steps", "谢幕之后还愿意留下整理的人，往往比台上的角色更接近自己。"),
  npc("mikkel_encounter", "Mikkel", "九位男主之一", "copenhagen", "design_library", "第七版最好，因为前六次都没有真正问过使用者。你觉得这张图还缺什么？", "mikkel"),
  npc("baker", "面包房烘焙师", "烘焙师", "copenhagen", "bakery", "统一尺寸方便计算，但不统一的边缘才让人知道每个都是今天做的。"),
  npc("harbour_resident", "港湾居民", "居民", "copenhagen", "harbour_steps", "好用的地方会被人改变用途，图纸不是最后答案。"),
  npc("gardener", "园艺员", "工作人员", "singapore_city", "gardens_walk", "热带植物不会按游客的日程开花，照料只能创造条件。"),
  npc("hawker_auntie", "熟食中心阿姨", "摊主", "singapore_city", "hawker_corner", "坐这张边桌，不挡风扇。一个人吃饭也该坐得舒服。"),
  npc("night_fisher", "夜钓者", "居民", "singapore_city", "night_boardwalk", "等待不是为了保证有收获，只是愿意给答案一点出现的时间。"),
];

export const CITY_RANDOM_EVENTS: readonly RandomEvent[] = [
  event("van_rain_break", "vancouver", "雨停的间隙", "雨忽然停了，海堤上的人同时抬头，云层后面透出一点亮。", "精力 +2", "energy"),
  event("van_rescue_drill", "vancouver", "救援演练", "北岸方向传来演练的哨声，路人自觉让出通道，又很快恢复日常。", "一枚演练纪念贴纸", "souvenir"),
  event("van_cedar_path", "vancouver", "岔口的标记", "栈道岔口有一块被磨亮的木牌，指向林间一小片空地。", "隐藏地点线索", "hidden"),
  event("rio_drum_echo", "rio", "坡道另一侧的鼓点", "鼓点从坡道另一侧传来，你不自觉跟着走了几步，脚步轻了一点。", "精力 +2", "energy"),
  event("rio_color_chip", "rio", "掉落的色票", "石阶边掉着一块手绘色票，画匠说送给你当书签。", "一块手绘色票", "souvenir"),
  event("rio_rooftop_stairs", "rio", "院落后的楼梯", "排练院落后面有一道窄楼梯，通向能看灯的屋顶。", "隐藏地点线索", "hidden"),
  event("tokyo_record_choice", "tokyo", "第一首唱片", "你成了今天最早进门的客人，店主让你选第一首唱片。", "一张唱片封套明信片", "souvenir"),
  event("tokyo_river_breeze", "tokyo", "河面的风", "晚风把桥下的错音带得很远，你在栏杆边站了一会儿。", "精力 +2", "energy"),
  event("tokyo_tearoom_gate", "tokyo", "茶室的侧门", "庭园茶室的侧门开了一条缝，石灯笼的光漏出来。", "隐藏地点线索", "hidden"),
  event("seoul_hangang_lights", "seoul", "河岸灯串", "汉江步道的灯串次第亮起，骑行的人放慢了速度。", "精力 +2", "energy"),
  event("seoul_arcade_token", "seoul", "多出来的一枚代币", "街机退币口里卡着一枚旧代币，老板挥挥手说拿去吧。", "一张旧游戏代币", "souvenir"),
  event("seoul_rooftop_door", "seoul", "天台的门", "训练中心楼梯间顶层的门没有锁，风从门缝里进来。", "隐藏地点线索", "hidden"),
  event("geneva_clock_chime", "geneva", "整点钟声", "钟声响起时湖面没有加快，你跟着慢了下来。", "精力 +2", "energy"),
  event("geneva_gear_gift", "geneva", "配不上的齿轮", "摊主把一枚无法配套的齿轮送给你，说它单独也很好看。", "一枚不完整齿轮", "souvenir"),
  event("geneva_tower_key", "geneva", "维修间的钥匙", "钟楼管理员把维修间的门留了一条缝，说傍晚的光最好。", "隐藏地点线索", "hidden"),
  event("dublin_canal_wave", "dublin", "窄船的挥手", "一艘窄船缓慢经过，船主朝岸上不认识的人挥手，你也挥了回去。", "精力 +2", "energy"),
  event("dublin_blank_label", "dublin", "空白唱片标签", "唱片店老板送你一张空白标签，说可以写下还没听过的歌。", "一张空白唱片标签", "souvenir"),
  event("dublin_bridge_nook", "dublin", "桥洞下的平台", "运河桥洞下有一小块平台，雨声在那里变得很远。", "隐藏地点线索", "hidden"),
  event("barcelona_morning_alley", "barcelona", "没有掌声的清晨", "巷子里只有送货车和晾衣绳的影子，你走得很慢。", "精力 +2", "energy"),
  event("barcelona_programme", "barcelona", "无字节目单", "台阶上散落着昨夜的节目单，有一角没有印字。", "一角无字节目单", "souvenir"),
  event("barcelona_prop_door", "barcelona", "道具间的门", "剧场侧门开着，道具间的标签在灯下整整齐齐。", "隐藏地点线索", "hidden"),
  event("copenhagen_harbour_seat", "copenhagen", "台阶上的空位", "港湾台阶上正好空出一块位置，旁边的人挪了挪，给你让出看水的角度。", "精力 +2", "energy"),
  event("copenhagen_redline_card", "copenhagen", "红笔修改卡", "图书馆的展示柜旁放着空白修改卡，你写下了一条使用者意见。", "一张红笔修改卡", "souvenir"),
  event("copenhagen_archive_stairs", "copenhagen", "地下档案室的楼梯", "图书馆楼梯转角有一道向下的门，门牌写着档案室。", "隐藏地点线索", "hidden"),
  event("singapore_hawker_seat", "singapore_city", "不会挡风扇的边桌", "收桌阿姨指给你一张边桌，风正好吹过来。", "精力 +2", "energy"),
  event("singapore_leaf_photo", "singapore_city", "叶脉透光", "温室的灯穿过一片大叶子，你拍下了叶脉的纹路。", "一张叶脉透光照片", "souvenir"),
  event("singapore_nursery_path", "singapore_city", "苗圃的小路", "温室后方有一条小路，通向照料幼苗的苗圃。", "隐藏地点线索", "hidden"),
];

/** 十城全部场所/NPC/随机事件（纽约原数据 + 本文件九城）。 */
export const ALL_VENUES: readonly Venue[] = [...NEW_YORK_VENUES, ...CITY_VENUES];
export const ALL_NPCS: readonly Npc[] = [...NEW_YORK_NPCS, ...CITY_NPCS];
export const ALL_RANDOM_EVENTS: readonly RandomEvent[] = [...NEW_YORK_RANDOM_EVENTS, ...CITY_RANDOM_EVENTS];

export function venuesForCity(cityId: string): readonly Venue[] {
  return ALL_VENUES.filter((v) => v.cityId === cityId);
}
export function npcsForCity(cityId: string): readonly Npc[] {
  return ALL_NPCS.filter((n) => n.cityId === cityId);
}
export function eventsForCity(cityId: string): readonly RandomEvent[] {
  return ALL_RANDOM_EVENTS.filter((e) => e.cityId === cityId);
}
export function venueById(id: string): Venue | undefined {
  return ALL_VENUES.find((v) => v.id === id);
}
export function npcById(id: string): Npc | undefined {
  return ALL_NPCS.find((n) => n.id === id);
}
export function hiddenVenueForCity(cityId: string): Venue | undefined {
  return ALL_VENUES.find((v) => v.cityId === cityId && v.type === "hidden");
}
