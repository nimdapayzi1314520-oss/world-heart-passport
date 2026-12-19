/**
 * 九位男主程序化开发代理（DEV_PROXY_LEAD）—— V4.0 新设计（第 4 批）
 *
 * 此前十城 3D 缩景里没有任何人物：八位男主无模型，Davis 只有纽约
 * Day1 的硬编码代理。本文件按 NineLeads.visual.newDesign（new-design
 * 占位设定，visual.status 仍为 missing）把文字设定翻译成逐人参数：
 * 身高/肩宽/躯干粗细（剪影）、肤色、发色与发型剪影、服装主色、
 * 职业配件、站姿。九人站在各自城市的偶遇地点旁，灰盒距离下可辨认。
 *
 * 精细化（本轮）：逐人五官（眼白/瞳孔、眉形、鼻、嘴，及设定里写明的
 * 胡茬/雀斑/晒痕/笑纹/颧骨等小特征）、发型体积、领口/拉链/纽扣/腰带/
 * 袖口/裤脚/鞋型差异、配件实物化；骨架加膝/肘关节，走路带相位差与
 * 身体起伏侧移，待机呼吸/重心微移/偶尔转头/眨眼（确定性，无随机抖动）。
 *
 * 诚实标注：这是程序化几何代理，不是正式蒙皮/正式美术，
 * formalAssetReady 恒为 false，不冒充正式模型。参数表不写回 NineLeads，
 * 不冒充 restored。
 */

import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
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

/** 五官参数（脸朝 -z；尺寸多为 headD 的倍数）。眉角 >0 内端下压（凌厉），<0 外端下垂（温和）。 */
interface FaceSpec {
  eyeSpacing: number; eyeSize: number; eyeFlat: number; iris: string;
  browThick: number; browAngle: number; browRaise: number; browColor?: string; browPeak?: boolean;
  noseW: number; noseLen: number; noseBridge?: boolean; noseHook?: boolean;
  mouthW: number; mouthCurve: number; lip: string; lipThick: number;
  /** 设定里写明的小特征 */
  feature?: "brow_ridge_jaw" | "tan" | "smile_lines" | "cheekbones" | "freckles_stubble" | "flat_jaw";
  /** 特征/阴影色（晒痕、笑纹、雀斑、胡茬） */
  shade?: string;
}

type CollarStyle = "stand" | "hood" | "vneck" | "turtleneck" | "crew" | "shirt" | "wrap" | "none";
type ClosureStyle = "zipper" | "buttons" | "open" | "none";
type ShoeStyle = "sneaker" | "boot" | "loafer" | "canvas" | "cloth";

interface ClothSpec {
  collar: CollarStyle;
  closure: ClosureStyle;
  sleeve: "long" | "short";
  /** 裤腿粗细倍数 */
  legWidth: number;
  /** 裤脚卷边/束口 */
  trouserCuff: boolean;
  shoeStyle: ShoeStyle;
  beltBuckle: boolean;
  /** 衣摆长度倍数（Mikkel 长大衣 >1，Luca 短袖 <1） */
  coatLen: number;
  /** 袖口用衬衫色还是外套色 */
  cuffShirt: boolean;
}

interface FigureSpec {
  height: number; shoulder: number; torso: number;
  skin: string; hairColor: string; coat: string; shirt: string;
  trousers: string; shoe: string; tilt: number;
  face: FaceSpec; cloth: ClothSpec;
}

/** 装饰回调可用的锚点（body 局部坐标，原点在髋部）与建模小工具。rot 为 [x,y,z] 弧度。 */
interface FigureApi {
  mat(id: string, hex: string): StandardMaterial;
  box(parent: TransformNode, id: string, x: number, y: number, z: number, w: number, h: number, d: number, m: StandardMaterial, rot?: [number, number, number]): void;
  cyl(parent: TransformNode, id: string, x: number, y: number, z: number, height: number, diameter: number, m: StandardMaterial, rot?: [number, number, number]): void;
  sphere(parent: TransformNode, id: string, x: number, y: number, z: number, diameter: number, m: StandardMaterial, scale?: [number, number, number]): void;
  torus(parent: TransformNode, id: string, x: number, y: number, z: number, diameter: number, thickness: number, m: StandardMaterial, rot?: [number, number, number]): void;
  body: TransformNode;
  headPivot: TransformNode;
  /** side: -1 左 / +1 右；肩枢轴，手在局部 (0,-armLen,0) 附近（肘弯曲时略移） */
  armPivot(side: -1 | 1): TransformNode;
  /** 肘枢轴：手腕在局部 (0,-foreLen,0)，手持/腕部配件挂这里随肘弯曲 */
  handPivot(side: -1 | 1): TransformNode;
  armLen: number; upperLen: number; foreLen: number;
  torsoH: number; headD: number; shoulder: number; torso: number;
  /** 头心在 headPivot 局部坐标的 y */
  headLocalY: number;
  mats: { skin: StandardMaterial; hair: StandardMaterial; coat: StandardMaterial; shirt: StandardMaterial; dark: StandardMaterial; accent: StandardMaterial; white: StandardMaterial };
}

const hashId = (id: string) => { let n = 0; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0; return n; };

