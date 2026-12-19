/**
 * LeadFigure 精细化自审：逐人五官（-z 面）与设定小特征、发型/服装/配件
 * 差异、mesh 数预算（不翻倍）、走路膝肘关节与待机转头/眨眼、Person
 * 可选参数兼容、DEV_PROXY 诚实标记不回退。
 */
import { describe, expect, it } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { LEAD_FIGURE_PARAMS, createLeadFigure, createPersonFigure } from "../client/src/v4/LeadFigure";

const LEAD_IDS = Object.keys(LEAD_FIGURE_PARAMS);

function makeScene() {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const root = new TransformNode("figure-test-root", scene);
  return { engine, scene, root };
}

describe("男主五官与设定小特征", () => {
  it.each(LEAD_IDS)("%s：眼白/瞳孔/眉/鼻/嘴齐全且都在 -z 面，标记诚实", (id) => {
    const { engine, scene, root } = makeScene();
    const figure = createLeadFigure(scene, root, id, 0, 0)!;
    expect(figure.metadata).toMatchObject({ assetStatus: "DEV_PROXY_LEAD", formalAssetReady: false, leadId: id });
    for (const part of ["eye-white--1", "eye-white-1", "eye-iris--1", "eye-iris-1", "brow--1", "brow-1", "nose", "mouth", "mouth-corner--1", "mouth-corner-1"]) {
      const mesh = scene.getMeshByName(`lead-figure-${id}/${part}`);
      expect(mesh, `${id}/${part}`).toBeTruthy();
      expect(mesh!.position.z, `${id}/${part} 应在 -z 面`).toBeLessThan(0);
    }
    expect(scene.getMeshByName(`lead-figure-${id}/hair`)).toBeTruthy();
    scene.dispose(); engine.dispose();
  });

  it("设定小特征只出现在对应人物身上", () => {
    const { engine, scene, root } = makeScene();
    for (const id of LEAD_IDS) createLeadFigure(scene, root, id, 0, 0);
    const has = (id: string, part: string) => Boolean(scene.getMeshByName(`lead-figure-${id}/${part}`));
    expect(has("conor", "freckle-0")).toBe(true); // 雀斑明显
    expect(has("conor", "stubble")).toBe(true); // 胡茬不整
    expect(has("noah", "tan--1")).toBe(true); // 晒痕明显
    expect(has("luca", "smile-line--1")).toBe(true); // 笑纹深
    expect(has("elian", "cheekbone--1")).toBe(true); // 颧骨清晰
    expect(has("davis", "brow-ridge")).toBe(true); // 眉骨明显
    expect(has("mikkel", "jaw")).toBe(true); // 下颌平直
    expect(has("jaewon", "brow-peak--1")).toBe(true); // 眉峰清晰
    expect(has("alonso", "ring")).toBe(true); // 紧张时转戒指
    expect(has("mikkel", "hairline")).toBe(true); // 极短发发际线
    expect(has("conor", "hairline")).toBe(false); // 发型 switch 不穿透
    for (const id of LEAD_IDS.filter((i) => i !== "conor")) expect(has(id, "freckle-0"), id).toBe(false);
    scene.dispose(); engine.dispose();
  });

  it("眉形逐人不同：Alonso 眉最浓、Mikkel 眉最淡", () => {
    const { engine, scene, root } = makeScene();
    for (const id of LEAD_IDS) createLeadFigure(scene, root, id, 0, 0);
    const browThick = (id: string) =>
      scene.getMeshByName(`lead-figure-${id}/brow-1`)!.getBoundingInfo().boundingBox.extendSize.y * 2;
    expect(browThick("alonso")).toBeGreaterThan(browThick("davis"));
    expect(browThick("mikkel")).toBeLessThan(browThick("minato"));
    const browAngles = LEAD_IDS.map((id) => scene.getMeshByName(`lead-figure-${id}/brow-1`)!.rotation.z.toFixed(3));
    expect(new Set(browAngles).size).toBeGreaterThanOrEqual(7);
    scene.dispose(); engine.dispose();
  });

  it("眼镜镜圈朝 -z、耳机头梁立起（旧版 torus 朝向修正）", () => {
    const { engine, scene, root } = makeScene();
    createLeadFigure(scene, root, "mikkel", 0, 0);
    createLeadFigure(scene, root, "jaewon", 2, 0);
    expect(scene.getMeshByName("lead-figure-mikkel/glasses-1")!.rotation.x).toBeCloseTo(Math.PI / 2);
    expect(scene.getMeshByName("lead-figure-jaewon/headset-band")!.rotation.z).toBeCloseTo(Math.PI / 2);
    scene.dispose(); engine.dispose();
  });
});

