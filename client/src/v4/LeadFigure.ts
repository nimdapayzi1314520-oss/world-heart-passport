/**
 * 九位男主程序化开发代理（DEV_PROXY_LEAD）—— V4.0 新设计（第 4 批）
 *
 * 此前十城 3D 缩景里没有任何人物：八位男主无模型，Davis 只有纽约
 * Day1 的硬编码代理。本文件按 NineLeads.visual.newDesign（new-design
 * 占位设定，visual.status 仍为 missing）把文字设定翻译成逐人参数：
 * 身高/肩宽/躯干粗细（剪影）、肤色、发色与发型剪影、服装主色、
 * 职业配件、站姿。九人站在各自城市的偶遇地点旁，灰盒距离下可辨认。
 *
 * 诚实标注：这是程序化几何代理，不是正式蒙皮/正式美术，
 * formalAssetReady 恒为 false；五官细节（眉骨/雀斑等）球头做不出来，
 * 不硬做，留给正式模型。参数表不写回 NineLeads，不冒充 restored。
 */

import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

export type HairStyle = "messy" | "windswept" | "curly" | "neat" | "fringe" | "grey_neat" | "wavy" | "buzz" | "slicked";
export type LeadAccessory = "camera" | "rescue_vest" | "bracelet" | "mask" | "headset" | "watch" | "guitar" | "glasses" | "flower";

export interface LeadFigureParams {
  leadId: string;
  /** 总高（米，含头顶） */
  height: number;
  /** 肩宽：手臂中心距中心线的距离 */
  shoulder: number;
  /** 躯干直径 */
  torso: number;
  skin: string;
  hairColor: string;
  hairStyle: HairStyle;
  coat: string;
  shirt: string;
  trousers: string;
  accessory: LeadAccessory;
  /** 躯干前倾（弧度，Conor 略驼） */
  tilt: number;
  source: "new-design";
  assetStatus: "DEV_PROXY_LEAD";
}