/**
 * 通用人物骨架：腿以髋为轴（大腿+小腿，膝可弯）、臂以肩为轴（上臂+前臂，
 * 肘可弯）、头以颈为轴，上身挂在 body 节点上（原点在髋部，起伏/前倾不
 * 带动脚）。脸朝 -z，五官都在 -z 面，朝向由调用方 rotation.y 控制。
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
    white: mat("white", "#F4F1EA"),
  };
  const trousers = mat("trousers", spec.trousers);
  const shoe = mat("shoe", spec.shoe);
  const box: FigureApi["box"] = (p, id, px, py, pz, w, h, d, m, rot) => {
    const o = MeshBuilder.CreateBox(`${key}/${id}`, { width: w, height: h, depth: d }, scene);
    o.position.set(px, py, pz); o.material = m; o.parent = p; o.isPickable = false;
    if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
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
  const torus: FigureApi["torus"] = (p, id, px, py, z2, diameter, thickness, m, rot) => {
    const o = MeshBuilder.CreateTorus(`${key}/${id}`, { diameter, thickness, tessellation: 18 }, scene);
    o.position.set(px, py, z2); o.material = m; o.parent = p; o.isPickable = false;
    if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
  };

  const h = spec.height;
  const legH = h * 0.46, torsoH = h * 0.34, headD = h * 0.125;
  const hipY = legH;
  const armLen = torsoH * 1.04;
  const upperLen = armLen * 0.52, foreLen = armLen - upperLen;
  const cloth = spec.cloth;
  const legD = spec.torso * 0.34 * cloth.legWidth;

  // 腿（髋枢轴挂 root：身体起伏时脚不离地；膝枢轴弯小腿，踝枢轴保脚掌）
  const legPivots: TransformNode[] = [];
  const shinPivots: TransformNode[] = [];
  const shoePivots: TransformNode[] = [];
  const thighLen = legH * 0.52, shinLen = legH - thighLen;
  for (const side of [-1, 1] as const) {
    const pivot = new TransformNode(`${key}/leg-pivot-${side}`, scene);
    pivot.parent = root;
    pivot.position.set(side * spec.shoulder * 0.42, hipY, 0);
    cyl(pivot, `thigh-${side}`, 0, -thighLen / 2, 0, thighLen, legD, trousers);
    const shin = new TransformNode(`${key}/shin-pivot-${side}`, scene);
    shin.parent = pivot;
    shin.position.set(0, -thighLen, 0);
    cyl(shin, `shin-${side}`, 0, -shinLen / 2, 0, shinLen, legD * 0.82, trousers);
    if (cloth.trouserCuff) cyl(shin, `trouser-cuff-${side}`, 0, -shinLen + 0.07, 0, 0.07, legD * 0.90, trousers);
    const ankle = new TransformNode(`${key}/shoe-pivot-${side}`, scene);
    ankle.parent = shin;
    ankle.position.set(0, -shinLen, 0);
    // 鞋型逐人差异（鞋头朝 -z）
    switch (cloth.shoeStyle) {
      case "boot":
        cyl(ankle, `boot-shaft-${side}`, 0, 0.10, 0.01, 0.20, legD * 0.88, shoe);
        box(ankle, `shoe-${side}`, 0, 0.055, -0.055, 0.135, 0.11, 0.31, shoe);
        box(ankle, `shoe-sole-${side}`, 0, 0.016, -0.055, 0.145, 0.032, 0.33, mats.dark);
        break;
      case "loafer":
        box(ankle, `shoe-${side}`, 0, 0.042, -0.05, 0.125, 0.084, 0.29, shoe);
        box(ankle, `shoe-sole-${side}`, 0, 0.013, -0.05, 0.135, 0.026, 0.31, mats.dark);
        break;
      case "cloth":
        box(ankle, `shoe-${side}`, 0, 0.036, -0.045, 0.12, 0.072, 0.27, shoe);
        box(ankle, `shoe-sole-${side}`, 0, 0.010, -0.045, 0.125, 0.02, 0.285, mats.white);
        break;
      case "canvas":
        box(ankle, `shoe-${side}`, 0, 0.05, -0.055, 0.13, 0.10, 0.30, shoe);
        box(ankle, `shoe-sole-${side}`, 0, 0.018, -0.055, 0.14, 0.036, 0.32, mats.white);
        break;
      default: // sneaker
        box(ankle, `shoe-${side}`, 0, 0.055, -0.055, 0.135, 0.11, 0.31, shoe);
        box(ankle, `shoe-sole-${side}`, 0, 0.018, -0.055, 0.145, 0.036, 0.33, mats.white);    }
    legPivots.push(pivot); shinPivots.push(shin); shoePivots.push(ankle);
  }

  // 上身（原点在髋部）
  const body = new TransformNode(`${key}/body`, scene);
  body.parent = root;
  body.position.set(0, hipY, 0);
  const torsoMesh = MeshBuilder.CreateCylinder(`${key}/torso`, { height: torsoH, diameter: spec.torso, tessellation: 12 }, scene);
  torsoMesh.position.set(0, torsoH / 2, 0); torsoMesh.material = mats.coat; torsoMesh.parent = body; torsoMesh.isPickable = false;
  // 衣摆盖住髋部接缝，起伏/摆腿时不露空；长度逐人（长大衣/短袖）
  const hemH = 0.22 * cloth.coatLen;
  cyl(body, "coat-hem", 0, 0.06 - hemH / 2, 0, hemH, spec.torso * 1.04, mats.coat);
  const panelW = cloth.closure === "open" ? spec.torso * 0.52 : spec.torso * 0.44;
  box(body, "shirt-panel", 0, torsoH * 0.55, -spec.torso * 0.46, panelW, torsoH * 0.72, 0.04, mats.shirt);
  // 腰带整圈 + 扣头
  cyl(body, "belt", 0, torsoH * 0.10, 0, 0.055, spec.torso * 1.015, mats.dark);
  if (cloth.beltBuckle) box(body, "belt-buckle", 0, torsoH * 0.10, -spec.torso * 0.515, 0.075, 0.045, 0.018, mats.accent);
  // 领口
  const neckY = torsoH - 0.01;
  switch (cloth.collar) {
    case "stand": cyl(body, "collar", 0, neckY + 0.03, 0, 0.08, headD * 0.80, mats.coat); break;
    case "turtleneck": cyl(body, "collar", 0, neckY + 0.045, 0, 0.14, headD * 0.74, mats.shirt); break;
    case "crew": torus(body, "collar", 0, neckY + 0.015, 0, headD * 0.82, 0.032, mats.shirt); break;
    case "hood":
      sphere(body, "hood", 0, neckY - 0.03, spec.torso * 0.34, spec.torso * 0.66, mats.coat, [1.12, 0.72, 0.72]);
      cyl(body, "collar", 0, neckY + 0.02, 0, 0.07, headD * 0.78, mats.shirt);
      break;
    case "vneck":
    case "shirt":
      for (const side of [-1, 1] as const)
        box(body, `collar-${side}`, side * spec.torso * 0.14, torsoH * 0.93, -spec.torso * 0.47,
          0.055, torsoH * 0.24, 0.025, cloth.collar === "shirt" ? mats.coat : mats.shirt, [0, 0, -side * 0.52]);
      break;
    case "wrap":
      for (const side of [-1, 1] as const)
        box(body, `collar-${side}`, side * spec.torso * 0.16, torsoH * 0.78, -spec.torso * 0.475,
          0.06, torsoH * 0.46, 0.025, mats.coat, [0, 0, -side * 0.38]);
      box(body, "belt-knot", spec.torso * 0.20, torsoH * 0.10, -spec.torso * 0.50, 0.07, 0.09, 0.035, mats.dark, [0, 0, 0.3]);
      break;
    case "none": break;
  }
  // 门襟：拉链 / 纽扣 / 敞开的开衫边缘
  switch (cloth.closure) {
    case "zipper":
      box(body, "zipper", 0, torsoH * 0.52, -spec.torso * 0.50, 0.028, torsoH * 0.78, 0.016, mats.dark);
        break;
    case "buttons":
      for (let i = 0; i < 2; i++)
        sphere(body, `button-${i}`, spec.torso * 0.17, torsoH * (0.78 - i * 0.22), -spec.torso * 0.50, 0.032, mats.dark, [1, 1, 0.55]);
      break;
    case "open":
      for (const side of [-1, 1] as const)
        box(body, `cardigan-edge-${side}`, side * spec.torso * 0.30, torsoH * 0.52, -spec.torso * 0.46,
          0.07, torsoH * 0.80, 0.03, mats.coat, [0, 0, side * 0.10]);
      for (let i = 0; i < 1; i++)
        sphere(body, `button-${i}`, spec.torso * 0.30, torsoH * (0.68 - i * 0.26), -spec.torso * 0.49, 0.034, mats.dark, [1, 1, 0.55]);
      break;
    case "none": break;
  }

  // 手臂（肩枢轴 + 肘枢轴）
  const armPivots = new Map<number, TransformNode>();
  const forePivots = new Map<number, TransformNode>();
  const armBaseY = torsoH - 0.05;
  for (const side of [-1, 1] as const) {
    const pivot = new TransformNode(`${key}/arm-pivot-${side}`, scene);
    pivot.parent = body;
    pivot.position.set(side * spec.shoulder, armBaseY, 0);
    sphere(pivot, `shoulder-pad-${side}`, 0, 0, 0, spec.torso * 0.34, mats.coat);
    cyl(pivot, `upper-arm-${side}`, 0, -upperLen / 2, 0, upperLen, spec.torso * 0.27, mats.coat);
    const fore = new TransformNode(`${key}/fore-pivot-${side}`, scene);
    fore.parent = pivot;
    fore.position.set(0, -upperLen, 0);
    if (cloth.sleeve === "short") {
      cyl(fore, `sleeve-cuff-${side}`, 0, -0.035, 0, 0.07, spec.torso * 0.29, mats.coat);
      cyl(fore, `forearm-${side}`, 0, -foreLen / 2 - 0.02, 0, foreLen - 0.02, spec.torso * 0.22, mats.skin);
    } else {
      cyl(fore, `forearm-${side}`, 0, -foreLen / 2, 0, foreLen, spec.torso * 0.24, mats.coat);
      cyl(fore, `cuff-${side}`, 0, -foreLen + 0.045, 0, 0.09, spec.torso * 0.27, cloth.cuffShirt ? mats.shirt : mats.coat);
    }
    sphere(fore, `hand-${side}`, 0, -foreLen - 0.03, -0.01, 0.11, mats.skin, [0.82, 1.12, 0.9]);
    armPivots.set(side, pivot); forePivots.set(side, fore);
  }

  // 头（颈枢轴）+ 五官（-z 面）
  const headPivot = new TransformNode(`${key}/head-pivot`, scene);
  headPivot.parent = body;
  headPivot.position.set(0, torsoH + 0.02, 0);
  const headLocalY = headD * 0.60;
  cyl(headPivot, "neck", 0, 0.01, 0, 0.12, headD * 0.42, mats.skin);
  sphere(headPivot, "head", 0, headLocalY, 0, headD, mats.skin, [0.94, 1.04, 0.98]);
  for (const side of [-1, 1] as const)
    sphere(headPivot, `ear-${side}`, side * headD * 0.46, headLocalY - headD * 0.02, 0, 0.055, mats.skin, [0.55, 1, 0.8]);

  const f = spec.face;
  const eyeY = headLocalY + headD * 0.05;
  const irisMat = mat("iris", f.iris);
  const browMat = f.browColor ? mat("brow", f.browColor) : mats.hair;
  const lipMat = mat("lip", f.lip);
  const blinkMeshes: { mesh: Mesh; baseY: number }[] = [];
  const grab = (id: string) => scene.getMeshByName(`${key}/${id}`) as Mesh;
  for (const side of [-1, 1] as const) {
    const ex = side * f.eyeSpacing * headD;
    sphere(headPivot, `eye-white-${side}`, ex, eyeY, -headD * 0.435, f.eyeSize * headD, mats.white, [1.18, f.eyeFlat, 0.55]);
    sphere(headPivot, `eye-iris-${side}`, ex, eyeY, -headD * 0.475, f.eyeSize * headD * 0.52, irisMat, [1, 1, 0.5]);
    blinkMeshes.push(
      { mesh: grab(`eye-white-${side}`), baseY: f.eyeFlat },
      { mesh: grab(`eye-iris-${side}`), baseY: 1 },
    );
    // 眉毛：粗细/角度逐人，rotY 贴合脸弧
    const browY = eyeY + headD * (0.125 + f.browRaise);
    box(headPivot, `brow-${side}`, ex, browY, -headD * 0.45, headD * 0.30, f.browThick, 0.018, browMat,
      [0, -side * 0.30, side * f.browAngle]);
    if (f.browPeak) // 眉峰（Jaewon）：外段再折一截
      box(headPivot, `brow-peak-${side}`, ex + side * headD * 0.16, browY + headD * 0.035, -headD * 0.415,
        headD * 0.16, f.browThick * 0.85, 0.016, browMat, [0, -side * 0.55, -side * 0.42]);
  }
  // 鼻子（+ 鼻梁，设定写明鼻梁者）
  if (f.noseBridge)
    box(headPivot, "nose-bridge", 0, headLocalY + headD * 0.01, -headD * 0.455, headD * 0.085, headD * 0.27, 0.02, mats.skin,
      [f.noseHook ? 0.22 : 0.10, 0, 0]);
  sphere(headPivot, "nose", 0, headLocalY - headD * (f.noseHook ? 0.10 : 0.075), -headD * 0.485,
    headD * 0.20, mats.skin, [f.noseW, f.noseLen, 0.95]);
  // 嘴：中段 + 两嘴角，curve>0 微笑上扬，<0 下抿
  const mouthY = headLocalY - headD * 0.30;
  box(headPivot, "mouth", 0, mouthY, -headD * 0.445, f.mouthW * headD * 0.60, f.lipThick, 0.016, lipMat);
  for (const side of [-1, 1] as const)
    box(headPivot, `mouth-corner-${side}`, side * f.mouthW * headD * 0.42, mouthY + f.mouthCurve * headD * 0.022, -headD * 0.43,
      f.mouthW * headD * 0.34, f.lipThick * 0.85, 0.014, lipMat, [0, -side * 0.35, side * f.mouthCurve * 0.55]);
  // 设定小特征
  const shadeMat = f.shade ? mat("shade", f.shade) : mats.skin;
  switch (f.feature) {
    case "brow_ridge_jaw": // Davis：眉骨明显 + 下颌利落
      box(headPivot, "brow-ridge", 0, eyeY + headD * 0.10, -headD * 0.44, headD * 0.62, headD * 0.09, 0.03, mats.skin);
      sphere(headPivot, "jaw", 0, headLocalY - headD * 0.40, -headD * 0.24, headD * 0.58, mats.skin, [0.92, 0.58, 0.85]);
      break;
    case "flat_jaw": // Mikkel：下颌平直
      box(headPivot, "jaw", 0, headLocalY - headD * 0.44, -headD * 0.26, headD * 0.52, headD * 0.14, headD * 0.34, mats.skin);
      break;
    case "tan": // Noah：晒痕（两颊深一号）
      for (const side of [-1, 1] as const)
        sphere(headPivot, `tan-${side}`, side * headD * 0.27, headLocalY - headD * 0.09, -headD * 0.40,
          headD * 0.30, shadeMat, [1.05, 0.62, 0.5]);
      break;
    case "smile_lines": // Luca：笑纹深
      for (const side of [-1, 1] as const)
        box(headPivot, `smile-line-${side}`, side * headD * 0.24, headLocalY - headD * 0.20, -headD * 0.435,
          0.014, headD * 0.24, 0.012, shadeMat, [0, -side * 0.3, side * 0.45]);
      break;
    case "cheekbones": // Elian：颧骨清晰 + 法令纹浅
      for (const side of [-1, 1] as const) {
        sphere(headPivot, `cheekbone-${side}`, side * headD * 0.31, headLocalY - headD * 0.10, -headD * 0.36,
          headD * 0.26, mats.skin, [1, 0.62, 0.62]);
        box(headPivot, `nasolabial-${side}`, side * headD * 0.20, headLocalY - headD * 0.21, -headD * 0.44,
          0.011, headD * 0.20, 0.010, shadeMat, [0, -side * 0.25, side * 0.35]);
      }
      break;
    case "freckles_stubble": { // Conor：雀斑明显 + 胡茬不整
      sphere(headPivot, "stubble", 0, headLocalY - headD * 0.37, -headD * 0.10, headD * 0.80, shadeMat, [0.90, 0.64, 0.80]);      const freckles: [number, number][] = [[-0.28, -0.07], [-0.13, -0.11], [0.14, -0.06], [0.29, -0.11]];
      freckles.forEach(([fx, fy], i) =>
        sphere(headPivot, `freckle-${i}`, fx * headD, headLocalY + fy * headD, -headD * 0.465, 0.013, shadeMat, [1, 1, 0.5]));
      break;
    }
    default: break;
  }

  decorate({
    mat, box, cyl, sphere, torus, body, headPivot,
    armPivot: (side) => armPivots.get(side)!,
    handPivot: (side) => forePivots.get(side)!,
    armLen, upperLen, foreLen, torsoH, headD, shoulder: spec.shoulder, torso: spec.torso, headLocalY, mats,
  });

  // 动画：走路摆臂摆腿（臂滞后于腿、膝/肘弯曲、身体起伏+侧移+微转、
  // 头部反向稳姿）；待机呼吸（胸廓/肩）+ 重心微移 + 偶尔转头 + 眨眼。
  // amp 平滑过渡避免走/停跳变；phase 由调用方按步速累加；全部确定性，
  // 相位种子由 key 哈希给出，九人/NPC 不会整齐划一，也无随机抖动。
  const seed = (hashId(key) % 628) / 100;
  let amp = 0;
  let clock = seed * 3.1;
  const animate: FigureAnimate = (dt, moving, phase) => {
    const step = Math.max(0, Math.min(dt, 0.1));
    clock += step;
    amp += ((moving ? 1 : 0) - amp) * Math.min(1, step * 7);
    const idle = 1 - amp;
    const swing = Math.sin(phase);
    const armSwing = Math.sin(phase - 0.35); // 摆臂滞后于摆腿
    legPivots[0].rotation.x = swing * 0.60 * amp;
    legPivots[1].rotation.x = -swing * 0.60 * amp;
    // 膝：摆动相（腿向前送）弯曲，支撑相伸直
    const kneeL = Math.pow(Math.max(0, Math.cos(phase - 0.5)), 1.3);
    const kneeR = Math.pow(Math.max(0, Math.cos(phase + Math.PI - 0.5)), 1.3);
    shinPivots[0].rotation.x = -0.78 * kneeL * amp - 0.02 * idle;
    shinPivots[1].rotation.x = -0.78 * kneeR * amp - 0.02 * idle;
    // 踝：部分抵消腿+膝转角，脚掌不至于勾得太夸张
    shoePivots[0].rotation.x = -(legPivots[0].rotation.x + shinPivots[0].rotation.x) * 0.55;
    shoePivots[1].rotation.x = -(legPivots[1].rotation.x + shinPivots[1].rotation.x) * 0.55;
    const armL = armPivots.get(-1)!, armR = armPivots.get(1)!;
    const breath = Math.sin(clock * 1.8 + seed);
    armL.rotation.x = -armSwing * 0.50 * amp + Math.sin(clock * 1.7 + seed) * 0.035 * idle;
    armR.rotation.x = armSwing * 0.50 * amp + Math.sin(clock * 1.7 + seed + 0.6) * 0.035 * idle;
    armL.rotation.z = -0.10 - amp * 0.03 - idle * 0.018 * breath;
    armR.rotation.z = 0.10 + amp * 0.03 + idle * 0.018 * breath;
    armL.position.y = armBaseY + idle * 0.006 * breath;
    armR.position.y = armBaseY + idle * 0.006 * breath;
    // 肘：待机微弯，走路时随摆臂前送而多弯
    forePivots.get(-1)!.rotation.x = idle * (0.16 + 0.04 * breath) + amp * (0.34 - 0.24 * armSwing);
    forePivots.get(1)!.rotation.x = idle * (0.16 + 0.04 * breath) + amp * (0.34 + 0.24 * armSwing);
    // 身体：起伏（二倍频、略滞后）+ 侧移 + 侧倾 + 微转；待机重心慢移
    body.position.y = hipY + amp * (1 - Math.cos(phase * 2 - 0.4)) * 0.024 + idle * breath * 0.007;
    body.position.x = swing * 0.022 * amp + Math.sin(clock * 0.45 + seed) * 0.018 * idle;
    body.rotation.x = spec.tilt + amp * (0.065 + 0.015 * Math.sin(phase * 2));
    body.rotation.z = swing * 0.045 * amp + Math.sin(clock * 0.45 + seed) * 0.020 * idle;
    body.rotation.y = Math.sin(phase - 0.2) * 0.07 * amp;
    torsoMesh.scaling.x = torsoMesh.scaling.z = 1 + idle * 0.018 * breath;
    // 头：走路反向补偿身体微转；待机偶尔转头张望（tanh 形成停顿感）
    headPivot.rotation.y = -Math.sin(phase - 0.2) * 0.045 * amp
      + Math.tanh(1.8 * Math.sin(clock * 0.27 + seed * 2.3)) * 0.34 * idle;
    headPivot.rotation.x = -amp * 0.05 + idle * (Math.sin(clock * 0.9 + seed) * 0.025 + 0.012 * breath);
    headPivot.rotation.z = -swing * 0.02 * amp + Math.sin(clock * 0.45 + seed) * 0.015 * idle;
    // 眨眼：每 ~3.9s 一次，确定性相位
    const blinkPhase = (clock + seed * 1.7) % 3.9;
    const blink = blinkPhase < 0.16 ? Math.sin((blinkPhase / 0.16) * Math.PI) : 0;
    for (const e of blinkMeshes) e.mesh.scaling.y = e.baseY * (1 - 0.85 * blink);
  };
  animate(0, false, 0);
  root.metadata = { ...(root.metadata ?? {}), animate };
  root.onDisposeObservable.add(() => materials.forEach((m) => m.dispose()));
  return root;
}

/**
 * 逐人五官/服装细节：面部特征逐条对应 NineLeads.visual.newDesign 的
 * face 文字（如 Conor「眼尾带笑、雀斑明显、鼻梁微钩」+「胡茬不整」），
 * 服装对应其 outfit 文字。仍是 new-design 代理设定，不写回 NineLeads。
 */
