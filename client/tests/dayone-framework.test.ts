import { describe, expect, it } from "vitest";
import {
  ARRIVAL_CG_PANELS, BUTLER_CG_PANELS, DEPARTURE_VEHICLES,
  FRAMEWORK_MARKER, OPENING_ORDER, nextOpeningStage,
} from "../client/src/v4/Opening";
import { GAME_VERSION } from "../client/src/v4/Version";

/** 大框架返工：开场顺序对齐 Day One 锁定合同（M31_LOCKED_OPENING_README）。 */
describe("dayone framework opening", () => {
  it("开场顺序：护照标题→出发页→管家CG→创建旅行者→抵达CG→3D世界", () => {
    expect(OPENING_ORDER).toEqual(["title", "departure", "butler_cg", "creator", "arrival_cg", "world"]);
    expect(nextOpeningStage("title")).toBe("departure");
    expect(nextOpeningStage("butler_cg")).toBe("creator");
    expect(nextOpeningStage("arrival_cg")).toBe("world");
    expect(nextOpeningStage("world")).toBe("world");
  });

  it("出发页三交通与原版一致，CG 分镜非空", () => {
    expect(DEPARTURE_VEHICLES.map((v) => v.label)).toEqual(["客机", "邮轮", "高铁"]);
    for (const panels of [BUTLER_CG_PANELS, ARRIVAL_CG_PANELS]) {
      expect(panels.length).toBeGreaterThanOrEqual(2);
      for (const p of panels) {
        expect(p.title.length).toBeGreaterThan(0);
        expect(p.lines.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("框架标记与版本", () => {
    expect(FRAMEWORK_MARKER).toBe("dayone-framework");
    expect(GAME_VERSION).toContain("dayone-framework");
  });
});
