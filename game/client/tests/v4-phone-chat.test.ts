import { describe, expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { TIMELINE_PAIRS } from "../client/src/v3/codex/WorldAtlas";
import { mainEventId } from "../client/src/v3/systems/ChapterUnlock";
import { initialGameData, validateGameData, type GameData } from "../client/src/v4/SaveSystem";
import { phoneContact, replyToContact } from "../client/src/v4/PhoneChat";

function afterMeeting(leadId: string): GameData {
  const data = initialGameData();
  const day = Object.keys(TIMELINE_PAIRS).map(Number).find(d =>
    TIMELINE_PAIRS[d].some(([id, type]) => id === leadId && type === "M"))!;
  return { ...data, unlock: { ...data.unlock, currentDay: day, completedMain: [mainEventId(day, leadId, "M")] } };
}

describe("游戏内手机", () => {
  it("没有真实见面记录时不泄露消息或靠日期解锁", () => {
    const d = initialGameData();
    const late = { ...d, unlock: { ...d.unlock, currentDay: 20 } };
    expect(NINE_LEADS.every(l => phoneContact(late, l.id)?.history.length === 0)).toBe(true);
    expect(replyToContact(late, "davis", "engage")).toMatchObject({ ok: false, data: late });
    expect(phoneContact(late, "__proto__")).toBeNull();
  });

  it("戴维斯开场真实书店对话也可解锁", () => {
    const d = initialGameData();
    expect(phoneContact({ ...d, free: { ...d.free, npcTalks: ["davis_encounter"] } }, "davis")?.available).toBe(true);
  });

  it.each(NINE_LEADS.map(l => l.id))("联系人 %s 有专属消息，并可读回不会重复加成的会话", id => {
    const data = afterMeeting(id);
    const contact = phoneContact(data, id)!;
    expect(contact).toMatchObject({ available: true, canReply: true });
    expect(contact.history).toHaveLength(1);
    const changed = replyToContact(data, id, "engage");
    expect(changed.ok).toBe(true);
    const save = validateGameData(JSON.parse(JSON.stringify(changed.data)));
    expect(save.ok).toBe(true);
    expect(save.data.rel.leads[id].trust).toBe(2);
    const read = phoneContact(save.data, id)!;
    expect(read.canReply).toBe(false);
    expect(read.history.map(m => m.sender)).toEqual(["lead", "player", "lead"]);
    expect(read.history[1].text).toBe(contact.choices[0].text);
    expect(replyToContact(save.data, id, "engage")).toMatchObject({ ok: false, data: save.data });
  });

  it("尊重拒绝与暂停，仍保留完整对话，且结局后不开放新回复", () => {
    const data = afterMeeting("davis");
    const invalid = replyToContact(data, "davis", "unknown");
    expect(invalid).toMatchObject({ ok: false, data });
    const boundary = replyToContact(data, "davis", "boundary");
    expect(boundary.data.rel.leads.davis.trust).toBe(0);
    expect(phoneContact(boundary.data, "davis")?.history[2].text).toBe("明白。不发送，也不留作素材。");
    const ending = { ...data, rel: { ...data.rel, endingLocked: true } };
    expect(replyToContact(ending, "davis", "engage").ok).toBe(false);
  });
});