const LEAD_DETAIL: Readonly<Record<string, { face: FaceSpec; cloth: ClothSpec; shoe: string }>> = {
  // 眉骨明显、眼窝偏深、下颌利落；深色工装外套＋素色T恤＋旧运动鞋
  davis: {
    face: { eyeSpacing: 0.175, eyeSize: 0.165, eyeFlat: 0.78, iris: "#3A2A1E", browThick: 0.026, browAngle: 0.16, browRaise: -0.01, noseW: 0.85, noseLen: 1.1, mouthW: 0.42, mouthCurve: 0.05, lip: "#8A5548", lipThick: 0.016, feature: "brow_ridge_jaw" },
    cloth: { collar: "stand", closure: "zipper", sleeve: "long", legWidth: 1.05, trouserCuff: false, shoeStyle: "sneaker", beltBuckle: true, coatLen: 1.15, cuffShirt: false },
    shoe: "#6B6F75",
  },
  // 眉眼温和、鼻梁挺直、晒痕明显；防水冲锋衣＋抓绒内胆＋登山靴
  noah: {
    face: { eyeSpacing: 0.185, eyeSize: 0.185, eyeFlat: 0.88, iris: "#4A5A3A", browThick: 0.022, browAngle: -0.10, browRaise: 0.015, noseW: 0.8, noseLen: 1.25, noseBridge: true, mouthW: 0.48, mouthCurve: 0.35, lip: "#96584A", lipThick: 0.018, feature: "tan", shade: "#A66A48" },
    cloth: { collar: "hood", closure: "zipper", sleeve: "long", legWidth: 1.10, trouserCuff: false, shoeStyle: "boot", beltBuckle: false, coatLen: 1.1, cuffShirt: false },
    shoe: "#4A3524",
  },
  // 眼型圆亮、笑纹深、肤色偏暖；印花短袖＋宽松长裤＋手链
  luca: {
    face: { eyeSpacing: 0.185, eyeSize: 0.21, eyeFlat: 1.0, iris: "#2A1A10", browThick: 0.024, browAngle: -0.06, browRaise: 0.03, noseW: 1.0, noseLen: 0.95, mouthW: 0.56, mouthCurve: 0.85, lip: "#8A4A3A", lipThick: 0.02, feature: "smile_lines", shade: "#7A4A30" },
    cloth: { collar: "crew", closure: "none", sleeve: "short", legWidth: 1.18, trouserCuff: true, shoeStyle: "canvas", beltBuckle: false, coatLen: 0.75, cuffShirt: false },
    shoe: "#E8E9EC",
  },
  // 眼型细长、鼻梁窄、表情幅度很小；深色作务衣＋布履
  minato: {
    face: { eyeSpacing: 0.17, eyeSize: 0.175, eyeFlat: 0.52, iris: "#1E1712", browThick: 0.015, browAngle: 0.03, browRaise: 0, noseW: 0.62, noseLen: 1.05, noseBridge: true, mouthW: 0.34, mouthCurve: 0, lip: "#9A6A5A", lipThick: 0.013 },
    cloth: { collar: "wrap", closure: "none", sleeve: "long", legWidth: 0.90, trouserCuff: false, shoeStyle: "cloth", beltBuckle: false, coatLen: 1.05, cuffShirt: true },
    shoe: "#2A2C30",
  },
  // 眼型利落、眉峰清晰、皮肤冷白；队服外套＋连帽衫＋运动鞋
  jaewon: {
    face: { eyeSpacing: 0.175, eyeSize: 0.18, eyeFlat: 0.72, iris: "#241A14", browThick: 0.02, browAngle: 0.20, browRaise: 0.01, browPeak: true, noseW: 0.75, noseLen: 1.05, mouthW: 0.40, mouthCurve: 0.08, lip: "#A86A5E", lipThick: 0.016 },
    cloth: { collar: "hood", closure: "zipper", sleeve: "long", legWidth: 0.98, trouserCuff: true, shoeStyle: "sneaker", beltBuckle: false, coatLen: 1.0, cuffShirt: true },
    shoe: "#E8E9EC",
  },
  // 眉眼冷峻、颧骨清晰、法令纹浅；高领毛衣＋剪裁合身的外套＋腕表
  elian: {
    face: { eyeSpacing: 0.18, eyeSize: 0.17, eyeFlat: 0.68, iris: "#3E4A52", browThick: 0.02, browAngle: 0.24, browRaise: -0.015, noseW: 0.78, noseLen: 1.15, noseBridge: true, mouthW: 0.40, mouthCurve: -0.15, lip: "#8A5A4E", lipThick: 0.014, feature: "cheekbones", shade: "#B98A68" },
    cloth: { collar: "turtleneck", closure: "buttons", sleeve: "long", legWidth: 0.94, trouserCuff: false, shoeStyle: "loafer", beltBuckle: true, coatLen: 1.3, cuffShirt: true },
    shoe: "#3A2A1E",
  },
  // 眼尾带笑、雀斑明显、鼻梁微钩，胡茬不整；粗针织开衫＋旧衬衫＋皮靴
  conor: {
    face: { eyeSpacing: 0.18, eyeSize: 0.18, eyeFlat: 0.72, iris: "#4A6A4A", browThick: 0.023, browAngle: -0.04, browRaise: 0.02, noseW: 0.85, noseLen: 1.2, noseBridge: true, noseHook: true, mouthW: 0.48, mouthCurve: 0.55, lip: "#9A5E4C", lipThick: 0.017, feature: "freckles_stubble", shade: "#8A5A3E" },
    cloth: { collar: "crew", closure: "open", sleeve: "long", legWidth: 1.0, trouserCuff: true, shoeStyle: "boot", beltBuckle: false, coatLen: 1.1, cuffShirt: true },
    shoe: "#5C3D26",
  },
  // 五官清淡、眼距略宽、下颌平直；单色高领＋廓形大衣＋细框眼镜
  mikkel: {
    face: { eyeSpacing: 0.21, eyeSize: 0.165, eyeFlat: 0.75, iris: "#5A7A8A", browThick: 0.014, browAngle: 0.02, browRaise: 0.01, browColor: "#9A7F4E", noseW: 0.72, noseLen: 1.1, mouthW: 0.38, mouthCurve: 0.02, lip: "#A87A68", lipThick: 0.014, feature: "flat_jaw" },
    cloth: { collar: "turtleneck", closure: "none", sleeve: "long", legWidth: 0.92, trouserCuff: false, shoeStyle: "loafer", beltBuckle: false, coatLen: 1.9, cuffShirt: false },
    shoe: "#22262A",
  },
  // 眉浓眼深、鼻梁高、唇线清晰；修身衬衫＋深色长裤＋短靴（紧张时转戒指）
  alonso: {
    face: { eyeSpacing: 0.18, eyeSize: 0.185, eyeFlat: 0.82, iris: "#1E120C", browThick: 0.030, browAngle: 0.12, browRaise: 0, noseW: 0.8, noseLen: 1.3, noseBridge: true, mouthW: 0.48, mouthCurve: 0.25, lip: "#8E3E3E", lipThick: 0.024 },
    cloth: { collar: "shirt", closure: "buttons", sleeve: "long", legWidth: 0.95, trouserCuff: false, shoeStyle: "boot", beltBuckle: true, coatLen: 0.9, cuffShirt: true },
    shoe: "#2A211C",
  },
};

