import { describe, expect, it } from "vitest";
import { CHARACTER_LORE, getLore, LORE_FIELDS } from "../client/src/v3/codex/CharacterLore";
import { LEAD_IDS } from "../client/src/v3/codex/NineLeads";

describe("九位男主扩展人物设定（V4.0 新设计）", () => {
  it("九位男主各有一份 lore，且全部标记为 new-design", () => {
    expect(CHARACTER_LORE).toHaveLength(9);
    expect(CHARACTER_LORE.map((l) => l.id).sort()).toEqual([...LEAD_IDS].sort());
    expect(CHARACTER_LORE.every((l) => l.source === "new-design")).toBe(true);
  });

  it("经历、性格、语言风格、习惯、初遇、冲突、恋爱/离别结局、约会场景全部非空", () => {
    for (const l of CHARACTER_LORE) {
      for (const field of LORE_FIELDS) expect(l[field].length, `${l.id}.${field}`).toBeGreaterThan(8);
    }
  });

  it("九位不是同一人换名字：初遇、语言风格、恋爱结局互不相同", () => {
    for (const field of ["firstMeeting", "speechStyle", "loveEnding", "partingEnding", "conflict"] as const) {
      const values = CHARACTER_LORE.map((l) => l[field]);
      expect(new Set(values).size, field).toBe(9);
    }
  });

  it("与历史恢复字段正确关联", () => {
    expect(getLore("davis")?.firstMeeting).toContain("被记录");
    expect(getLore("minato")?.conflict).toContain("家族");
    expect(getLore("alonso")?.habits).toContain("戒指");
    expect(getLore("unknown")).toBeUndefined();
  });
});