/** 逐人参数：由 visual.newDesign 的体型/发型/服装文字翻译（new-design）。 */
export const LEAD_FIGURE_PARAMS: Readonly<Record<string, LeadFigureParams>> = {
  // 修长结实、深棕乱发、深色工装外套 + 相机
  davis: { leadId: "davis", height: 1.84, shoulder: 0.34, torso: 0.50, skin: "#AD7D68", hairColor: "#33261F", hairStyle: "messy", coat: "#2B3B45", shirt: "#5B2832", trousers: "#23272E", accessory: "camera", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 宽肩厚背、浅棕风吹发、防水冲锋衣（橙色救援背心面）
  noah: { leadId: "noah", height: 1.88, shoulder: 0.40, torso: 0.58, skin: "#C08A66", hairColor: "#8A6A4A", hairStyle: "windswept", coat: "#31556B", shirt: "#D96C33", trousers: "#2E3A3F", accessory: "rescue_vest", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 精瘦灵活、卷曲黑发、印花短袖（亮色）+ 手链，肤色偏暖
  luca: { leadId: "luca", height: 1.76, shoulder: 0.30, torso: 0.44, skin: "#A66A48", hairColor: "#1E1712", hairStyle: "curly", coat: "#E8A13C", shirt: "#3E7C59", trousers: "#E4DCC8", accessory: "bracelet", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 清瘦挺拔、整齐黑发后颈略长、深色作务衣 + 手持面具
  minato: { leadId: "minato", height: 1.80, shoulder: 0.29, torso: 0.42, skin: "#D9B08F", hairColor: "#191B1F", hairStyle: "neat", coat: "#33383F", shirt: "#8C8F94", trousers: "#26282C", accessory: "mask", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 匀称偏瘦、染浅棕齐刘海、队服外套 + 耳机，皮肤冷白
  jaewon: { leadId: "jaewon", height: 1.78, shoulder: 0.31, torso: 0.45, skin: "#E3BFA4", hairColor: "#A67C52", hairStyle: "fringe", coat: "#274069", shirt: "#E8E9EC", trousers: "#1E2430", accessory: "headset", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 中等偏瘦、深灰一丝不苟、高领毛衣 + 腕表
  elian: { leadId: "elian", height: 1.82, shoulder: 0.30, torso: 0.44, skin: "#D3A583", hairColor: "#4A4D52", hairStyle: "grey_neat", coat: "#3C4148", shirt: "#6B1F2A", trousers: "#2A2C30", accessory: "watch", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 精瘦略驼、微卷红棕发胡茬、粗针织开衫 + 吉他
  conor: { leadId: "conor", height: 1.77, shoulder: 0.30, torso: 0.44, skin: "#DCA987", hairColor: "#8A4A2B", hairStyle: "wavy", coat: "#7A5C43", shirt: "#CFC4B0", trousers: "#3A332C", accessory: "guitar", tilt: 0.07, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 高挑清瘦、极短浅金发、单色高领廓形大衣 + 细框眼镜
  mikkel: { leadId: "mikkel", height: 1.92, shoulder: 0.32, torso: 0.45, skin: "#E0B696", hairColor: "#C9A96A", hairStyle: "buzz", coat: "#4E5A5E", shirt: "#22262A", trousers: "#33373B", accessory: "glasses", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
  // 舞者体型腰背有力、后梳黑发、修身衬衫 + 花
  alonso: { leadId: "alonso", height: 1.83, shoulder: 0.33, torso: 0.46, skin: "#B57E5C", hairColor: "#17130F", hairStyle: "slicked", coat: "#E9E2D4", shirt: "#7A2436", trousers: "#232326", accessory: "flower", tilt: 0, source: "new-design", assetStatus: "DEV_PROXY_LEAD" },
};


/** 人物动画句柄：dt 秒、moving 是否在走、phase 走路相位（弧度，调用方累加）。 */
export type FigureAnimate = (dt: number, moving: boolean, phase: number) => void;

interface FigureSpec {
  height: number; shoulder: number; torso: number;
  skin: string; hairColor: string; coat: string; shirt: string;
  trousers: string; shoe: string; tilt: number;
}

/** 装饰回调可用的锚点（body 局部坐标，原点在髋部）与建模小工具。 */
interface FigureApi {
  mat(id: string, hex: string): StandardMaterial;
  box(parent: TransformNode, id: string, x: number, y: number, z: number, w: number, h: number, d: number, m: StandardMaterial, rotZ?: number): void;
  cyl(parent: TransformNode, id: string, x: number, y: number, z: number, height: number, diameter: number, m: StandardMaterial, rot?: [number, number, number]): void;
  sphere(parent: TransformNode, id: string, x: number, y: number, z: number, diameter: number, m: StandardMaterial, scale?: [number, number, number]): void;
  torus(parent: TransformNode, id: string, x: number, y: number, z: number, diameter: number, thickness: number, m: StandardMaterial, rotY?: number): void;
  body: TransformNode;
  headPivot: TransformNode;
  /** side: -1 左 / +1 右；手在 pivot 局部 (0,-armLen,0) 附近 */
  armPivot(side: -1 | 1): TransformNode;
  armLen: number;
  torsoH: number; headD: number; shoulder: number; torso: number;
  /** 头心在 headPivot 局部坐标的 y */
  headLocalY: number;
  mats: { skin: StandardMaterial; hair: StandardMaterial; coat: StandardMaterial; shirt: StandardMaterial; dark: StandardMaterial; accent: StandardMaterial };
}

/**
 * 通用人物骨架：腿以髋为轴、臂以肩为轴、头以颈为轴，上身挂在 body 节点上
 * （原点在髋部，起伏/前倾不带动脚）。脸朝 -z，朝向由调用方 rotation.y 控制。
 */
function buildFigure(scene: Scene, parent: TransformNode, key: string, spec: FigureSpec, x: number, z: number,
  decorate: (api: FigureApi) => void): TransformNode {
  const root = new TransformNode(key, scene);
  root.parent = parent;
  root.position.set(x, 0, z);
  const materials: StandardMaterial[] = [];
  const mat = (id: string, hex: string) => {
    const m = new StandardMaterial(`${key}/${id}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.06, 0.06, 0.06);
    materials.push(m);
    return m;
  };
  const mats = {
    skin: mat("skin", spec.skin), hair: mat("hair", spec.hairColor), coat: mat("coat", spec.coat),
    shirt: mat("shirt", spec.shirt), dark: mat("dark", "#1C1F24"), accent: mat("accent", "#C8A46B"),
  };
  const trousers = mat("trousers", spec.trousers);
  const shoe = mat("shoe", spec.shoe);
  const box: FigureApi["box"] = (p, id, px, py, pz, w, h, d, m, rotZ = 0) => {
    const o = MeshBuilder.CreateBox(`${key}/${id}`, { width: w, height: h, depth: d }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = p; o.isPickable = false;
    if (rotZ) o.rotation.z = rotZ;
  };
  const cyl: FigureApi["cyl"] = (p, id, px, py, pz, height, diameter, m, rot) => {
    const o = MeshBuilder.CreateCylinder(`${key}/${id}`, { height, diameter, tessellation: 10 }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = p; o.isPickable = false;
    if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
  };
  const sphere: FigureApi["sphere"] = (p, id, px, py, pz, diameter, m, scale) => {
    const o = MeshBuilder.CreateSphere(`${key}/${id}`, { diameter, segments: 10 }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = p; o.isPickable = false;
    if (scale) o.scaling.set(scale[0], scale[1], scale[2]);
  };
  const torus: FigureApi["torus"] = (p, id, px, py, z2, diameter, thickness, m, rotY = 0) => {
    const o = MeshBuilder.CreateTorus(`${key}/${id}`, { diameter, thickness, tessellation: 18 }, scene);
    o.position.set(px, py, z2); o.material = m; o.parent = p; o.isPickable = false;
    if (rotY) o.rotation.y = rotY;
  };

  const h = spec.height;
  const legH = h * 0.46, torsoH = h * 0.34, headD = h * 0.125;
  const hipY = legH;
  const armLen = torsoH * 1.04;
  // 腿（髋枢轴，挂 root：身体起伏时脚不离地）
  const legPivots: TransformNode[] = [];
  for (const side of [-1, 1] as const) {
    const pivot = new TransformNode(`${key}/leg-pivot-${side}`, scene);
    pivot.parent = root;
    pivot.position.set(side * spec.shoulder * 0.42, hipY, 0);
    cyl(pivot, `leg-${side}`, 0, -legH / 2, 0, legH, spec.torso * 0.34, trousers);
    box(pivot, `shoe-${side}`, 0, -legH + 0.05, -0.055, 0.13, 0.10, 0.30, shoe);
    box(pivot, `shoe-sole-${side}`, 0, -legH + 0.015, -0.055, 0.14, 0.03, 0.32, mats.shirt);
    legPivots.push(pivot);
  }
  // 上身（原点在髋部）
  const body = new TransformNode(`${key}/body`, scene);
  body.parent = root;
  body.position.set(0, hipY, 0);
  cyl(body, "torso", 0, torsoH / 2, 0, torsoH, spec.torso, mats.coat);
  // 衣摆盖住髋部接缝，起伏/摆腿时不露空
  cyl(body, "coat-hem", 0, -0.05, 0, 0.22, spec.torso * 1.04, mats.coat);
  box(body, "shirt-panel", 0, torsoH * 0.55, -spec.torso * 0.46, spec.torso * 0.44, torsoH * 0.72, 0.04, mats.shirt);
  box(body, "belt", 0, torsoH * 0.10, -spec.torso * 0.47, spec.torso * 0.52, 0.055, 0.03, mats.dark);
  // 手臂（肩枢轴）
  const armPivots = new Map<number, TransformNode>();
  for (const side of [-1, 1] as const) {
    const pivot = new TransformNode(`${key}/arm-pivot-${side}`, scene);
    pivot.parent = body;
    pivot.position.set(side * spec.shoulder, torsoH - 0.05, 0);
    sphere(pivot, `shoulder-pad-${side}`, 0, 0, 0, spec.torso * 0.34, mats.coat);
    cyl(pivot, `arm-${side}`, 0, -armLen / 2, 0, armLen, spec.torso * 0.27, mats.coat);
    cyl(pivot, `cuff-${side}`, 0, -armLen + 0.05, 0, 0.09, spec.torso * 0.30, mats.shirt);
    sphere(pivot, `hand-${side}`, 0, -armLen - 0.03, -0.01, 0.11, mats.skin);
    armPivots.set(side, pivot);
  }
  // 头（颈枢轴）
  const headPivot = new TransformNode(`${key}/head-pivot`, scene);
  headPivot.parent = body;
  headPivot.position.set(0, torsoH + 0.02, 0);
  const headLocalY = headD * 0.60;
  cyl(headPivot, "neck", 0, 0.01, 0, 0.12, headD * 0.42, mats.skin);
  sphere(headPivot, "head", 0, headLocalY, 0, headD, mats.skin, [0.94, 1.04, 0.98]);
  for (const side of [-1, 1] as const) {
    sphere(headPivot, `eye-${side}`, side * headD * 0.18, headLocalY + headD * 0.04, -headD * 0.455, 0.032, mats.dark);
    sphere(headPivot, `ear-${side}`, side * headD * 0.47, headLocalY, 0, 0.05, mats.skin);
  }
  sphere(headPivot, "nose", 0, headLocalY - headD * 0.08, -headD * 0.50, 0.035, mats.skin);

  decorate({
    mat, box, cyl, sphere, torus, body, headPivot,
    armPivot: (side) => armPivots.get(side)!,
    armLen, torsoH, headD, shoulder: spec.shoulder, torso: spec.torso, headLocalY, mats,
  });

  // 动画：走路摆臂摆腿（臂腿反相）+ 身体起伏前倾；待机呼吸 + 轻微张望。
  // amp 平滑过渡，避免走/停瞬间姿势跳变。phase 由调用方按步速累加（弧度）。
  let amp = 0;
  let clock = (key.length % 7) * 0.9;
  const animate: FigureAnimate = (dt, moving, phase) => {
    const step = Math.max(0, Math.min(dt, 0.1));
    clock += step;
    amp += ((moving ? 1 : 0) - amp) * Math.min(1, step * 7);
    const swing = Math.sin(phase);
    const idle = 1 - amp;
    legPivots[0].rotation.x = swing * 0.62 * amp;
    legPivots[1].rotation.x = -swing * 0.62 * amp;
    const armL = armPivots.get(-1)!, armR = armPivots.get(1)!;
    armL.rotation.x = -swing * 0.52 * amp + Math.sin(clock * 1.7) * 0.035 * idle;
    armR.rotation.x = swing * 0.52 * amp + Math.sin(clock * 1.7 + 0.6) * 0.035 * idle;
    armL.rotation.z = -0.10 - amp * 0.03;
    armR.rotation.z = 0.10 + amp * 0.03;
    body.position.y = hipY + amp * (1 - Math.cos(phase * 2)) * 0.026 + idle * Math.sin(clock * 1.8) * 0.008;
    body.rotation.x = spec.tilt + amp * 0.07;
    body.rotation.z = swing * 0.035 * amp;
    body.rotation.y = swing * 0.06 * amp;
    headPivot.rotation.x = -amp * 0.05 + Math.sin(clock * 0.9) * 0.025 * idle;
    headPivot.rotation.y = Math.sin(clock * 0.5 + clock * 0.13) * 0.14 * idle;
  };
  animate(0, false, 0);
  root.metadata = { ...(root.metadata ?? {}), animate };
  root.onDisposeObservable.add(() => materials.forEach((m) => m.dispose()));
  return root;
}

/**
 * 在场景中生成一位男主的程序化代理，站在 (x,z)，面朝 -z（出生点方向）。
 * 返回根节点；metadata.animate 驱动走路/待机，朝向由调用方 rotation.y 控制。
 * 调用方负责碰撞块与 dispose（挂在父节点下随其释放，材质随根节点释放）。
 */
export function createLeadFigure(scene: Scene, parent: TransformNode, leadId: string, x: number, z: number): TransformNode | undefined {
  const p = LEAD_FIGURE_PARAMS[leadId];
  if (!p) return undefined;
  const root = buildFigure(scene, parent, `lead-figure-${leadId}`, {
    height: p.height, shoulder: p.shoulder, torso: p.torso, skin: p.skin, hairColor: p.hairColor,
    coat: p.coat, shirt: p.shirt, trousers: p.trousers, shoe: "#1C1F24", tilt: p.tilt,
  }, x, z, (api) => {
    const { box, cyl, sphere, torus, body, headPivot, headLocalY, headD, torsoH, torso, shoulder, armLen, mats } = api;
    const hairY = headLocalY + headD * 0.30;
    // 发型剪影
    switch (p.hairStyle) {
      case "messy": sphere(headPivot, "hair", 0.02, hairY, 0.03, headD * 1.02, mats.hair, [1, 0.82, 1]); sphere(headPivot, "hair-tuft", -0.05, hairY + 0.05, -0.03, headD * 0.5, mats.hair); break;
      case "windswept": sphere(headPivot, "hair", 0.04, hairY, 0.02, headD * 1.04, mats.hair, [1.18, 0.78, 1]); break;
      case "curly":
        sphere(headPivot, "hair", 0, hairY, 0.02, headD * 1.06, mats.hair, [1.05, 0.9, 1.05]);
        for (const dx of [-0.08, 0, 0.08]) sphere(headPivot, `curl-${dx}`, dx, hairY + headD * 0.34, -0.02, headD * 0.42, mats.hair);
        break;
      case "neat": sphere(headPivot, "hair", 0, hairY, 0.04, headD * 1.0, mats.hair, [0.98, 0.8, 1.02]); box(headPivot, "hair-back", 0, headLocalY - headD * 0.18, headD * 0.42, headD * 0.8, headD * 0.62, 0.05, mats.hair); break;
      case "fringe": sphere(headPivot, "hair", 0, hairY, 0.02, headD * 1.02, mats.hair, [1, 0.84, 1]); box(headPivot, "fringe", 0, headLocalY + headD * 0.30, -headD * 0.44, headD * 0.86, headD * 0.30, 0.045, mats.hair); break;
      case "grey_neat": sphere(headPivot, "hair", 0, hairY + 0.01, 0.03, headD * 0.99, mats.hair, [0.97, 0.76, 1]); break;
      case "wavy":
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.05, mats.hair, [1.06, 0.88, 1.04]);
        sphere(headPivot, "beard", 0, headLocalY - headD * 0.34, -headD * 0.30, headD * 0.72, mats.hair, [0.92, 0.62, 0.7]);
        break;
      case "buzz": sphere(headPivot, "hair", 0, hairY + headD * 0.10, 0.01, headD * 1.01, mats.hair, [0.99, 0.62, 0.99]); break;
      case "slicked": sphere(headPivot, "hair", 0, hairY + 0.02, 0.06, headD * 1.0, mats.hair, [0.96, 0.72, 1.08]); break;
    }
    // 职业配件（手持类挂手臂枢轴，走路时随摆臂）
    const handR = api.armPivot(1), handL = api.armPivot(-1);
    switch (p.accessory) {
      case "camera":
        box(body, "camera", shoulder + 0.02, torsoH * 0.62, -torso * 0.42, 0.30, 0.19, 0.20, mats.dark);
        cyl(body, "lens", shoulder + 0.02, torsoH * 0.62, -torso * 0.42 - 0.14, 0.12, 0.13, mats.dark, [Math.PI / 2, 0, 0]);
        box(body, "camera-strap", shoulder * 0.45, torsoH * 0.86, -torso * 0.40, 0.045, torsoH * 0.55, 0.02, mats.dark, 0.5);
        break;
      case "rescue_vest":
        box(body, "vest", 0, torsoH * 0.52, -torso * 0.50, torso * 0.78, torsoH * 0.66, 0.035, mats.shirt);
        box(body, "vest-stripe", 0, torsoH * 0.40, -torso * 0.525, torso * 0.78, 0.05, 0.02, mats.accent);
        break;
      case "bracelet":
        torus(handR, "bracelet", 0, -armLen + 0.10, 0, 0.13, 0.028, mats.accent);
        cyl(handL, "drumstick", 0, -armLen - 0.02, -0.10, 0.34, 0.03, mats.accent, [0.7, 0, 0.3]);
        break;
      case "mask":
        sphere(handR, "mask", 0.02, -armLen - 0.02, -0.12, 0.24, api.mat("mask-paper", "#E8DCC4"), [0.72, 1, 0.42]);
        break;
      case "headset":
        torus(headPivot, "headset-band", 0, headLocalY + headD * 0.08, 0, headD * 1.12, 0.03, mats.dark, Math.PI / 2);
        for (const side of [-1, 1] as const) cyl(headPivot, `earcup-${side}`, side * headD * 0.54, headLocalY, 0, 0.05, 0.11, mats.dark, [0, 0, Math.PI / 2]);
        break;
      case "watch":
        cyl(handL, "watch", 0, -armLen + 0.10, 0, 0.05, 0.12, mats.dark);
        break;
      case "guitar":
        box(body, "guitar-body", 0.10, torsoH * 0.34, -torso * 0.52, 0.42, 0.52, 0.11, api.mat("guitar-wood", "#9A6A42"), 0.5);
        box(body, "guitar-neck", -0.22, torsoH * 0.82, -torso * 0.52, 0.07, 0.62, 0.05, mats.dark, 0.5);
        break;
      case "glasses":
        for (const side of [-1, 1] as const) torus(headPivot, `glasses-${side}`, side * headD * 0.19, headLocalY + headD * 0.04, -headD * 0.50, 0.085, 0.012, mats.dark);
        break;
      case "flower":
        cyl(handR, "flower-stem", 0, -armLen + 0.02, -0.10, 0.30, 0.025, api.mat("stem", "#3E7C59"), [0.4, 0, -0.2]);
        sphere(handR, "flower-head", 0.03, -armLen + 0.20, -0.16, 0.11, api.mat("petal", "#C23B4E"));
        break;
    }
  });
  root.metadata = { ...root.metadata, assetStatus: "DEV_PROXY_LEAD", formalAssetReady: false, leadId, source: "new-design" };
  return root;
}

export interface PersonFigureOptions {
  id: string;
  name?: string;
  /** 主色（外套）；coat 给定时以 coat 为准 */
  color?: string;
  height?: number;
  hairColor?: string;
  coat?: string;
}

const PERSON_SKINS = ["#E3BFA4", "#D9B08F", "#C08A66", "#A66A48", "#8A5A3B"];
const PERSON_HAIRS = ["#241A14", "#3A2A1E", "#5A4230", "#191B1F", "#7A5C43"];
const PERSON_TROUSERS = ["#2E3A45", "#3A332C", "#4A4D52", "#5C4A3A", "#31456B"];
const hashId = (id: string) => { let n = 0; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0; return n; };

/**
 * 通用人物代理（玩家/NPC）：旅行者外套+背包+围巾，肤色/发型/裤色按 id 稳定变化。
 * 面朝 -z，metadata.animate 驱动走路/待机，朝向由调用方 rotation.y 控制。
 * 诚实标注 DEV_PROXY_PERSON，formalAssetReady 恒为 false。
 */
export function createPersonFigure(scene: Scene, parent: TransformNode, opts: PersonFigureOptions, x: number, z: number): TransformNode {
  const seed = hashId(opts.id);
  const height = opts.height ?? 1.72;
  const coat = opts.coat ?? opts.color ?? "#2E7D74";
  const root = buildFigure(scene, parent, `person-figure-${opts.id}`, {
    height, shoulder: 0.30, torso: 0.44,
    skin: PERSON_SKINS[seed % PERSON_SKINS.length],
    hairColor: opts.hairColor ?? PERSON_HAIRS[(seed >>> 3) % PERSON_HAIRS.length],
    coat, shirt: "#F0E6D2",
    trousers: PERSON_TROUSERS[(seed >>> 5) % PERSON_TROUSERS.length],
    shoe: "#8A4A2B", tilt: 0,
  }, x, z, (api) => {
    const { box, cyl, sphere, body, headPivot, headLocalY, headD, torsoH, torso, mats } = api;
    const pack = api.mat("backpack", "#D9A441");
    const scarf = api.mat("scarf", "#C23B4E");
    // 背包（背后 +z）+ 翻盖 + 肩带
    box(body, "backpack", 0, torsoH * 0.52, torso * 0.62, torso * 0.78, torsoH * 0.78, 0.24, pack);
    box(body, "backpack-flap", 0, torsoH * 0.82, torso * 0.66, torso * 0.80, torsoH * 0.24, 0.26, mats.coat);
    box(body, "backpack-pocket", 0, torsoH * 0.36, torso * 0.76, torso * 0.46, torsoH * 0.34, 0.06, scarf);
    for (const side of [-1, 1] as const)
      box(body, `strap-${side}`, side * torso * 0.30, torsoH * 0.62, -torso * 0.47, 0.07, torsoH * 0.62, 0.025, pack);
    // 围巾
    cyl(body, "scarf", 0, torsoH - 0.02, 0, 0.11, headD * 0.95, scarf);
    box(body, "scarf-tail", torso * 0.22, torsoH * 0.78, -torso * 0.50, 0.11, torsoH * 0.34, 0.03, scarf, 0.12);
    // 发型按 id 稳定变化：短发/丸子头/长发/鸭舌帽
    const hairY = headLocalY + headD * 0.30;
    switch (seed % 4) {
      case 0: sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.02, mats.hair, [1, 0.82, 1]); break;
      case 1:
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.0, mats.hair, [0.98, 0.84, 1]);
        sphere(headPivot, "hair-bun", 0, hairY + headD * 0.42, headD * 0.28, headD * 0.46, mats.hair);
        break;
      case 2:
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.04, mats.hair, [1.02, 0.88, 1.04]);
        box(headPivot, "hair-long", 0, headLocalY - headD * 0.55, headD * 0.40, headD * 0.92, headD * 1.25, 0.07, mats.hair);
        break;
      default:
        sphere(headPivot, "hair", 0, hairY, 0.04, headD * 0.98, mats.hair, [0.96, 0.72, 1]);
        sphere(headPivot, "cap", 0, hairY + headD * 0.10, 0.01, headD * 1.06, mats.coat, [1, 0.62, 1]);
        box(headPivot, "cap-brim", 0, headLocalY + headD * 0.34, -headD * 0.58, headD * 0.78, 0.03, headD * 0.42, mats.coat);
        break;
    }
  });
  root.metadata = { ...root.metadata, assetStatus: "DEV_PROXY_PERSON", formalAssetReady: false, personId: opts.id, name: opts.name };
  return root;
}