/**
 * 在场景中生成一位男主的程序化代理，站在 (x,z)，面朝 -z（出生点方向）。
 * 返回根节点；metadata.animate 驱动走路/待机，朝向由调用方 rotation.y 控制。
 * 调用方负责碰撞块与 dispose（挂在父节点下随其释放，材质随根节点释放）。
 */
export function createLeadFigure(scene: Scene, parent: TransformNode, leadId: string, x: number, z: number): TransformNode | undefined {
  const p = LEAD_FIGURE_PARAMS[leadId];
  const detail = LEAD_DETAIL[leadId];
  if (!p || !detail) return undefined;
  const root = buildFigure(scene, parent, `lead-figure-${leadId}`, {
    height: p.height, shoulder: p.shoulder, torso: p.torso, skin: p.skin, hairColor: p.hairColor,
    coat: p.coat, shirt: p.shirt, trousers: p.trousers, shoe: detail.shoe, tilt: p.tilt,
    face: detail.face, cloth: detail.cloth,
  }, x, z, (api) => {
    const { box, cyl, sphere, torus, body, headPivot, headLocalY, headD, torsoH, torso, shoulder, upperLen, foreLen, mats } = api;
    const hairY = headLocalY + headD * 0.30;
    // 发型体积：发量/刘海/后颈/卷发颗粒，九人远看可区分
    switch (p.hairStyle) {
      case "messy": // 乱发：主发团 + 翘起的发束 + 后脑发量 + 两撮碎刘海
        sphere(headPivot, "hair", 0.02, hairY, 0.03, headD * 1.04, mats.hair, [1.02, 0.84, 1.02]);
        sphere(headPivot, "hair-tuft", -0.05, hairY + headD * 0.22, -0.03, headD * 0.52, mats.hair, [1, 0.8, 1]);        for (const side of [-1, 1] as const)
          box(headPivot, `hair-fringe-${side}`, side * headD * 0.20, headLocalY + headD * 0.34, -headD * 0.42,
            headD * 0.26, headD * 0.30, 0.035, mats.hair, [0.15, -side * 0.25, side * 0.35]);
        break;
      case "windswept": // 风吹发：整体向一侧扫 + 侧边发浪 + 后颈发量
        sphere(headPivot, "hair", 0.045, hairY, 0.02, headD * 1.06, mats.hair, [1.20, 0.78, 1.02]);
        sphere(headPivot, "hair-sweep", headD * 0.42, hairY + headD * 0.10, -headD * 0.10, headD * 0.55, mats.hair, [1.15, 0.62, 0.9]);
        break;
      case "curly": { // 卷发：主发团 + 颗粒卷 + 略长的鬓角
        sphere(headPivot, "hair", 0, hairY, 0.02, headD * 1.08, mats.hair, [1.06, 0.92, 1.06]);
        const curls: [number, number, number][] = [
          [-0.32, 0.32, -0.28], [-0.10, 0.44, -0.30], [0.16, 0.44, -0.28], [0.36, 0.30, -0.22],
        ];
        curls.forEach(([cx, cy, cz], i) =>
          sphere(headPivot, `curl-${i}`, cx * headD, headLocalY + cy * headD, cz * headD, headD * 0.40, mats.hair));
        for (const side of [-1, 1] as const)
          box(headPivot, `sideburn-${side}`, side * headD * 0.47, headLocalY - headD * 0.06, -headD * 0.16,
            0.035, headD * 0.42, headD * 0.30, mats.hair);
        break;
      }
      case "neat": // 整齐黑发：贴头主发 + 后颈略长的后发片 + 两侧发片
        sphere(headPivot, "hair", 0, hairY, 0.04, headD * 1.01, mats.hair, [0.98, 0.80, 1.03]);
        box(headPivot, "hair-back", 0, headLocalY - headD * 0.24, headD * 0.43, headD * 0.82, headD * 0.78, 0.05, mats.hair);
        for (const side of [-1, 1] as const)
          box(headPivot, `hair-side-${side}`, side * headD * 0.465, headLocalY + headD * 0.10, headD * 0.06,
            0.04, headD * 0.55, headD * 0.72, mats.hair);
        break;
      case "fringe": // 齐刘海：主发 + 整齐刘海片 + 两侧鬓角
        sphere(headPivot, "hair", 0, hairY, 0.02, headD * 1.03, mats.hair, [1, 0.85, 1.01]);
        box(headPivot, "fringe", 0, headLocalY + headD * 0.31, -headD * 0.44, headD * 0.88, headD * 0.32, 0.045, mats.hair);
        for (const side of [-1, 1] as const)
          box(headPivot, `sideburn-${side}`, side * headD * 0.465, headLocalY + headD * 0.02, -headD * 0.18,
            0.035, headD * 0.40, headD * 0.28, mats.hair);
        break;
      case "grey_neat": // 深灰一丝不苟：贴头主发 + 分缝线 + 后脑收尾
        sphere(headPivot, "hair", 0, hairY + 0.01, 0.03, headD * 1.0, mats.hair, [0.97, 0.76, 1.01]);
        box(headPivot, "hair-part", -headD * 0.18, hairY + headD * 0.34, -headD * 0.05, 0.016, 0.014, headD * 0.72, mats.dark, [0.28, 0, 0]);
        break;
      case "wavy": // 微卷红棕：主发 + 波浪发包（胡茬在五官特征里）
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.06, mats.hair, [1.07, 0.89, 1.05]);
        sphere(headPivot, "hair-wave-l", -headD * 0.30, hairY + headD * 0.24, -headD * 0.18, headD * 0.52, mats.hair, [1, 0.72, 1]);
        break;
      case "buzz": // 极短浅金：薄发层 + 整齐发际线边缘
        sphere(headPivot, "hair", 0, hairY + headD * 0.10, 0.01, headD * 1.015, mats.hair, [0.99, 0.62, 0.99]);
        cyl(headPivot, "hairline", 0, headLocalY + headD * 0.30, 0.005, headD * 0.10, headD * 0.99, mats.hair);
        break;
      case "slicked": // 后梳黑发：向后收的主发 + 后脑发尾 + 利落鬓角
        sphere(headPivot, "hair", 0, hairY + 0.02, 0.06, headD * 1.01, mats.hair, [0.96, 0.72, 1.10]);
        sphere(headPivot, "hair-back", 0, headLocalY + headD * 0.02, headD * 0.42, headD * 0.70, mats.hair, [0.92, 1.0, 0.66]);
        for (const side of [-1, 1] as const)
          box(headPivot, `sideburn-${side}`, side * headD * 0.465, headLocalY - headD * 0.02, -headD * 0.14,
            0.035, headD * 0.44, headD * 0.26, mats.hair);
        break;
    }
    // 服装小件（逐人）
    if (leadId === "davis") // 工装胸袋
      for (const side of [-1, 1] as const)
        box(body, `chest-pocket-${side}`, side * torso * 0.33, torsoH * 0.72, -torso * 0.44, torso * 0.26, torsoH * 0.20, 0.03, mats.dark);
    if (leadId === "luca") { // 印花短袖的印花点
      const printMats = [mats.white, api.mat("print-red", "#C23B4E"), mats.accent];
      [[-0.14, 0.70], [0.10, 0.50]].forEach(([px, py], i) =>
        sphere(body, `print-${i}`, px * torso, torsoH * py, -torso * 0.49, 0.055, printMats[i], [1, 1, 0.4]));
    }
    if (leadId === "jaewon") // 队服袖条
      for (const side of [-1, 1] as const)
        box(api.armPivot(side), `sleeve-stripe-${side}`, side * torso * 0.145, -upperLen / 2, 0, 0.025, upperLen * 0.82, 0.05, mats.accent);
    if (leadId === "elian") // 口袋巾
      box(body, "pocket-square", -torso * 0.32, torsoH * 0.80, -torso * 0.45, 0.07, 0.06, 0.025, mats.white, [0, 0, 0.2]);
    // 职业配件（手持/腕部类挂肘枢轴，随肘弯曲与摆臂）
    const handR = api.handPivot(1), handL = api.handPivot(-1);
    switch (p.accessory) {
      case "camera": { // 机身 + 镜头筒 + 镜片 + 取景器 + 背带
        const cx = shoulder + 0.02, cy = torsoH * 0.62, cz = -torso * 0.42;
        box(body, "camera", cx, cy, cz, 0.30, 0.19, 0.20, mats.dark);
        cyl(body, "lens", cx, cy, cz - 0.15, 0.13, 0.135, mats.dark, [Math.PI / 2, 0, 0]);
        cyl(body, "lens-glass", cx, cy, cz - 0.215, 0.015, 0.10, api.mat("lens-glass", "#2E4A5E"), [Math.PI / 2, 0, 0]);
        box(body, "viewfinder", cx - 0.07, cy + 0.13, cz, 0.11, 0.07, 0.14, mats.dark);
        box(body, "camera-strap", shoulder * 0.42, torsoH * 0.88, -torso * 0.40, 0.045, torsoH * 0.52, 0.02, mats.dark, [0, 0, 0.5]);
        break;
      }
      case "rescue_vest": // 前后片 + 反光条 + 肩带
        box(body, "vest-front", 0, torsoH * 0.52, -torso * 0.50, torso * 0.80, torsoH * 0.66, 0.035, mats.shirt);
        box(body, "vest-back", 0, torsoH * 0.52, torso * 0.50, torso * 0.80, torsoH * 0.66, 0.035, mats.shirt);
        box(body, "vest-stripe", 0, torsoH * 0.42, -torso * 0.525, torso * 0.80, 0.055, 0.02, mats.white);        for (const side of [-1, 1] as const)
          box(body, `vest-strap-${side}`, side * torso * 0.30, torsoH * 0.90, 0, 0.09, 0.03, torso * 1.02, mats.shirt);
        break;
      case "bracelet": // 手链圈 + 珠子 + 双鼓棒
        torus(handR, "bracelet", 0, -foreLen + 0.10, 0, 0.13, 0.026, mats.accent);
        for (let i = 0; i < 2; i++) {
          const a = (i / 2) * Math.PI * 2 + 0.5;
          sphere(handR, `bracelet-bead-${i}`, Math.cos(a) * 0.065, -foreLen + 0.10, Math.sin(a) * 0.065, 0.038, mats.white);
        }
        cyl(handL, "drumstick-1", 0.02, -foreLen - 0.02, -0.10, 0.34, 0.028, mats.accent, [0.7, 0, 0.25]);
        cyl(handL, "drumstick-2", -0.03, -foreLen - 0.02, -0.10, 0.34, 0.028, mats.accent, [0.7, 0, -0.15]);
        break;
      case "mask": { // 手持面具：面片 + 眼孔 + 嘴缝
        const paper = api.mat("mask-paper", "#E8DCC4");
        sphere(handR, "mask", 0.02, -foreLen - 0.02, -0.12, 0.24, paper, [0.72, 1, 0.42]);
        for (const side of [-1, 1] as const)
          sphere(handR, `mask-eye-${side}`, 0.02 + side * 0.045, -foreLen + 0.03, -0.205, 0.032, mats.dark, [1.3, 0.6, 0.4]);
        box(handR, "mask-mouth", 0.02, -foreLen - 0.075, -0.20, 0.055, 0.012, 0.012, mats.dark);
        break;
      }
      case "headset": // 头梁 + 耳罩 + 麦克风杆
        torus(headPivot, "headset-band", 0, headLocalY + headD * 0.06, 0, headD * 1.14, 0.028, mats.dark, [0, 0, Math.PI / 2]);
        for (const side of [-1, 1] as const)
          cyl(headPivot, `earcup-${side}`, side * headD * 0.54, headLocalY, 0, 0.055, 0.115, mats.dark, [0, 0, Math.PI / 2]);
        cyl(headPivot, "mic-boom", headD * 0.42, headLocalY - headD * 0.22, -headD * 0.30, headD * 0.85, 0.018, mats.dark, [1.15, 0, -0.5]);
        break;
      case "watch": // 表带 + 表壳 + 表盘
        cyl(handL, "watch-strap", 0, -foreLen + 0.10, 0, 0.05, 0.125, mats.dark);
        box(handL, "watch-case", 0, -foreLen + 0.10, -0.055, 0.075, 0.075, 0.035, mats.accent);
        cyl(handL, "watch-face", 0, -foreLen + 0.10, -0.075, 0.012, 0.058, mats.white, [Math.PI / 2, 0, 0]);
        break;
      case "guitar": { // 上下琴身 + 音孔 + 琴颈 + 琴头
        const wood = api.mat("guitar-wood", "#9A6A42");
        sphere(body, "guitar-body-lower", 0.13, torsoH * 0.30, -torso * 0.54, 0.46, wood, [1, 1.05, 0.30]);
        sphere(body, "guitar-body-upper", 0.02, torsoH * 0.52, -torso * 0.54, 0.34, wood, [1, 1, 0.30]);
        cyl(body, "guitar-hole", 0.02, torsoH * 0.52, -torso * 0.54 - 0.055, 0.02, 0.13, mats.dark, [Math.PI / 2, 0, 0]);
        box(body, "guitar-neck", -0.20, torsoH * 0.84, -torso * 0.54, 0.065, 0.60, 0.045, mats.dark, [0, 0, 0.5]);
        box(body, "guitar-head", -0.35, torsoH * 1.10, -torso * 0.54, 0.09, 0.16, 0.05, wood, [0, 0, 0.5]);
        break;
      }
      case "glasses": // 镜圈（朝 -z）+ 鼻梁 + 镜腿到耳
        for (const side of [-1, 1] as const) {
          torus(headPivot, `glasses-${side}`, side * headD * 0.21, headLocalY + headD * 0.05, -headD * 0.50,
            0.088, 0.011, mats.dark, [Math.PI / 2, 0, 0]);
          box(headPivot, `glasses-temple-${side}`, side * headD * 0.48, headLocalY + headD * 0.09, -headD * 0.22,
            0.014, 0.014, headD * 0.58, mats.dark);
        }
        box(headPivot, "glasses-bridge", 0, headLocalY + headD * 0.09, -headD * 0.50, headD * 0.16, 0.013, 0.013, mats.dark);
        break;
      case "flower": { // 茎 + 花心 + 花瓣；另一手戒指（设定：紧张时转戒指）
        const stem = api.mat("stem", "#3E7C59");
        const petal = api.mat("petal", "#C23B4E");
        cyl(handR, "flower-stem", 0, -foreLen + 0.02, -0.10, 0.30, 0.024, stem, [0.4, 0, -0.2]);
        sphere(handR, "flower-center", 0.03, -foreLen + 0.20, -0.16, 0.055, mats.accent);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.4;
          sphere(handR, `flower-petal-${i}`, 0.03 + Math.cos(a) * 0.055, -foreLen + 0.20 + Math.sin(a) * 0.055, -0.165,
            0.065, petal, [1, 1, 0.55]);
        }        torus(handL, "ring", 0, -foreLen - 0.05, -0.01, 0.055, 0.014, mats.accent);
        break;
      }
    }
  });
  root.metadata = { ...root.metadata, assetStatus: "DEV_PROXY_LEAD", formalAssetReady: false, leadId, source: "new-design" };
  return root;
}

