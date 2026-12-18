/**
 * 九位男主扩展人物设定 —— V4.0 新设计（new-design，不是历史原有设定）
 *
 * 历史包只恢复了：姓名/年龄/国籍/城市/职业/routeTheme/keyFlags/themes M·C·B·D/routeLines。
 * 以下「经历、性格、语言风格、行为习惯、初遇、情感冲突、恋爱结局、离别结局」
 * 在历史资料中不存在，全部为 V4.0 原创补写，明确标记 source: "new-design"。
 * 写作原则：九位不得只是换名字的同一人——经历、说话方式、冲突类型与结局形态各不相同。
 */

import type { SourceTag } from "./NineLeads";

export interface CharacterLore {
  id: string;
  source: SourceTag;
  /** 人物经历（成年之后、旅程之前） */
  backstory: string;
  personality: string;
  /** 语言风格：句式、用词、回避方式 */
  speechStyle: string;
  habits: string;
  /** 初遇剧情（补足历史 themes.M 的场景） */
  firstMeeting: string;
  /** 情感冲突（补足历史 themes.C 的内核） */
  conflict: string;
  /** 恋爱结局文本（he） */
  loveEnding: string;
  /** 离别结局文本（be） */
  partingEnding: string;
  /** 专属约会副本的场景与互动 */
  dateScenario: string;
}

