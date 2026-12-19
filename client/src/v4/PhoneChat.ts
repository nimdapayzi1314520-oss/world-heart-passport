import { getLead } from "../v3/codex/NineLeads";
import { phoneExtra, type PhoneStageScript } from "../v3/codex/scripts/index";
import { TIMELINE_PAIRS } from "../v3/codex/WorldAtlas";
import { mainEventId } from "../v3/systems/ChapterUnlock";
import { adjustRelation } from "../v3/systems/Relationship";
import type { GameData } from "./SaveSystem";

type ReplyId = "engage" | "boundary";
type Message = { sender: "lead" | "player"; text: string };
type ContactScript = { opener: string; engage: readonly [string, string]; boundary: readonly [string, string] };

// New scripted in-game conversations, inspired by the existing character profiles.
// Keep the IDs and text stable: old saves store the selected beat, not duplicated text.
const THREADS: Readonly<Record<string, ContactScript>> = {
  davis: {
    opener: "书店门口那张底片，我没放进片子。你想先看一眼吗？",
    engage: ["先发给我看。要不要放进片子，看完再决定。", "好。只发给你。你说可以，我才会剪进去。"],
    boundary: ["先别发。我想把那天留在记忆里。", "明白。不发送，也不留作素材。"],
  },
  noah: {
    opener: "山脚又起雾了。你到住处了吗？看到消息再回，不用边走边看。",
    engage: ["到了。明天如果风小，我想看看你提到的备用路线。", "好。出门前查云底，过了木桥再决定往不往上走。"],
    boundary: ["已经安全到了，今晚想休息，先不聊行程。", "收到。把鞋放暖一点的地方，今晚就这样。"],
  },
  luca: {
    opener: "我录了两小节鼓，第二小节故意空了一拍。你听见空的地方了吗？",
    engage: ["听见了。下一次我想试试在那一拍接上。", "那我给你留着。用手拍桌子也行，你说了算。"],
    boundary: ["今天听够热闹了，我想安静一会儿。", "好，空一拍就空一拍。我先把音量关小。"],
  },
  minato: {
    opener: "我把后台那盏灯留到最后才关。刚才有段安静，和演出里不一样。",
    engage: ["我也听见了。你愿意的话，下次我们再坐一会儿。", "嗯。椅子还在原来的地方。"],
    boundary: ["让我把那段安静带走吧，今天不用再说什么。", "嗯。"],
  },
  jaewon: {
    opener: "结论先说：复盘那一帧，我判断错了。暂停键按得太早，后面还有一个解法。",
    engage: ["把那一帧发我。我想先听你为什么会按暂停。", "好。先看当时能看到的信息，别拿事后的答案倒推。"],
    boundary: ["今天不做复盘了。你也可以先离开那一帧。", "同意。屏幕关了。等我有新结论再开。"],
  },
  elian: {
    opener: "17:42 找到了那枚零件。它停在地毯边缘，离工作台不到两步。",
    engage: ["我想听听它装回去以后是什么声音。", "稍等。让它走完一分钟，再录给你。"],
    boundary: ["找到了就好，别为我延长你的工作时间。", "好。今天的工序到此为止。"],
  },
  conor: {
    opener: "试着把那句歌词押了个韵。试了三次，还是觉得不押比较诚实。",
    engage: ["那就不押。哪天你愿意，唱那一句给我听。", "行。不是给酒吧那桌人唱的。是给你听的。"],
    boundary: ["这一句不用急着给别人听，包括我。", "好。我先把它留在口袋里。"],
  },
  mikkel: {
    opener: "结论：那张路线图可以再减掉一个箭头。河边那个岔口，我想留给你选。",
    engage: ["那就留白。我想到了河边再决定走哪条。", "可以。我只标回来的路，别的交给当天的风。"],
    boundary: ["今天不定下一段路线，空白先留着吧。", "没问题。路线图不用填满。"],
  },
  alonso: {
    opener: "谢幕后我把剧场灯关了。奇怪吧，那个时候反倒最不想演。",
    engage: ["那就不用演。你想说什么，我都可以先听。", "……我其实有点累。谢谢你没把这句也当成台词。"],
    boundary: ["今晚别给自己加演一场了。先好好休息吧。", "好。今晚的最后一句就到这儿。"],
  },
};