export type PersonHairStyle = "short" | "bun" | "long" | "cap";

export interface PersonFigureOptions {
  id: string;
  name?: string;
  /** 主色（外套）；coat 给定时以 coat 为准 */
  color?: string;
  height?: number;
  hairColor?: string;
  coat?: string;
  /** 以下均为可选覆盖；不给时按 id 稳定变化（与旧行为一致） */
  skin?: string;
  shirt?: string;
  trousers?: string;
  shoe?: string;
  hairStyle?: PersonHairStyle;
}

const PERSON_SKINS = ["#E3BFA4", "#D9B08F", "#C08A66", "#A66A48", "#8A5A3B"];
const PERSON_HAIRS = ["#241A14", "#3A2A1E", "#5A4230", "#191B1F", "#7A5C43"];
const PERSON_TROUSERS = ["#2E3A45", "#3A332C", "#4A4D52", "#5C4A3A", "#31456B"];
const PERSON_IRISES = ["#2A1A10", "#3A2A1E", "#2E4A3A", "#3E4A52"];
const PERSON_HAIR_STYLES: PersonHairStyle[] = ["short", "bun", "long", "cap"];

/**
 * 通用人物代理（玩家/NPC）：旅行者外套+背包+围巾，基础五官，肤色/发型/
 * 裤色/眉眼按 id 稳定变化（或由 options 覆盖）。
 * 面朝 -z，metadata.animate 驱动走路/待机，朝向由调用方 rotation.y 控制。
 * 诚实标注 DEV_PROXY_PERSON，formalAssetReady 恒为 false。
 */