export const CHARACTER_LORE: readonly CharacterLore[] = [
  {
    id: "davis", source: "new-design",
    backstory: "二十多岁时拍过一部无人上映的社区影像，从此坚持「先征得同意，再按下录制」。他相信镜头能保存真话，也能替人编造不该承担的故事。",
    personality: "观察多于表达，习惯把判断留到素材剪完以后；对真诚极其敏感，对表演式的亲密反应冷淡。",
    speechStyle: "句子短，常以问题代替表态；回避承诺时会改谈工作细节。",
    habits: "思考时用指节轻敲相机背带；说不出口的话会先写进拍摄笔记。",
    firstMeeting: "时代广场的拍摄现场，他把镜头先转向自己，问你是否愿意被记录，而不是把你直接放进画面。",
    conflict: "一段真实素材牵涉第三人的隐私，剪辑权成为你们之间第一次真正的边界谈判。",
    loveEnding: "片尾字幕里没有你的名字，但最后一镜是两个人对着同一段素材沉默地笑——他把「不公开」也当成一种承诺。",
    partingEnding: "成片上映那晚他坐在最后一排，散场后只留下一句「谢谢你愿意被拍」，然后独自走进剪辑室。",
    dateScenario: "在 DUMBO 书店挑一本没有署名的影像集，轮流说出照片里最不愿被拍到的部分。",
  },
  {
    id: "noah", source: "new-design",
    backstory: "在一次山难后成为向导，长期把别人的安全排在自己之前；他把疲惫视为私人问题，习惯了递出援手却从不伸手求助。",
    personality: "可靠、慢热、少抱怨；真正放松时才会露出笨拙的幽默。",
    speechStyle: "陈述句多，给出具体指令；被关心时用「还好」两个字把话题关上。",
    habits: "每次进新场所先看出口与天气；会把别人的鞋带松了这件事记在心里。",
    firstMeeting: "救援演练结束后，他逐个确认每个人是否安全，最后才想起自己还没喝水。",
    conflict: "一次真实的召回让他想独自上山，你必须决定是尊重他的职责，还是要求他把求助说完整。",
    loveEnding: "返程计划的第一页写着「我需要你」，字迹很重。他终于把被接住和守护别人放进同一句话里。",
    partingEnding: "他把联络清单交给你就出发了，名单第一行留着空白——那是他第一次想写却没敢写的名字。",
    dateScenario: "在海堤雨棚下一起整理一份「谁也不许独自承担」的联络清单。",
  },
  {
    id: "luca", source: "new-design",
    backstory: "从街头鼓点里长大，靠即兴维持生活也靠它保护自己；舞台上的热烈和台下的安静几乎是两个人。",
    personality: "外放体贴，善于给陌生人留位置；对越界极其敏感，宁可打断气氛也不含糊带过。",
    speechStyle: "会把话说到一半等对方反应，常用「你说了算」收尾。",
    habits: "无意识在腿上打四拍；紧张时会去调不存在的鼓面。",
    firstMeeting: "广场鼓点里他为你在人群外侧留出一个不会被挤到的位置，然后才问你的名字。",
    conflict: "一场公开演出想把你写进表演，他等着你说出真实意愿，而不是替你答应。",
    loveEnding: "最后一次演出他把鼓留给你敲第一下，全场安静——那是他为「热烈也可以停下来」留下的证据。",
    partingEnding: "他送你一张四拍节奏卡，背面写着「你的速度」，演出结束就再没有出现在同一条街上。",
    dateScenario: "在没有观众的社区排练院落，用水桶打一段只属于两个人的节奏。",
  },
  {
    id: "minato", source: "new-design",
    backstory: "家族传承要求他戴上能乐面具、也要求他隐去自己的声音；他在重复了多年的同一出戏里，逐渐分不清哪一句是自己的。",
    personality: "内敛精准，情绪幅度极小；一旦决定偏离，就会异常坚定。",
    speechStyle: "话少、留白多，常用「嗯」表示已经听懂；拒绝时不解释理由。",
    habits: "开口前会把袖口理平；走过木地板时会下意识踩在没有声音的位置。",
    firstMeeting: "能舞台后的安静里，他让你听见面具之外的呼吸，而不是先介绍自己的家名。",
    conflict: "家族协议要求他继续沉默，一次排练给了他偏离的机会，也给了你两个人都承担后果的选择。",
    loveEnding: "最终演出他用自己的名字签下节目单，面具放在台口——没有戴，也没有摔。",
    partingEnding: "他照旧戴上面具谢幕，台下没有人知道那一场的独白换了词。",
    dateScenario: "在面具修复小店，一起把一道旧裂纹补好，但不把它藏掉。",
  },
  {
    id: "jaewon", source: "new-design",
    backstory: "从选手转到教练后，他把胜负翻译成战术语言，却始终没学会翻译失败；一次连败让他开始怀疑数字能否衡量人。",
    personality: "理性、好胜、复盘成瘾；在信任的人面前才会承认自己疼。",
    speechStyle: "习惯给出结论再补论据；情绪上来时会改用数据说法。",
    habits: "复盘时用笔尖点屏幕上的时间戳；输了会先把外设摆正再说别的。",
    firstMeeting: "他把比赛暂停在失败的一帧，没有急着找替罪羊，只问你看到了什么。",
    conflict: "连败与舆论逼近，他必须决定胜负是否等于人的价值，以及是否把你当成弱点推开。",
    loveEnding: "屏幕熄灭后他关掉比分系统，第一次说「今天不统计」，然后和你一起走出训练室。",
    partingEnding: "他留下完整复盘文档，把你的名字从战术板上一格格擦掉，动作很慢。",
    dateScenario: "在地下街机厅一台合作游戏前，故意不打训练局，只把另一支手柄递给你。",
  },
  {
    id: "elian", source: "new-design",
    backstory: "精密钟表匠，把可控当作礼貌；一枚始终调不准的表让他第一次承认，有些误差不是故障而是生活的样子。",
    personality: "冷峻克制，待人有礼但保持距离；越在意越会用行程表回避。",
    speechStyle: "精确、带时间点；说「稍等」时通常是在重新排序自己的情绪。",
    habits: "听人说话会看一眼表；把零件按尺寸排列，却留一个位置给不配套的那一枚。",
    firstMeeting: "工坊里一枚零件在你面前滑落，他没有先纠正误差，而是问你有没有看见它滚去哪里。",
    conflict: "计划被临时打乱，控制感出现裂缝——他需要决定要不要把不可控的时间写进共同生活。",
    loveEnding: "桌上那只未校准的表一直没修，你们靠它判断什么时候该出发，误差反而成了默契。",
    partingEnding: "他按时交付了最后一只表，附一张纸条：「此表走时准确，我们没有。」",
    dateScenario: "在周末零件市集挑一枚无法配套的齿轮，不纠正摊主的分类。",
  },
  {
    id: "conor", source: "new-design",
    backstory: "巡演多年、酒吧开了一间又关了一间，他把「随时可以走」当作自由，直到有人问他想回来的地方是哪里。",
    personality: "随性念旧，热闹里最安静的那个；用歌代替寒暄，但也因此常常说不清重点。",
    speechStyle: "句子带节奏感，习惯把回答押韵；认真时会突然不押韵，那才是真话。",
    habits: "想事情时拨吉他拨片；记得每位常客的酒，不记得自己的行程。",
    firstMeeting: "歌唱到一半停下，问你是否愿意听没有掌声的版本。",
    conflict: "续约与巡演同时到来，归处第一次变得具体，他需要区分「留下」和「被困住」。",
    loveEnding: "他亲口说完没有押韵的承诺，然后才拿起吉他——那一句终于没有旋律可以躲。",
    partingEnding: "酒吧照常营业，点唱单最后一首是他没唱过的歌，谁也不知道那是留给谁的。",
    dateScenario: "在二手唱片店找一张没有掌声的现场录音，两个人轮流说出不想被记住的一段。",
  },
  {
    id: "mikkel", source: "new-design",
    backstory: "以极简著称的建筑师，相信好的设计不留多余痕迹；直到有人在他的图上画了一把椅子，他才发现留白也可以被共同决定。",
    personality: "冷静克制，习惯把情感翻译成空间关系；放松时会露出很少见的幽默。",
    speechStyle: "条理清晰，先给结论再画图；不想回答时会说「这要再看看」。",
    habits: "谈话时无意识画方格；会把房间里的椅子转向不常用的角度。",
    firstMeeting: "他摊开极简路线图，在你的临时起意处留了一块空白，而不是画满。",
    conflict: "完美蓝图遇到现实修改，他必须接受共同决定会留下痕迹。",
    loveEnding: "最终图纸上有一块谁都改过的空白，标注写着「一起决定」而不是他的签名。",
    partingEnding: "他寄来第七版平面图，椅子仍朝向你当初随口说的方向，没有附一个字。",
    dateScenario: "在城市设计图书馆看被改过七次的失败方案，轮流指出最想改的那一笔。",
  },
  {
    id: "alonso", source: "new-design",
    backstory: "剧场演员与弗拉明戈舞者，习惯用面具和掌声确认自己被看见；真正难的是在没有观众的排练厅里仍然站得住。",
    personality: "骄傲、戏剧感强，姿态先于语言；对表演式的亲密有清醒的羞耻感。",
    speechStyle: "句子带舞台感，喜欢反问；真话出现时反而会压低声音。",
    habits: "紧张时转手上的戒指；谢幕后不会立刻摘下面具。",
    firstMeeting: "舞台灯熄灭后他没有立刻摘面具，你因此先听见了他的声音而不是表情。",
    conflict: "剧场想把你们的关系统一包装成宣传，他必须区分表演的爱与真实的靠近。",
    loveEnding: "不开灯，也没有观众，他把最后一句真话说完，然后留在原地。",
    partingEnding: "首演成功那晚他把花留在后台，没有送出去——那是他第一次没有把告别演成戏。",
    dateScenario: "在街区花摊挑一支不适合上镜的花，不猜要送给谁。",
  },
];

export const LORE_BY_ID: ReadonlyMap<string, CharacterLore> = new Map(CHARACTER_LORE.map((l) => [l.id, l]));
export function getLore(id: string): CharacterLore | undefined { return LORE_BY_ID.get(id); }

/** 与历史恢复字段组合成完整的角色档案视图。 */
export const LORE_FIELDS = ["backstory", "personality", "speechStyle", "habits", "firstMeeting", "conflict", "loveEnding", "partingEnding", "dateScenario"] as const;