describe("mesh 数预算与动画自然度", () => {
  it("每人 mesh 数受控（基线 27–31，不翻倍）", () => {
    const { engine, scene, root } = makeScene();
    const counts = LEAD_IDS.map((id) => createLeadFigure(scene, root, id, 0, 0)!.getChildMeshes().length);
    for (const [i, n] of counts.entries()) expect(n, LEAD_IDS[i]).toBeLessThanOrEqual(58);
    expect(counts.reduce((a, b) => a + b, 0) / counts.length).toBeLessThanOrEqual(53);
    expect(createPersonFigure(scene, root, { id: "player" }, 0, 0).getChildMeshes().length).toBeLessThanOrEqual(52);
    scene.dispose(); engine.dispose();
  });

  it("走路：膝弯曲、肘弯曲、身体起伏随相位变化", () => {
    const { engine, scene, root } = makeScene();
    const figure = createLeadFigure(scene, root, "davis", 0, 0)!;
    const shin = scene.getTransformNodeByName("lead-figure-davis/shin-pivot--1")!;
    const fore = scene.getTransformNodeByName("lead-figure-davis/fore-pivot-1")!;
    const body = scene.getTransformNodeByName("lead-figure-davis/body")!;
    const shinRange: number[] = [], bodyY: number[] = [];
    let foreMax = 0;
    for (let i = 0; i < 80; i++) {
      figure.metadata.animate(0.016, true, i * 0.3);
      shinRange.push(shin.rotation.x); bodyY.push(body.position.y);
      foreMax = Math.max(foreMax, fore.rotation.x);
    }
    expect(Math.max(...shinRange) - Math.min(...shinRange)).toBeGreaterThan(0.3); // 膝有屈伸
    expect(Math.min(...shinRange)).toBeLessThan(-0.3); // 向后弯（不是反关节）
    expect(foreMax).toBeGreaterThan(0.15); // 肘弯曲
    expect(Math.max(...bodyY) - Math.min(...bodyY)).toBeGreaterThan(0.01); // 起伏
    scene.dispose(); engine.dispose();
  });

  it("待机：偶尔转头 + 眨眼（确定性驱动）", () => {
    const { engine, scene, root } = makeScene();
    const figure = createLeadFigure(scene, root, "conor", 0, 0)!;
    const head = scene.getTransformNodeByName("lead-figure-conor/head-pivot")!;
    const eye = scene.getMeshByName("lead-figure-conor/eye-white-1")!;
    const yaws: number[] = [];
    let eyeMin = Infinity;
    for (let i = 0; i < 300; i++) {
      figure.metadata.animate(0.1, false, 0);
      yaws.push(head.rotation.y);
      eyeMin = Math.min(eyeMin, eye.scaling.y);
    }
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeGreaterThan(0.3); // 左右张望
    expect(eyeMin).toBeLessThan(0.35); // 眨眼时眼睑压下
    scene.dispose(); engine.dispose();
  });
});

describe("PersonFigureOptions 兼容", () => {
  it("默认行为不变；新增可选字段可覆盖肤色/发型等", () => {
    const { engine, scene, root } = makeScene();
    const plain = createPersonFigure(scene, root, { id: "player", coat: "#D95D39" }, 0, 0);
    expect(plain.metadata).toMatchObject({ assetStatus: "DEV_PROXY_PERSON", formalAssetReady: false });
    expect(scene.getMeshByName("person-figure-player/eye-white-1")).toBeTruthy(); // 基础五官
    const custom = createPersonFigure(scene, root, {
      id: "npc-custom", skin: "#8A5A3B", shirt: "#274069", trousers: "#111111", shoe: "#222222", hairStyle: "long",
    }, 2, 0);
    expect(custom.metadata.formalAssetReady).toBe(false);
    expect(scene.getMeshByName("person-figure-npc-custom/hair-long")).toBeTruthy();
    const headMat = scene.getMeshByName("person-figure-npc-custom/head")!.material as { diffuseColor: { toHexString(): string } };
    expect(headMat.diffuseColor.toHexString()).toBe("#8A5A3B");
    expect(createLeadFigure(scene, root, "unknown-lead", 0, 0)).toBeUndefined();
    scene.dispose(); engine.dispose();
  });
});