export function createPersonFigure(scene: Scene, parent: TransformNode, opts: PersonFigureOptions, x: number, z: number): TransformNode {
  const seed = hashId(opts.id);
  const height = opts.height ?? 1.72;
  const coat = opts.coat ?? opts.color ?? "#2E7D74";
  const face: FaceSpec = {
    eyeSpacing: 0.17 + (seed % 3) * 0.012,
    eyeSize: 0.175 + ((seed >>> 7) % 3) * 0.012,
    eyeFlat: 0.80,
    iris: PERSON_IRISES[(seed >>> 9) % PERSON_IRISES.length],
    browThick: 0.017 + ((seed >>> 11) % 3) * 0.004,
    browAngle: (((seed >>> 13) % 3) - 1) * 0.09,
    browRaise: 0.01,
    noseW: 0.82, noseLen: 1.05,
    mouthW: 0.42 + ((seed >>> 15) % 3) * 0.04,
    mouthCurve: ((seed >>> 17) % 3) * 0.28,
    lip: "#9A6252", lipThick: 0.016,
  };
  const root = buildFigure(scene, parent, `person-figure-${opts.id}`, {
    height, shoulder: 0.30, torso: 0.44,
    skin: opts.skin ?? PERSON_SKINS[seed % PERSON_SKINS.length],
    hairColor: opts.hairColor ?? PERSON_HAIRS[(seed >>> 3) % PERSON_HAIRS.length],
    coat, shirt: opts.shirt ?? "#F0E6D2",
    trousers: opts.trousers ?? PERSON_TROUSERS[(seed >>> 5) % PERSON_TROUSERS.length],
    shoe: opts.shoe ?? "#8A4A2B", tilt: 0,
    face,
    cloth: { collar: "none", closure: "zipper", sleeve: "long", legWidth: 1.0, trouserCuff: false, shoeStyle: "sneaker", beltBuckle: false, coatLen: 1.0, cuffShirt: true },
  }, x, z, (api) => {
    const { box, cyl, sphere, torus, body, headPivot, headLocalY, headD, torsoH, torso, mats } = api;
    const pack = api.mat("backpack", "#D9A441");
    const scarf = api.mat("scarf", "#C23B4E");
    // 背包（背后 +z）+ 翻盖 + 前袋 + 肩带
    box(body, "backpack", 0, torsoH * 0.52, torso * 0.62, torso * 0.78, torsoH * 0.78, 0.24, pack);
    box(body, "backpack-flap", 0, torsoH * 0.82, torso * 0.66, torso * 0.80, torsoH * 0.24, 0.26, mats.coat);
    box(body, "backpack-pocket", 0, torsoH * 0.36, torso * 0.76, torso * 0.46, torsoH * 0.34, 0.06, scarf);
    for (const side of [-1, 1] as const)
      box(body, `strap-${side}`, side * torso * 0.30, torsoH * 0.62, -torso * 0.47, 0.07, torsoH * 0.62, 0.025, pack);
    // 围巾
    cyl(body, "scarf", 0, torsoH - 0.02, 0, 0.11, headD * 0.95, scarf);
    box(body, "scarf-tail", torso * 0.22, torsoH * 0.78, -torso * 0.50, 0.11, torsoH * 0.34, 0.03, scarf, [0, 0, 0.12]);
    // 发型按 id 稳定变化（或 options.hairStyle 指定）：短发/丸子头/长发/鸭舌帽
    const hairY = headLocalY + headD * 0.30;
    switch (opts.hairStyle ?? PERSON_HAIR_STYLES[seed % 4]) {
      case "short":
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.03, mats.hair, [1, 0.83, 1.01]);
        box(headPivot, "hair-fringe", headD * 0.08, headLocalY + headD * 0.35, -headD * 0.42,
          headD * 0.72, headD * 0.24, 0.04, mats.hair, [0.12, 0, -0.14]);
        break;
      case "bun":
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.01, mats.hair, [0.98, 0.84, 1]);
        sphere(headPivot, "hair-bun", 0, hairY + headD * 0.44, headD * 0.28, headD * 0.46, mats.hair);
        torus(headPivot, "hair-tie", 0, hairY + headD * 0.32, headD * 0.24, headD * 0.34, 0.022, scarf, [0.7, 0, 0]);
        break;
      case "long":
        sphere(headPivot, "hair", 0, hairY, 0.03, headD * 1.05, mats.hair, [1.02, 0.88, 1.04]);
        box(headPivot, "hair-long", 0, headLocalY - headD * 0.55, headD * 0.40, headD * 0.92, headD * 1.25, 0.07, mats.hair);
        for (const side of [-1, 1] as const)
          box(headPivot, `hair-side-${side}`, side * headD * 0.47, headLocalY - headD * 0.28, -headD * 0.05,
            0.04, headD * 0.95, headD * 0.55, mats.hair);
        break;
      case "cap":
        sphere(headPivot, "hair", 0, hairY, 0.04, headD * 0.99, mats.hair, [0.96, 0.72, 1]);
        sphere(headPivot, "cap", 0, hairY + headD * 0.10, 0.01, headD * 1.07, mats.coat, [1, 0.62, 1]);
        box(headPivot, "cap-brim", 0, headLocalY + headD * 0.34, -headD * 0.58, headD * 0.78, 0.03, headD * 0.42, mats.coat);
        sphere(headPivot, "cap-button", 0, hairY + headD * 0.40, 0.01, 0.035, mats.accent);
        break;
    }
  });
  root.metadata = { ...root.metadata, assetStatus: "DEV_PROXY_PERSON", formalAssetReady: false, personId: opts.id, name: opts.name };
  return root;
}
