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

/**
 * 在场景中生成一位男主的程序化代理，站在 (x,z)，面朝 -z（出生点方向）。
 * 返回根节点；调用方负责碰撞块与 dispose（挂在 venue root 下随其释放）。
 */
export function createLeadFigure(scene: Scene, parent: TransformNode, leadId: string, x: number, z: number): TransformNode | undefined {
  const p = LEAD_FIGURE_PARAMS[leadId];
  if (!p) return undefined;
  const key = `lead-figure-${leadId}`;
  const root = new TransformNode(key, scene);
  root.parent = parent;
  root.position.set(x, 0, z);
  root.metadata = { assetStatus: "DEV_PROXY_LEAD", formalAssetReady: false, leadId, source: "new-design" };
  const mat = (id: string, hex: string) => {
    const m = new StandardMaterial(`${key}/${id}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.06, 0.06, 0.06);
    return m;
  };
  const skin = mat("skin", p.skin), hair = mat("hair", p.hairColor), coat = mat("coat", p.coat),
    shirt = mat("shirt", p.shirt), trousers = mat("trousers", p.trousers),
    dark = mat("dark", "#1C1F24"), accent = mat("accent", "#C8A46B");
  const h = p.height;
  const legH = h * 0.46, torsoH = h * 0.34, headD = h * 0.125;
  const hipY = legH, shoulderY = legH + torsoH, headY = shoulderY + headD * 0.62;
  const cyl = (id: string, px: number, py: number, pz: number, height: number, diameter: number, m: StandardMaterial, rot?: [number, number, number]) => {
    const o = MeshBuilder.CreateCylinder(`${key}/${id}`, { height, diameter, tessellation: 10 }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = root; o.isPickable = false;
    if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
    return o;
  };
  const box = (id: string, px: number, py: number, pz: number, w: number, bh: number, d: number, m: StandardMaterial, rotZ = 0) => {
    const o = MeshBuilder.CreateBox(`${key}/${id}`, { width: w, height: bh, depth: d }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = root; o.isPickable = false;
    if (rotZ) o.rotation.z = rotZ;
    return o;
  };
  const sphere = (id: string, px: number, py: number, pz: number, diameter: number, m: StandardMaterial, scale?: [number, number, number]) => {
    const o = MeshBuilder.CreateSphere(`${key}/${id}`, { diameter, segments: 10 }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = root; o.isPickable = false;
    if (scale) o.scaling.set(scale[0], scale[1], scale[2]);
    return o;
  };
  // 腿与鞋
  for (const side of [-1, 1]) {
    cyl(`leg-${side}`, side * p.shoulder * 0.42, legH / 2, 0, legH, p.torso * 0.34, trousers);
    box(`shoe-${side}`, side * p.shoulder * 0.42, 0.05, -0.05, 0.13, 0.10, 0.30, dark);
  }
  // 躯干（可前倾）与衬衫面
  const torso = cyl("torso", 0, hipY + torsoH / 2, 0, torsoH, p.torso, coat);
  torso.rotation.x = p.tilt;
  box("shirt-panel", 0, hipY + torsoH * 0.55, -p.torso * 0.46, p.torso * 0.44, torsoH * 0.72, 0.04, shirt);
  // 手臂与手
  for (const side of [-1, 1]) {
    cyl(`arm-${side}`, side * p.shoulder, shoulderY - torsoH * 0.42, -0.02, torsoH * 0.95, p.torso * 0.27, coat, [0, 0, side * 0.16]);
    sphere(`hand-${side}`, side * (p.shoulder + 0.06), hipY + torsoH * 0.08, -0.04, 0.11, skin);
  }
  // 颈与头
  cyl("neck", 0, shoulderY + 0.03, 0, 0.12, headD * 0.42, skin);
  sphere("head", 0, headY, 0, headD, skin);
  // 眼睛（朝 -z）
  for (const side of [-1, 1]) sphere(`eye-${side}`, side * headD * 0.18, headY + headD * 0.04, -headD * 0.46, 0.032, dark);
  // 发型剪影
  const hairY = headY + headD * 0.30;
  switch (p.hairStyle) {
    case "messy": sphere("hair", 0.02, hairY, 0.03, headD * 1.02, hair, [1, 0.82, 1]); sphere("hair-tuft", -0.05, hairY + 0.05, -0.03, headD * 0.5, hair); break;
    case "windswept": sphere("hair", 0.04, hairY, 0.02, headD * 1.04, hair, [1.18, 0.78, 1]); break;
    case "curly":
      sphere("hair", 0, hairY, 0.02, headD * 1.06, hair, [1.05, 0.9, 1.05]);
      for (const dx of [-0.08, 0, 0.08]) sphere(`curl-${dx}`, dx, hairY + headD * 0.34, -0.02, headD * 0.42, hair);
      break;
    case "neat": sphere("hair", 0, hairY, 0.04, headD * 1.0, hair, [0.98, 0.8, 1.02]); box("hair-back", 0, headY - headD * 0.18, headD * 0.42, headD * 0.8, headD * 0.62, 0.05, hair); break;
    case "fringe": sphere("hair", 0, hairY, 0.02, headD * 1.02, hair, [1, 0.84, 1]); box("fringe", 0, headY + headD * 0.30, -headD * 0.44, headD * 0.86, headD * 0.30, 0.045, hair); break;
    case "grey_neat": sphere("hair", 0, hairY + 0.01, 0.03, headD * 0.99, hair, [0.97, 0.76, 1]); break;
    case "wavy":
      sphere("hair", 0, hairY, 0.03, headD * 1.05, hair, [1.06, 0.88, 1.04]);
      sphere("beard", 0, headY - headD * 0.34, -headD * 0.30, headD * 0.72, hair, [0.92, 0.62, 0.7]);
      break;
    case "buzz": sphere("hair", 0, hairY + headD * 0.10, 0.01, headD * 1.01, hair, [0.99, 0.62, 0.99]); break;
    case "slicked": sphere("hair", 0, hairY + 0.02, 0.06, headD * 1.0, hair, [0.96, 0.72, 1.08]); break;
  }
  // 职业配件
  const handY = hipY + torsoH * 0.08;
  switch (p.accessory) {
    case "camera":
      box("camera", p.shoulder + 0.10, shoulderY - torsoH * 0.30, -0.16, 0.30, 0.19, 0.20, dark);
      cyl("lens", p.shoulder + 0.10, shoulderY - torsoH * 0.30, -0.30, 0.12, 0.13, dark, [Math.PI / 2, 0, 0]);
      break;
    case "rescue_vest":
      box("vest", 0, hipY + torsoH * 0.52, -p.torso * 0.50, p.torso * 0.78, torsoH * 0.66, 0.035, shirt);
      break;
    case "bracelet": {
      const ring = MeshBuilder.CreateTorus(`${key}/bracelet`, { diameter: 0.13, thickness: 0.028, tessellation: 16 }, scene);
      ring.position.set(p.shoulder + 0.05, handY + 0.09, -0.04); ring.material = accent; ring.parent = root; ring.isPickable = false;
      cyl("drumstick", -(p.shoulder + 0.06), handY + 0.10, -0.10, 0.34, 0.03, accent, [0.7, 0, 0.3]);
      break;
    }
    case "mask":
      sphere("mask", p.shoulder + 0.08, handY + 0.06, -0.14, 0.24, mat("mask-paper", "#E8DCC4"), [0.72, 1, 0.42]);
      break;
    case "headset": {
      const band = MeshBuilder.CreateTorus(`${key}/headset-band`, { diameter: headD * 1.12, thickness: 0.03, tessellation: 20 }, scene);
      band.position.set(0, headY + headD * 0.08, 0); band.rotation.y = Math.PI / 2; band.material = dark; band.parent = root; band.isPickable = false;
      for (const side of [-1, 1]) cyl(`earcup-${side}`, side * headD * 0.54, headY, 0, 0.05, 0.11, dark, [0, 0, Math.PI / 2]);
      break;
    }
    case "watch":
      cyl("watch", -(p.shoulder + 0.05), handY + 0.10, -0.04, 0.05, 0.12, dark);
      break;
    case "guitar":
      box("guitar-body", 0.10, hipY + torsoH * 0.34, -p.torso * 0.52, 0.42, 0.52, 0.11, mat("guitar-wood", "#9A6A42"), 0.5);
      box("guitar-neck", -0.22, shoulderY - torsoH * 0.18, -p.torso * 0.52, 0.07, 0.62, 0.05, dark, 0.5);
      break;
    case "glasses":
      for (const side of [-1, 1]) {
        const lens = MeshBuilder.CreateTorus(`${key}/glasses-${side}`, { diameter: 0.085, thickness: 0.012, tessellation: 18 }, scene);
        lens.position.set(side * headD * 0.19, headY + headD * 0.04, -headD * 0.50);
        lens.material = dark; lens.parent = root; lens.isPickable = false;
      }
      break;
    case "flower":
      cyl("flower-stem", p.shoulder + 0.06, handY + 0.12, -0.12, 0.30, 0.025, mat("stem", "#3E7C59"), [0.4, 0, -0.2]);
      sphere("flower-head", p.shoulder + 0.10, handY + 0.30, -0.18, 0.11, mat("petal", "#C23B4E"));
      break;
  }
  return root;
}
