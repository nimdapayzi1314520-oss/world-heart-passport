import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import {
  PORTRAIT_EXPRESSIONS, cueForLateChoiceKind, hasSurpriseMarker,
  leadIdFromLines, leadIdFromSpeaker, leadLinesText, resolvePortraitExpression,
} from "../client/src/v4/PortraitExpression";
import { PORTRAIT_LOW_RES_LEADS, PORTRAITS, portraitUrl } from "../client/src/v4/Portraits";

/** 九位男主立绘表情（0.14.0-portraits）：映射纯函数 + 资产完整性。 */
describe("portrait expression mapping", () => {
  it("默认 calm；positive 微笑、好感≥45 脸红", () => {
    expect(resolvePortraitExpression()).toBe("calm");
    expect(resolvePortraitExpression({ quality: "positive", affinity: 0 })).toBe("smile");
    expect(resolvePortraitExpression({ quality: "positive", affinity: 44 })).toBe("smile");
    expect(resolvePortraitExpression({ quality: "positive", affinity: 45 })).toBe("blush");
  });

  it("steady 好感≥24 微笑否则平静；distant 认真；告别疲惫", () => {
    expect(resolvePortraitExpression({ quality: "steady", affinity: 23 })).toBe("calm");
    expect(resolvePortraitExpression({ quality: "steady", affinity: 24 })).toBe("smile");
    expect(resolvePortraitExpression({ quality: "distant", affinity: 99 })).toBe("serious");
    expect(resolvePortraitExpression({ farewell: true, quality: "positive", affinity: 99 })).toBe("tired");
  });

  it("惊讶语气标记 → surprised，普通感叹不算；显式 emotion 最高优先", () => {
    expect(resolvePortraitExpression({ text: "他愣住了，半天没说话。" })).toBe("surprised");
    expect(resolvePortraitExpression({ text: "真的吗？！你确定？" })).toBe("surprised");
    expect(resolvePortraitExpression({ quality: "positive", text: "太好了！" })).toBe("smile");
    expect(hasSurpriseMarker("好感 +6")).toBe(false);
    expect(resolvePortraitExpression({ emotion: "serious", farewell: true, text: "愣住" })).toBe("serious");
  });

  it("锁线/路线/终局 kind 归一；独行类无立绘线索", () => {
    expect(cueForLateChoiceKind("lock_d_clear")).toEqual({ quality: "positive" });
    expect(cueForLateChoiceKind("lock_d_steady")).toEqual({ quality: "steady" });
    expect(cueForLateChoiceKind("route_pause")).toEqual({ quality: "distant" });
    expect(cueForLateChoiceKind("final_part")).toEqual({ farewell: true });
    expect(cueForLateChoiceKind("final_self")).toEqual({ farewell: true });
    expect(cueForLateChoiceKind("lock_single")).toBeNull();
    expect(cueForLateChoiceKind("route_single_record")).toBeNull();
  });

  it("说话人识别：中文名/英文名/复合名/id 认男主，旁白/玩家/管家不认", () => {
    expect(leadIdFromSpeaker("戴维斯")).toBe("davis");
    expect(leadIdFromSpeaker("Davis")).toBe("davis");
    expect(leadIdFromSpeaker("Davis / 戴维斯")).toBe("davis");
    expect(leadIdFromSpeaker("藤原凑")).toBe("minato");
    expect(leadIdFromSpeaker("luca")).toBe("luca");
    expect(leadIdFromSpeaker("旁白")).toBeNull();
    expect(leadIdFromSpeaker("你")).toBeNull();
    expect(leadIdFromSpeaker("管家")).toBeNull();
    expect(leadIdFromSpeaker("世界心动护照")).toBeNull();
    expect(leadIdFromSpeaker(undefined)).toBeNull();
  });

  it("对白组取最后一位男主说话人，台词只拼他自己的", () => {
    const lines = [
      { speaker: "旁白", text: "海风很凉。" },
      { speaker: "诺亚", text: "先把外套穿上。" },
      { speaker: "你", text: "好。" },
    ];
    expect(leadIdFromLines(lines)).toBe("noah");
    expect(leadLinesText(lines, "noah")).toBe("先把外套穿上。");
    expect(leadIdFromLines([{ speaker: "旁白", text: "……" }])).toBeNull();
  });
});

describe("portrait assets", () => {
  it("九位男主 × 六表情资产齐全且体积受控（总量 < 3MB）", () => {
    const dir = [
      join(process.cwd(), "client/src/v4/assets-portraits"),
      join(process.cwd(), "src/v4/assets-portraits"),
    ].find((d) => existsSync(d)) ?? join(process.cwd(), "client/src/v4/assets-portraits");
    let total = 0;
    for (const lead of NINE_LEADS) {
      for (const expr of PORTRAIT_EXPRESSIONS) {
        const file = join(dir, `${lead.id}-${expr}.webp`);
        expect(existsSync(file), `${lead.id}-${expr}.webp 缺失`).toBe(true);
        const size = statSync(file).size;
        expect(size).toBeGreaterThan(1024);
        total += size;
        expect(portraitUrl(lead.id, expr)).toBeTruthy();
      }
    }
    expect(total).toBeLessThan(3 * 1024 * 1024);
    expect(Object.keys(PORTRAITS).sort()).toEqual(NINE_LEADS.map((l) => l.id).sort());
  });

  it("luca 低清标注在册；未知男主无立绘", () => {
    expect(PORTRAIT_LOW_RES_LEADS).toContain("luca");
    expect(portraitUrl("butler", "calm")).toBeUndefined();
    expect(portraitUrl(null, "calm")).toBeUndefined();
  });
});