const beatPrefix = "phone-intro-v1:";
const FIRST_MEETING = new Map(Object.entries(TIMELINE_PAIRS).flatMap(([day, events]) =>
  events.filter(([, type]) => type === "M").map(([id]) => [id, mainEventId(Number(day), id, "M")] as const)
));
const CONFLICT_EVENT = new Map(Object.entries(TIMELINE_PAIRS).flatMap(([day, events]) =>
  events.filter(([, type]) => type === "C").map(([id]) => [id, mainEventId(Number(day), id, "C")] as const)
));

/**
 * 手机多轮（第 3 批 new-design）：初遇后（原有，id/文本不变）→
 * 汇合前（C 事件后）→ 锁线后（与他锁线走 locked，其余走 friend）。
 * 每阶段只回一次，engage 小额信任（初遇 +2 不变，后两轮 +1），不刷数值。
 */
interface PhoneStage {
  prefix: string;
  script: PhoneStageScript;
  unlocked: boolean;
  trust: number;
}

function phoneStages(data: GameData, leadId: string): PhoneStage[] {
  const extra = phoneExtra(leadId);
  const stages: PhoneStage[] = [{
    prefix: beatPrefix, script: THREADS[leadId], unlocked: true, trust: 2,
  }];
  if (extra) {
    const conflictId = CONFLICT_EVENT.get(leadId);
    stages.push({
      prefix: "phone-converge-v1:", script: extra.converge,
      unlocked: !!conflictId && data.unlock.completedMain.includes(conflictId), trust: 1,
    });
    stages.push({
      prefix: "phone-post-v1:",
      script: data.rel.lockedLeadId === leadId ? extra.locked : extra.friend,
      unlocked: data.rel.flags.includes("nine_day23_done"), trust: 1,
    });
  }
  return stages;
}

function stageReply(data: GameData, leadId: string, stage: PhoneStage): ReplyId | undefined {
  return (["engage", "boundary"] as const).find(id =>
    data.rel.leads[leadId]?.pivotalChoices.includes(stage.prefix + id)
  );
}

export interface PhoneContact {
  available: boolean;
  opened: boolean;
  canReply: boolean;
  history: readonly Message[];
  choices: readonly { id: ReplyId; text: string }[];
}

export function phoneContact(data: GameData, leadId: string): PhoneContact | null {
  const lead = getLead(leadId);
  const script = lead && THREADS[lead.id];
  if (!lead || !script) return null;
  const eventId = FIRST_MEETING.get(lead.id);
  const available = (!!eventId && data.unlock.completedMain.includes(eventId)) ||
    (lead.id === "davis" && data.free.npcTalks.includes("davis_encounter"));
  if (!available) return { available: false, opened: false, canReply: false, history: [], choices: [] };

  void script;
  const stages = phoneStages(data, lead.id).filter(s => s.unlocked);
  const history: Message[] = [];
  let opened = false;
  let current: PhoneStage | undefined;
  for (const stage of stages) {
    const selected = stageReply(data, lead.id, stage);
    history.push({ sender: "lead", text: stage.script.opener });
    if (selected) {
      opened = true;
      history.push({ sender: "player", text: stage.script[selected][0] }, { sender: "lead", text: stage.script[selected][1] });
    } else if (!current) {
      current = stage;
    }
  }
  const canReply = !!current && !data.rel.endingLocked;
  const choices = canReply && current
    ? (["engage", "boundary"] as const).map(id => ({ id, text: current!.script[id][0] }))
    : [];
  return { available, opened, canReply, history, choices };
}

export function replyToContact(data: GameData, leadId: string, choiceId: string): { ok: boolean; data: GameData; message: string } {
  const contact = phoneContact(data, leadId);
  if (!contact?.available) return { ok: false, data, message: "先在旅程中认识这位角色" };
  if (!contact.canReply) return { ok: false, data, message: "这段对话已结束" };
  const choice = contact.choices.find(c => c.id === choiceId);
  if (!choice) return { ok: false, data, message: "这条回复不存在" };
  const stage = phoneStages(data, leadId).find(s => s.unlocked && !stageReply(data, leadId, s));
  if (!stage) return { ok: false, data, message: "这段对话已结束" };
  const trust = choice.id === "engage" ? stage.trust : 0;
  const rel = adjustRelation(data.rel, leadId, {
    trust,
    pivotalChoice: stage.prefix + choice.id,
  });
  return { ok: true, data: { ...data, rel }, message: trust ? `已收到游戏内回复 · 信任 +${trust}` : "已收到游戏内回复" };
}
