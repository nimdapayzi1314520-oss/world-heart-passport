/**
 * 《世界心动护照》第三人称 3D 主世界（3D 化返工）。
 *
 * 只负责渲染、移动、镜头与走近检测，不碰剧情判定：
 * - 城市街区由 createNineRouteVenue(venueKey) 提供，bounds/obstacles/spawn 以其返回为准；
 * - 互动点/人物由协调者按 World3DTypes 契约传入，变化时按 id 增删同步，不重建引擎；
 * - 走近 2.3m 内的最近互动点高亮，点按钮 / 按 E / 空格回调 onInteract。
 *
 * 人物：男主用 createLeadFigure；玩家与 NPC 用 LeadFigure 新增的
 * createPersonFigure(scene, parent, {id,color,height,hairColor,coat}, x, z)，
 * 人物节点 metadata.animate(dt, moving, phase) 驱动走路/待机（不存在时容错，
 * 用轻微呼吸浮动代替）。createPersonFigure 异常时自动退回本文件内的
 * 程序化兜底人物（带走路摆臂），保证世界始终可玩。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { clampWalkable, createNavigationRuntime, type NavigationRuntime } from "../game/NavigationSystem";
import {
  createBabylonCanvasResizeCoordinator,
  type BabylonCanvasResizeCoordinator,
} from "../game/BabylonCanvasResize";
import { turnYaw, walkDirection, wrapYaw } from "./WorldLook";
import { createNineRouteVenue } from "./NineRouteVenue";
import { createLeadFigure, createPersonFigure, type PersonFigureOptions } from "./LeadFigure";
import { loadLeadModel, type LeadModelHandle } from "./LeadModels";
import { normalizeAvatar, type AvatarDescriptor } from "../game/AvatarDescriptor";
import type { WorldInteractionPoint, WorldPerson, WorldPointKind } from "./World3DTypes";
import "./world3d.css";

export interface World3DGameProps {
  venueKey: string;
  cityLabel: string;
  objective: string;
  dayLabel: string;
  points: readonly WorldInteractionPoint[];
  people: readonly WorldPerson[];
  playerName: string;
  /** 旅行者外观（原版 AvatarDescriptor）；缺省/旧档用默认外观。 */
  avatar?: AvatarDescriptor;
  paused: boolean;
  transitionText?: string | null;
  onInteract: (point: WorldInteractionPoint) => void;
  onOpenMenu: () => void;
}

/* ------------------------------------------------------------------ 常量 */

const WALK_SPEED = 3.4; // m/s
const INTERACT_RADIUS = 2.3;
const PERSON_BLOCK_RADIUS = 0.45;
const PLAYER_AGENT_RADIUS = 0.35;
const CAMERA_DISTANCE = 7.5;
const CAMERA_HEIGHT = 4.2;
const CAMERA_TARGET_HEIGHT = 1.4;
const GOLD = "#F2C14E";

const KIND_MARKER: Record<WorldPointKind, string> = {
  story: "★",
  travel: "✈",
  advance: "▶",
  intro: "♥",
  explore: "◎",
  venue: "⌂",
  npc: "◉",
  lead: "♥",
  date: "♥",
  festival: "✺",
  treasure: "✦",
  activity: "✦",
  phone: "☎",
};

const NPC_COATS = ["#7A8B99", "#A26769", "#5E8C61", "#74628A", "#B07D4F", "#4E7FA0", "#96705A", "#5F7A72"];
const NPC_HAIR = ["#2B2118", "#4A3220", "#191B1F", "#6B4A2B", "#8A8D91"];
const SKIN_TONES = ["#E3BFA4", "#D9B08F", "#C08A66", "#A66A48", "#DCA987"];

const hashOf = (text: string): number => {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return hash;
};
const pick = <T,>(list: readonly T[], seed: string): T => list[hashOf(seed) % list.length];

const safeColor = (hex: string | undefined, fallback: string): Color3 => {
  try {
    return Color3.FromHexString(hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback);
  } catch {
    return Color3.FromHexString(fallback);
  }
};

/** 平滑转角（最短弧），factor 为本帧插值比例。 */
const turnToward = (current: number, target: number, factor: number): number =>
  wrapYaw(current + wrapYaw(target - current) * Math.min(1, Math.max(0, factor)));

/* ------------------------------------------------- createPersonFigure 契约 */

interface PersonFigureParams extends PersonFigureOptions {
  id: string;
  color: string;
  height: number;
  hairColor: string;
  coat: string;
  /** createPersonFigure 的可选覆盖（新版 LeadFigure 支持，旧版忽略） */
  skin?: string;
  trousers?: string;
  shoe?: string;
  hairStyle?: "short" | "bun" | "long" | "cap";
  /** 以下仅供本文件兜底人物与材质后处理使用，createPersonFigure 忽略。 */
  skinColor?: string;
  shoeColor?: string;
  trousersColor?: string;
  avatarGender?: AvatarDescriptor["gender"];
  avatarHairId?: string;
  avatarFaceId?: string;
  passportStrap?: boolean;
}

/* 旅行者外观映射：色板与原版 TravelerStudio 一致。
   createPersonFigure 只收 id/color/height/hairColor/coat，肤色/鞋色/裤色
   在本文件内对生成后的人物材质做后处理，发型靠 id 种子选剪影再微调，
   不改 LeadFigure.ts。 */
const AVATAR_SKIN: Record<AvatarDescriptor["skinTone"], string> = {
  light: "#e7b89c", medium: "#ae745b", deep: "#774537",
};
const AVATAR_HAIR: Record<AvatarDescriptor["hairColor"], string> = {
  black: "#171923", brown: "#653e2c", dark_ash: "#514d53", blonde: "#d9b378",
};
const AVATAR_OUTFIT: Record<AvatarDescriptor["outfitId"], string> = {
  travel_denim: "#305782", smart_casual: "#894830", street_layer: "#297268",
};
const AVATAR_TROUSERS: Record<AvatarDescriptor["outfitId"], string> = {
  travel_denim: "#24344d", smart_casual: "#2e2a26", street_layer: "#22333a",
};
const AVATAR_SHOE: Record<AvatarDescriptor["shoeId"], string> = {
  travel_boot: "#654032", smart_loafer: "#171b20", street_sneaker: "#ede8db",
};
/** LeadFigure 人物发型剪影按 hash(id)%4 选：0 短发 / 1 丸子头 / 2 长发 / 3 鸭舌帽。 */
const AVATAR_HAIR_SILHOUETTE: Record<string, number> = {
  short_clean: 0, side_part: 0, tied_back: 1, soft_bob: 2,
};

function playerFigureParams(avatar: AvatarDescriptor, playerName: string): PersonFigureParams {
  const silhouette = AVATAR_HAIR_SILHOUETTE[avatar.hairId] ?? 0;
  let id = `player-${avatar.hairId}`;
  for (let n = 0; hashOf(id) % 4 !== silhouette; n += 1) id = `player-${avatar.hairId}-${n}`;
  const outfit = AVATAR_OUTFIT[avatar.outfitId];
  return {
    id,
    name: playerName,
    color: outfit,
    coat: outfit,
    height: avatar.gender === "female" ? 1.63 : 1.72,
    hairColor: AVATAR_HAIR[avatar.hairColor],
    skin: AVATAR_SKIN[avatar.skinTone],
    trousers: AVATAR_TROUSERS[avatar.outfitId],
    shoe: AVATAR_SHOE[avatar.shoeId],
    hairStyle: avatar.hairId === "tied_back" ? "bun" : avatar.hairId === "soft_bob" ? "long" : "short",
    skinColor: AVATAR_SKIN[avatar.skinTone],
    shoeColor: AVATAR_SHOE[avatar.shoeId],
    trousersColor: AVATAR_TROUSERS[avatar.outfitId],
    avatarGender: avatar.gender,
    avatarHairId: avatar.hairId,
    avatarFaceId: avatar.faceId,
    passportStrap: avatar.accessories.includes("passport_strap"),
  };
}

/** 对 createPersonFigure 生成的人物做外观后处理：肤色/鞋色/裤色材质、
 *  脸型宽窄、侧分/短波波的发型微调、护照肩带。兜底人物已按参数自带配色，
 *  这里只补肩带。 */
function applyAvatarAppearance(scene: Scene, figure: TransformNode, params: PersonFigureParams): void {
  const recolor = (materialName: string, hex?: string) => {
    if (!hex) return;
    figure.getChildMeshes().forEach((mesh) => {
      const material = mesh.material as StandardMaterial | null;
      if (material && material.name.endsWith(`/${materialName}`)) {
        material.diffuseColor = safeColor(hex, "#888888");
      }
    });
  };
  recolor("skin", params.skinColor);
  recolor("shoe", params.shoeColor);
  recolor("trousers", params.trousersColor);
  // 兜底人物已按参数自带发型/脸型微调，避免重复偏移
  const fallback = (figure.metadata as { assetStatus?: string } | null | undefined)?.assetStatus ===
    "DEV_PROXY_PERSON_FALLBACK";
  if (!fallback) figure.getChildMeshes().forEach((mesh) => {
    if (mesh.name.endsWith("/head")) {
      mesh.scaling.x = params.avatarFaceId?.endsWith("_b") ? 1.02 : 0.9;
    } else if (mesh.name.endsWith("/hair") && params.avatarHairId === "side_part") {
      mesh.position.x += 0.028;
      mesh.scaling.x = 1.14;
      mesh.rotation.z = -0.08;
    } else if (mesh.name.endsWith("/hair-long") && params.avatarHairId === "soft_bob") {
      // 长发剪影收短成齐颊短波波
      mesh.scaling.y = 0.62;
      mesh.position.y += 0.045;
      mesh.scaling.x = 1.08;
    }
  });
  if (params.passportStrap) {
    const body = figure.getChildTransformNodes().find((node) => node.name.endsWith("/body"));
    if (body) {
      const strapMat = new StandardMaterial("world3d-passport-strap", scene);
      strapMat.diffuseColor = Color3.FromHexString("#6b1d2a");
      strapMat.specularColor = new Color3(0.06, 0.06, 0.06);
      const strap = MeshBuilder.CreateBox(
        "world3d-passport-strap-box",
        { width: 0.07, height: params.height * 0.36, depth: 0.03 },
        scene,
      );
      strap.material = strapMat;
      strap.position.set(0, params.height * 0.17, -0.24);
      strap.rotation.z = 0.62;
      strap.parent = body;
      strap.isPickable = false;
    }
  }
}
type AnimateFn = (dt: number, moving: boolean, phase: number) => void;

const animateOf = (node: TransformNode): AnimateFn | undefined => {
  const fn = (node.metadata as { animate?: unknown } | null | undefined)?.animate;
  return typeof fn === "function" ? (fn as AnimateFn) : undefined;
};

/**
 * 兜底程序化人物（createPersonFigure 未落地/失败时使用）。
 * 面朝 -z（与 LeadFigure 一致），metadata.animate 摆臂摆腿 + 待机呼吸。
 */
function buildFallbackPerson(
  scene: Scene,
  parent: TransformNode,
  params: PersonFigureParams,
  x: number,
  z: number,
): TransformNode {
  const key = `world3d-person-${params.id}`;
  const root = new TransformNode(key, scene);
  root.parent = parent;
  root.position.set(x, 0, z);
  const mat = (id: string, hex: string) => {
    const m = new StandardMaterial(`${key}/${id}`, scene);
    m.diffuseColor = safeColor(hex, "#888888");
    m.specularColor = new Color3(0.06, 0.06, 0.06);
    return m;
  };
  const coat = mat("coat", params.coat);
  const accent = mat("accent", params.color);
  const hair = mat("hair", params.hairColor);
  const skin = mat("skin", params.skinColor ?? pick(SKIN_TONES, params.id));
  const trousers = mat("trousers", params.trousersColor ?? "#2E3440");
  const shoe = mat("shoe", params.shoeColor ?? "#1C1F24");
  const dark = mat("dark", "#1C1F24");

  const h = params.height;
  const legH = h * 0.46;
  const torsoH = h * 0.34;
  const headD = h * 0.125;
  const hipY = legH;
  const shoulderY = legH + torsoH;
  const headY = shoulderY + headD * 0.62;

  const body = new TransformNode(`${key}/body`, scene);
  body.parent = root;
  const add = (mesh: AbstractMesh, node: TransformNode, px: number, py: number, pz: number) => {
    mesh.position.set(px, py, pz);
    mesh.parent = node;
    mesh.isPickable = false;
    return mesh;
  };
  const cyl = (id: string, height: number, diameter: number, m: StandardMaterial) => {
    const o = MeshBuilder.CreateCylinder(`${key}/${id}`, { height, diameter, tessellation: 10 }, scene);
    o.material = m;
    return o;
  };
  const box = (id: string, w: number, bh: number, d: number, m: StandardMaterial) => {
    const o = MeshBuilder.CreateBox(`${key}/${id}`, { width: w, height: bh, depth: d }, scene);
    o.material = m;
    return o;
  };
  const sphere = (id: string, diameter: number, m: StandardMaterial) => {
    const o = MeshBuilder.CreateSphere(`${key}/${id}`, { diameter, segments: 10 }, scene);
    o.material = m;
    return o;
  };

  // 腿（髋部枢轴，摆动走路）
  const legs: TransformNode[] = [];
  for (const side of [-1, 1]) {
    const pivot = new TransformNode(`${key}/leg-pivot-${side}`, scene);
    pivot.parent = body;
    pivot.position.set(side * 0.11, hipY, 0);
    add(cyl(`leg-${side}`, legH, 0.15, trousers), pivot, 0, -legH / 2, 0);
    add(box(`shoe-${side}`, 0.13, 0.1, 0.3, shoe), pivot, 0, -legH + 0.05, -0.05);
    legs.push(pivot);
  }
  // 躯干 + 衬衫面
  add(cyl("torso", torsoH, 0.46, coat), body, 0, hipY + torsoH / 2, 0);
  add(box("shirt-panel", 0.2, torsoH * 0.72, 0.04, accent), body, 0, hipY + torsoH * 0.55, -0.21);
  if (params.id.startsWith("player")) {
    // 女性旅行者裙摆，剪影区别于 NPC；发型按 avatar 区分
    if (params.avatarGender === "female") {
      const skirt = MeshBuilder.CreateCylinder(
        `${key}/skirt`,
        { height: 0.44, diameterTop: 0.36, diameterBottom: 0.64, tessellation: 14 },
        scene,
      );
      skirt.material = accent;
      add(skirt, body, 0, hipY + 0.08, 0);
    }
    if (params.avatarHairId === "tied_back") {
      const ponytail = cyl("ponytail", 0.42, 0.11, hair);
      ponytail.rotation.x = 0.35;
      add(ponytail, body, 0, headY - 0.12, 0.16);
      add(sphere("hair-bun", 0.13, hair), body, 0, headY + headD * 0.42, 0.1);
    } else if (params.avatarHairId === "soft_bob") {
      for (const side of [-1, 1]) {
        add(box(`bob-side-${side}`, 0.07, headD * 1.05, headD * 0.9, hair), body, side * headD * 0.5, headY - headD * 0.18, 0.02);
      }
    }
  }
  // 手臂（肩部枢轴）
  const arms: TransformNode[] = [];
  for (const side of [-1, 1]) {
    const pivot = new TransformNode(`${key}/arm-pivot-${side}`, scene);
    pivot.parent = body;
    pivot.position.set(side * 0.3, shoulderY - 0.06, 0);
    pivot.rotation.z = side * 0.12;
    add(cyl(`arm-${side}`, torsoH * 0.92, 0.13, coat), pivot, 0, -torsoH * 0.42, 0);
    add(sphere(`hand-${side}`, 0.11, skin), pivot, 0, -torsoH * 0.9, 0);
    arms.push(pivot);
  }
  // 头与头发（面朝 -z）
  add(cyl("neck", 0.12, headD * 0.42, skin), body, 0, shoulderY + 0.03, 0);
  add(sphere("head", headD, skin), body, 0, headY, 0);
  for (const side of [-1, 1]) {
    add(sphere(`eye-${side}`, 0.032, dark), body, side * headD * 0.18, headY + headD * 0.04, -headD * 0.46);
  }
  const hairCap = sphere("hair", headD * 1.04, hair);
  hairCap.scaling.set(params.avatarHairId === "side_part" ? 1.14 : 1, 0.82, 1);
  if (params.avatarHairId === "side_part") hairCap.rotation.z = -0.08;
  add(hairCap, body, params.avatarHairId === "side_part" ? 0.028 : 0, headY + headD * 0.3, 0.03);

  const animate: AnimateFn = (_dt, moving, phase) => {
    const swing = Math.sin(phase) * (moving ? 0.55 : 0.045);
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.8;
    arms[1].rotation.x = swing * 0.8;
    body.position.y = moving ? Math.abs(Math.sin(phase)) * 0.05 : Math.sin(phase) * 0.012;
    body.rotation.z = moving ? Math.sin(phase) * 0.03 : 0;
  };
  root.metadata = { animate, assetStatus: "DEV_PROXY_PERSON_FALLBACK", formalAssetReady: false };
  return root;
}

function createPerson(
  scene: Scene,
  parent: TransformNode,
  params: PersonFigureParams,
  x: number,
  z: number,
): TransformNode {
  try {
    const node = createPersonFigure(scene, parent, params, x, z);
    if (node) return node;
  } catch (error) {
    console.warn("[World3DGame] createPersonFigure 失败，改用兜底人物", error);
  }
  return buildFallbackPerson(scene, parent, params, x, z);
}

const isFallbackFigure = (node: TransformNode): boolean =>
  (node.metadata as { assetStatus?: string } | null | undefined)?.assetStatus ===
  "DEV_PROXY_PERSON_FALLBACK";

/* ---------------------------------------------------------------- 名字牌 */

interface Nameplate {
  mesh: AbstractMesh;
  dispose(): void;
}

/** 头顶名字牌：DynamicTexture + billboard 平面，中文清晰，重要点金色。 */
function createNameplate(
  scene: Scene,
  text: string,
  options: { gold?: boolean; accent?: string; width?: number } = {},
): Nameplate {
  const texW = 512;
  const texH = 112;
  const texture = new DynamicTexture(`world3d-plate-${text}`, { width: texW, height: texH }, scene, true);
  texture.hasAlpha = true;
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, texW, texH);
  const fontFamily = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
  let fontSize = 46;
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  const measured = ctx.measureText(text).width;
  if (measured > texW - 72) {
    fontSize = Math.max(26, Math.floor((fontSize * (texW - 72)) / measured));
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
  }
  // 药丸底板
  const padX = 18;
  const padY = 14;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(padX, padY, texW - padX * 2, texH - padY * 2, (texH - padY * 2) / 2);
  } else {
    ctx.rect(padX, padY, texW - padX * 2, texH - padY * 2);
  }
  ctx.fillStyle = options.gold ? "rgba(43,32,10,0.88)" : "rgba(13,20,34,0.82)";
  ctx.fill();
  ctx.lineWidth = options.gold ? 5 : 3;
  ctx.strokeStyle = options.gold ? GOLD : options.accent ?? "rgba(255,255,255,0.4)";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = options.gold ? "#FFD97A" : "#FFFFFF";
  ctx.fillText(text, texW / 2, texH / 2 + 2);
  texture.update();

  const width = options.width ?? Math.min(3.0, Math.max(1.6, 1.35 + text.length * 0.13));
  const mesh = MeshBuilder.CreatePlane(
    `world3d-plate-mesh-${text}`,
    { width, height: (width * texH) / texW },
    scene,
  );
  const material = new StandardMaterial(`world3d-plate-mat-${text}`, scene);
  material.diffuseTexture = texture;
  material.diffuseColor = Color3.White();
  material.emissiveColor = Color3.White();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  material.useAlphaFromDiffuseTexture = true;
  material.backFaceCulling = false;
  material.fogEnabled = false;
  mesh.material = material;
  mesh.billboardMode = Mesh.BILLBOARDMODE_Y;
  mesh.isPickable = false;
  mesh.alphaIndex = 8;
  return {
    mesh,
    dispose() {
      mesh.dispose(false, true); // 连带材质与纹理
    },
  };
}

/** 重要点感叹号徽章纹理（全场景共享一张，勿随单个标记释放）。 */
function createBangTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture("world3d-bang", { width: 128, height: 128 }, scene, true);
  texture.hasAlpha = true;
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(242,193,78,0.96)";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(58,42,8,0.9)";
  ctx.stroke();
  ctx.font = '900 74px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#3A2A08";
  ctx.fillText("!", 64, 68);
  texture.update();
  return texture;
}

function unlitMaterial(scene: Scene, name: string, color: Color3, alpha = 1): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = color;
  material.emissiveColor = color.scale(0.55);
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  material.alpha = alpha;
  material.fogEnabled = false;
  return material;
}

/** 脚下柔和阴影盘，让人物“站”在地面上。 */
function createBlobShadow(scene: Scene, parent: TransformNode, diameter = 0.74): AbstractMesh {
  const disc = MeshBuilder.CreateCylinder(
    "world3d-blob-shadow",
    { height: 0.02, diameter, tessellation: 20 },
    scene,
  );
  disc.material = unlitMaterial(scene, "world3d-blob-shadow-mat", new Color3(0.02, 0.03, 0.05), 0.3);
  disc.position.y = 0.015;
  disc.parent = parent;
  disc.isPickable = false;
  disc.alphaIndex = 1;
  return disc;
}

/* ------------------------------------------------------------ 世界运行时 */

interface PointEntry {
  point: WorldInteractionPoint;
  root: TransformNode;
  ring: AbstractMesh;
  discMaterial: StandardMaterial;
  marker: AbstractMesh;
  plate: Nameplate;
  pillarMaterial?: StandardMaterial;
  bang?: AbstractMesh;
  phase: number;
  signature: string;
  dispose(): void;
}

interface PersonEntry {
  person: WorldPerson;
  root: TransformNode;
  animate?: AnimateFn;
  /** 候选 GLB 模型句柄（异步加载成功后替换程序化代理） */
  model?: LeadModelHandle;
  disposed?: boolean;
  markerMesh?: AbstractMesh;
  markerBaseY: number;
  phase: number;
  signature: string;
  dispose(): void;
}

interface StepInput {
  /** 屏幕相对输入：x 右为正，z 前为正，模长 ≤1（模拟量） */
  ix: number;
  iz: number;
  paused: boolean;
  aspect: number;
}

interface WorldRuntime {
  syncPoints(points: readonly WorldInteractionPoint[]): void;
  syncPeople(people: readonly WorldPerson[]): void;
  setPlayerName(name: string): void;
  /** 读档/新建后外观变化时原地重建玩家人物，位置与朝向不变。 */
  setPlayerAvatar(avatar: AvatarDescriptor): void;
  /** 拖动画面时由组件写入期望镜头 yaw */
  desiredYaw: number;
  /** 主线指引：相对镜头方向的箭头角度（度，0=正前方）与距离（米） */
  guideTo(point: WorldInteractionPoint): { angle: number; dist: number };
  step(dt: number, input: StepInput, render?: boolean): void;
  dispose(): void;
}

function buildWorld(
  scene: Scene,
  venueKey: string,
  playerName: string,
  avatar: AvatarDescriptor,
  onNearChange: (pointId: string | null) => void,
): WorldRuntime {
  scene.clearColor = Color4.FromHexString("#8fb6d9ff");
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = Color3.FromHexString("#8fb6d9");
  scene.fogDensity = 0.014;

  const venue = createNineRouteVenue(scene, venueKey);
  const bangTexture = createBangTexture(scene);

  // venue 自带灯光只照 venue 网格（includedOnlyMeshes），人物需自带灯光，
  // 并同样限定照射范围，避免把街区打过曝。
  const hemi = new HemisphericLight("world3d-hemi", new Vector3(-0.25, 1, -0.35), scene);
  hemi.diffuse = Color3.FromHexString("#FFF2DF");
  hemi.groundColor = Color3.FromHexString("#5A6A7A");
  hemi.specular = Color3.Black();
  hemi.intensity = 0.95;
  const sun = new DirectionalLight("world3d-sun", new Vector3(-0.45, -1, -0.3), scene);
  sun.diffuse = Color3.FromHexString("#FFE3B8");
  sun.specular = Color3.Black();
  sun.intensity = 0.55;

  const camera = new FreeCamera("world3d-camera", new Vector3(0, CAMERA_HEIGHT, 0), scene);
  camera.minZ = 0.1;
  camera.maxZ = 90;
  camera.fov = 0.8;
  scene.activeCamera = camera;

  /* 玩家：按 avatar 外观生成（肤色/发色/服装/鞋色/身高/发型），
     出生在 venue.spawn，面朝街区深处（+z） */
  const playerRoot = new TransformNode("world3d-player", scene);
  let playerFigure: TransformNode | null = null;
  let playerAnimate: AnimateFn | undefined;
  let playerHeight = 1.72;
  let currentPlayerName = playerName;
  let backpackGroup: TransformNode | null = null;
  // createPersonFigure 自带背包+围巾；只有兜底人物需要补背包
  const syncFallbackBackpack = (needed: boolean) => {
    if (!needed) {
      backpackGroup?.dispose(false, true);
      backpackGroup = null;
      return;
    }
    if (backpackGroup) return;
    backpackGroup = new TransformNode("world3d-backpack-group", scene);
    backpackGroup.parent = playerRoot;
    const packMat = new StandardMaterial("world3d-backpack", scene);
    packMat.diffuseColor = Color3.FromHexString("#2E7D74");
    packMat.specularColor = new Color3(0.06, 0.06, 0.06);
    const flapMat = new StandardMaterial("world3d-backpack-flap", scene);
    flapMat.diffuseColor = Color3.FromHexString("#F2C14E");
    flapMat.specularColor = new Color3(0.06, 0.06, 0.06);
    const pack = MeshBuilder.CreateBox("world3d-backpack-box", { width: 0.38, height: 0.48, depth: 0.2 }, scene);
    pack.material = packMat;
    pack.position.set(0, 1.04, 0.31);
    pack.parent = backpackGroup;
    pack.isPickable = false;
    const flap = MeshBuilder.CreateBox("world3d-backpack-flap-box", { width: 0.4, height: 0.16, depth: 0.22 }, scene);
    flap.material = flapMat;
    flap.position.set(0, 1.3, 0.31);
    flap.parent = backpackGroup;
    flap.isPickable = false;
    const roll = MeshBuilder.CreateCylinder(
      "world3d-bedroll",
      { height: 0.44, diameter: 0.17, tessellation: 12 },
      scene,
    );
    roll.material = flapMat;
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.44, 0.31);
    roll.parent = backpackGroup;
    roll.isPickable = false;
    const pocket = MeshBuilder.CreateBox("world3d-backpack-pocket", { width: 0.24, height: 0.2, depth: 0.06 }, scene);
    pocket.material = flapMat;
    pocket.position.set(0, 0.94, 0.43);
    pocket.parent = backpackGroup;
    pocket.isPickable = false;
  };
  const buildPlayerFigure = (nextAvatar: AvatarDescriptor) => {
    const params = playerFigureParams(normalizeAvatar(nextAvatar), currentPlayerName);
    playerFigure?.dispose(false, true);
    playerFigure = createPerson(scene, playerRoot, params, 0, 0);
    applyAvatarAppearance(scene, playerFigure, params);
    playerAnimate = animateOf(playerFigure);
    playerHeight = params.height;
    syncFallbackBackpack(isFallbackFigure(playerFigure));
  };
  buildPlayerFigure(avatar);
  createBlobShadow(scene, playerRoot, 0.8);
  let playerPlate: Nameplate | null = null;
  const setPlayerName = (name: string) => {
    currentPlayerName = name;
    playerPlate?.dispose();
    playerPlate = createNameplate(scene, name || "我", { accent: "#F2A65A", width: 1.35 });
    playerPlate.mesh.position.y = playerHeight + 0.42;
    playerPlate.mesh.parent = playerRoot;
  };
  setPlayerName(playerName);

  const state = {
    playerPos: { x: venue.spawn.x, z: venue.spawn.z },
    playerYaw: Math.PI, // 模型面朝 -z，转 π 后面朝 +z（街区深处）
    camYaw: 0,
    desiredYaw: 0,
    camPos: new Vector3(venue.spawn.x, CAMERA_HEIGHT, venue.spawn.z - CAMERA_DISTANCE),
    phase: 0,
    time: 0,
    nearId: null as string | null,
  };
  playerRoot.position.set(state.playerPos.x, 0, state.playerPos.z);
  playerRoot.rotation.y = state.playerYaw;
  camera.position.copyFrom(state.camPos);
  camera.setTarget(new Vector3(state.playerPos.x, CAMERA_TARGET_HEIGHT, state.playerPos.z));

  const pointEntries = new Map<string, PointEntry>();
  const personEntries = new Map<string, PersonEntry>();
  let nav: NavigationRuntime = createNavigationRuntime({
    mode: "ENGINEERING_BOUNDS",
    bounds: venue.bounds,
    blockedZones: [...venue.obstacles],
    agentRadius: PLAYER_AGENT_RADIUS,
  });

  const refreshNav = () => {
    nav = createNavigationRuntime({
      mode: "ENGINEERING_BOUNDS",
      bounds: venue.bounds,
      blockedZones: [
        ...venue.obstacles,
        ...Array.from(personEntries.values()).map((entry) => ({
          minX: entry.root.position.x - PERSON_BLOCK_RADIUS,
          maxX: entry.root.position.x + PERSON_BLOCK_RADIUS,
          minZ: entry.root.position.z - PERSON_BLOCK_RADIUS,
          maxZ: entry.root.position.z + PERSON_BLOCK_RADIUS,
        })),
      ],
      agentRadius: PLAYER_AGENT_RADIUS,
    });
  };

  const refreshLightMeshes = () => {
    const meshes: AbstractMesh[] = [...playerRoot.getChildMeshes()];
    personEntries.forEach((entry) => meshes.push(...entry.root.getChildMeshes()));
    hemi.includedOnlyMeshes = meshes;
    sun.includedOnlyMeshes = meshes;
  };

  /* ---------------------------------------------------------- 互动点标记 */
  const createPointEntry = (point: WorldInteractionPoint): PointEntry => {
    const root = new TransformNode(`world3d-point-${point.id}`, scene);
    root.position.set(point.x, 0, point.z);
    const baseColor = point.disabled
      ? Color3.FromHexString("#8A93A3")
      : safeColor(point.color, GOLD);
    const accent = point.important && !point.disabled ? Color3.FromHexString(GOLD) : baseColor;

    // 地面光环 + 柔光盘
    const discMaterial = unlitMaterial(scene, `world3d-point-disc-${point.id}`, accent, point.disabled ? 0.12 : 0.28);
    const disc = MeshBuilder.CreateCylinder(
      `world3d-point-disc-mesh-${point.id}`,
      { height: 0.03, diameter: 1.1, tessellation: 28 },
      scene,
    );
    disc.material = discMaterial;
    disc.position.y = 0.02;
    disc.parent = root;
    disc.isPickable = false;
    disc.alphaIndex = 2;

    const ringMaterial = unlitMaterial(scene, `world3d-point-ring-${point.id}`, accent, point.disabled ? 0.45 : 0.95);
    const ring = MeshBuilder.CreateTorus(
      `world3d-point-ring-mesh-${point.id}`,
      { diameter: 1.18, thickness: 0.07, tessellation: 36 },
      scene,
    );
    ring.material = ringMaterial;
    ring.position.y = 0.055;
    ring.parent = root;
    ring.isPickable = false;
    ring.alphaIndex = 3;

    // 浮动菱形标记
    const markerMaterial = unlitMaterial(scene, `world3d-point-marker-${point.id}`, accent, point.disabled ? 0.5 : 1);
    const marker = MeshBuilder.CreatePolyhedron(
      `world3d-point-marker-mesh-${point.id}`,
      { type: 1, size: point.important ? 0.26 : 0.2 },
      scene,
    );
    marker.material = markerMaterial;
    marker.position.y = 1.62;
    marker.parent = root;
    marker.isPickable = false;

    // 重要点：半透明光柱 + 感叹号徽章
    let pillarMaterial: StandardMaterial | undefined;
    let bang: AbstractMesh | undefined;
    let bangMaterial: StandardMaterial | undefined;
    if (point.important && !point.disabled) {
      pillarMaterial = unlitMaterial(scene, `world3d-point-pillar-${point.id}`, accent, 0.15);
      pillarMaterial.backFaceCulling = false;
      pillarMaterial.disableDepthWrite = true;
      const pillar = MeshBuilder.CreateCylinder(
        `world3d-point-pillar-mesh-${point.id}`,
        { height: 5.4, diameter: 0.85, tessellation: 20 },
        scene,
      );
      pillar.material = pillarMaterial;
      pillar.position.y = 2.7;
      pillar.parent = root;
      pillar.isPickable = false;
      pillar.alphaIndex = 1;

      bangMaterial = new StandardMaterial(`world3d-point-bang-${point.id}`, scene);
      bangMaterial.diffuseTexture = bangTexture;
      bangMaterial.diffuseColor = Color3.White();
      bangMaterial.emissiveColor = Color3.White();
      bangMaterial.specularColor = Color3.Black();
      bangMaterial.disableLighting = true;
      bangMaterial.useAlphaFromDiffuseTexture = true;
      bangMaterial.backFaceCulling = false;
      bangMaterial.fogEnabled = false;
      bang = MeshBuilder.CreatePlane(`world3d-point-bang-mesh-${point.id}`, { width: 0.5, height: 0.5 }, scene);
      bang.material = bangMaterial;
      bang.position.y = 3.18;
      bang.parent = root;
      bang.billboardMode = Mesh.BILLBOARDMODE_Y;
      bang.isPickable = false;
      bang.alphaIndex = 9;
    }

    const plate = createNameplate(scene, point.label, {
      gold: Boolean(point.important && !point.disabled),
      accent: point.disabled ? "rgba(255,255,255,0.25)" : point.color,
    });
    plate.mesh.position.y = 2.48;
    plate.mesh.parent = root;

    return {
      point,
      root,
      ring,
      discMaterial,
      marker,
      plate,
      pillarMaterial,
      bang,
      phase: (hashOf(point.id) % 628) / 100,
      signature: "",
      dispose() {
        plate.dispose();
        // bang 与共享纹理：只释放自身网格与材质，不释放共享纹理
        bang?.dispose(false, false);
        bangMaterial?.dispose();
        root.dispose(false, true);
      },
    };
  };

  const pointSignature = (point: WorldInteractionPoint): string =>
    JSON.stringify([point.label, point.color, point.important ?? false, point.marker ?? "", point.disabled ?? false, point.kind]);

  const applyHighlight = (entry: PointEntry | undefined, highlighted: boolean) => {
    if (!entry) return;
    const s = highlighted ? 1.28 : 1;
    entry.ring.scaling.set(s, 1, s);
    const markerScale = highlighted ? 1.35 : 1;
    entry.marker.scaling.set(markerScale, markerScale, markerScale);
    const plateScale = highlighted ? 1.14 : 1;
    entry.plate.mesh.scaling.set(plateScale, plateScale, plateScale);
    entry.discMaterial.alpha = entry.point.disabled ? 0.12 : highlighted ? 0.52 : 0.28;
  };

  const syncPoints = (points: readonly WorldInteractionPoint[]) => {
    const seen = new Set<string>();
    for (const point of points) {
      seen.add(point.id);
      const signature = pointSignature(point);
      const existing = pointEntries.get(point.id);
      if (existing && existing.signature === signature) {
        existing.point = point;
        existing.root.position.set(point.x, 0, point.z);
        continue;
      }
      if (existing) {
        existing.dispose();
        pointEntries.delete(point.id);
      }
      const entry = createPointEntry(point);
      entry.signature = signature;
      pointEntries.set(point.id, entry);
      if (state.nearId === point.id) applyHighlight(entry, true);
    }
    Array.from(pointEntries.entries()).forEach(([id, entry]) => {
      if (!seen.has(id)) {
        entry.dispose();
        pointEntries.delete(id);
        if (state.nearId === id) {
          state.nearId = null;
          onNearChange(null);
        }
      }
    });
  };

  /* -------------------------------------------------------------- 人物 */
  const createPersonEntry = (person: WorldPerson): PersonEntry => {
    const root = new TransformNode(`world3d-person-root-${person.id}`, scene);
    root.position.set(person.x, 0, person.z);
    let figure: TransformNode | undefined;
    let plateY = 2.24;
    if (person.leadId) {
      figure = createLeadFigure(scene, root, person.leadId, 0, 0);
      plateY = 2.3;
    }
    if (!figure) {
      const coat = person.color ?? pick(NPC_COATS, person.id);
      const height = 1.7 + (hashOf(person.id) % 13) / 100;
      figure = createPerson(
        scene,
        root,
        {
          id: person.id,
          name: person.name,
          color: coat,
          height,
          hairColor: pick(NPC_HAIR, person.id),
          coat,
        },
        0,
        0,
      );
      plateY = height + 0.46;
    }
    createBlobShadow(scene, root);
    const plateText = person.marker ? `${person.marker} ${person.name}` : person.name;
    const plate = createNameplate(scene, plateText, {
      gold: Boolean(person.important),
      accent: person.color,
      width: Math.min(2.4, Math.max(1.35, 1.1 + plateText.length * 0.12)),
    });
    plate.mesh.position.y = plateY;
    plate.mesh.parent = root;

    let markerMesh: AbstractMesh | undefined;
    if (person.marker || person.important) {
      const color = person.important ? Color3.FromHexString(GOLD) : safeColor(person.color, GOLD);
      markerMesh = MeshBuilder.CreatePolyhedron(
        `world3d-person-marker-${person.id}`,
        { type: 1, size: 0.16 },
        scene,
      );
      markerMesh.material = unlitMaterial(scene, `world3d-person-marker-mat-${person.id}`, color);
      markerMesh.position.y = plateY + 0.48;
      markerMesh.parent = root;
      markerMesh.isPickable = false;
    }

    const entry: PersonEntry = {
      person,
      root,
      animate: animateOf(figure),
      markerMesh,
      markerBaseY: plateY + 0.48,
      phase: (hashOf(person.id) % 628) / 100,
      signature: "",
      dispose() {
        entry.disposed = true;
        entry.model?.dispose();
        plate.dispose();
        root.dispose(false, true);
      },
    };
    // 男主候选 GLB 懒加载：先显示程序化代理，加载成功后无缝替换，
    // 失败保留代理（见 LeadModels.ts）。加载期间人物已移除则丢弃结果。
    if (person.leadId) {
      const leadId = person.leadId;
      void loadLeadModel(scene, leadId, root).then((handle) => {
        if (!handle) return;
        if (entry.disposed || scene.isDisposed) {
          handle.dispose();
          return;
        }
        entry.model = handle;
        entry.animate = undefined;
        figure?.dispose(false, true);
        refreshLightMeshes();
      });
    }
    return entry;
  };

  const personSignature = (person: WorldPerson): string =>
    JSON.stringify([person.name, person.leadId ?? "", person.npcId ?? "", person.color ?? "", person.marker ?? "", person.important ?? false]);

  const syncPeople = (people: readonly WorldPerson[]) => {
    const seen = new Set<string>();
    for (const person of people) {
      seen.add(person.id);
      const signature = personSignature(person);
      const existing = personEntries.get(person.id);
      if (existing && existing.signature === signature) {
        existing.person = person;
        existing.root.position.x = person.x;
        existing.root.position.z = person.z;
        continue;
      }
      if (existing) {
        existing.dispose();
        personEntries.delete(person.id);
      }
      const entry = createPersonEntry(person);
      entry.signature = signature;
      personEntries.set(person.id, entry);
    }
    Array.from(personEntries.entries()).forEach(([id, entry]) => {
      if (!seen.has(id)) {
        entry.dispose();
        personEntries.delete(id);
      }
    });
    refreshNav();
    refreshLightMeshes();
  };

  refreshLightMeshes();

  /* -------------------------------------------------------------- 主步进 */
  const camTarget = new Vector3();
  const step = (dt: number, input: StepInput, render = true) => {
    state.time += dt;
    state.camYaw = turnYaw(state.camYaw, state.desiredYaw, dt);

    // 输入 → 世界方向（相对镜头 yaw），模拟量速度
    let ix = input.paused ? 0 : input.ix;
    let iz = input.paused ? 0 : input.iz;
    const inputMag = Math.hypot(ix, iz);
    if (inputMag > 1) {
      ix /= inputMag;
      iz /= inputMag;
    }
    const mag = Math.min(1, inputMag);
    const moving = mag > 0.02;
    const dir = walkDirection(ix, iz, state.camYaw);

    if (moving) {
      const proposed = {
        x: state.playerPos.x + dir.x * WALK_SPEED * dt,
        z: state.playerPos.z + dir.z * WALK_SPEED * dt,
      };
      state.playerPos = clampWalkable(nav, state.playerPos, proposed);
      // 模型面朝 -z：朝向移动方向的 yaw = atan2(-dx, -dz)
      const targetYaw = Math.atan2(-dir.x, -dir.z);
      state.playerYaw = turnToward(state.playerYaw, targetYaw, 1 - Math.exp(-12 * dt));
      state.phase += dt * (3.5 + 5.5 * mag); // 步频随速度，满速约 9 rad/s
    } else {
      state.phase += dt * 1.8; // 待机呼吸
    }
    playerRoot.position.set(
      state.playerPos.x,
      playerAnimate ? 0 : moving ? Math.abs(Math.sin(state.phase)) * 0.04 : Math.sin(state.phase) * 0.012,
      state.playerPos.z,
    );
    playerRoot.rotation.y = state.playerYaw;
    playerAnimate?.(dt, moving, state.phase);

    // 人物待机动画；走近时转身面向玩家，否则回到面朝街道（-z）
    personEntries.forEach((entry) => {
      entry.phase += dt * 1.7;
      if (entry.animate) {
        entry.animate(dt, false, entry.phase);
        entry.root.position.y = 0;
      } else {
        entry.root.position.y = Math.sin(entry.phase) * 0.012;
      }
      const dx = state.playerPos.x - entry.root.position.x;
      const dz = state.playerPos.z - entry.root.position.z;
      const nearPerson = Math.hypot(dx, dz) < 4.5;
      entry.model?.setNear(nearPerson);
      const targetYaw = nearPerson ? Math.atan2(-dx, -dz) : 0;
      entry.root.rotation.y = turnToward(entry.root.rotation.y, targetYaw, 1 - Math.exp(-4 * dt));
      if (entry.markerMesh) {
        entry.markerMesh.rotation.y += dt * 1.6;
        entry.markerMesh.position.y = entry.markerBaseY + Math.sin(state.time * 2.4 + entry.phase) * 0.06;
      }
    });

    // 互动点浮动标记 / 光柱呼吸 / 高亮脉冲
    pointEntries.forEach((entry) => {
      entry.marker.position.y = 1.62 + Math.sin(state.time * 2.2 + entry.phase) * 0.09;
      entry.marker.rotation.y += dt * 1.4;
      if (entry.bang) {
        entry.bang.position.y = 3.18 + Math.sin(state.time * 2.2 + entry.phase) * 0.07;
      }
      if (entry.pillarMaterial) {
        entry.pillarMaterial.alpha = 0.13 + Math.sin(state.time * 2.6 + entry.phase) * 0.045;
      }
      if (state.nearId === entry.point.id) {
        const pulse = 1.28 + Math.sin(state.time * 5) * 0.07;
        entry.ring.scaling.set(pulse, 1, pulse);
      }
    });

    // 走近检测：2.3m 内最近的可用互动点；仅变化时回调（避免每帧 setState）
    let nearestId: string | null = null;
    let nearestDist = INTERACT_RADIUS;
    pointEntries.forEach((entry) => {
      if (entry.point.disabled) return;
      const dist = Math.hypot(
        state.playerPos.x - entry.root.position.x,
        state.playerPos.z - entry.root.position.z,
      );
      if (dist <= nearestDist) {
        nearestDist = dist;
        nearestId = entry.point.id;
      }
    });
    if (nearestId !== state.nearId) {
      applyHighlight(state.nearId ? pointEntries.get(state.nearId) : undefined, false);
      state.nearId = nearestId;
      applyHighlight(nearestId ? pointEntries.get(nearestId) : undefined, true);
      onNearChange(nearestId);
    }

    // 第三人称镜头：玩家后上方跟随，lerp 平滑；贴边时收进街区内并抬高，避免穿进沿街楼。
    const forwardX = Math.sin(state.camYaw);
    const forwardZ = Math.cos(state.camYaw);
    const lerp = 1 - Math.exp(-6 * dt);
    const desiredX = Math.max(-13.2, Math.min(13.2, state.playerPos.x - forwardX * CAMERA_DISTANCE));
    const desiredZ = Math.max(-9.7, Math.min(9.7, state.playerPos.z - forwardZ * CAMERA_DISTANCE));
    const camDist = Math.hypot(desiredX - state.playerPos.x, desiredZ - state.playerPos.z);
    const desiredY = CAMERA_HEIGHT + Math.max(0, 5.5 - camDist) * 0.55;
    state.camPos.x += (desiredX - state.camPos.x) * lerp;
    state.camPos.y += (desiredY - state.camPos.y) * lerp;
    state.camPos.z += (desiredZ - state.camPos.z) * lerp;
    if (state.camPos.y < 1.2) state.camPos.y = 1.2;
    camera.position.copyFrom(state.camPos);
    camTarget.set(state.playerPos.x, CAMERA_TARGET_HEIGHT, state.playerPos.z);
    camera.setTarget(camTarget);
    const targetFov = input.aspect < 0.9 ? 1.02 : input.aspect < 1.3 ? 0.92 : 0.8;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);

    if (render) scene.render();
  };

  return {
    syncPoints,
    syncPeople,
    setPlayerName,
    setPlayerAvatar(nextAvatar) {
      buildPlayerFigure(nextAvatar);
      if (playerPlate) playerPlate.mesh.position.y = playerHeight + 0.42;
      refreshLightMeshes();
    },
    get desiredYaw() {
      return state.desiredYaw;
    },
    set desiredYaw(value: number) {
      state.desiredYaw = value;
    },
    guideTo(point) {
      const dx = point.x - state.playerPos.x;
      const dz = point.z - state.playerPos.z;
      const worldAngle = Math.atan2(dx, dz); // 0=+z（镜头初始前方）
      let rel = worldAngle - state.camYaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      return { angle: (rel * 180) / Math.PI, dist: Math.hypot(dx, dz) };
    },
    step,
    dispose() {
      pointEntries.forEach((entry) => entry.dispose());
      pointEntries.clear();
      personEntries.forEach((entry) => entry.dispose());
      personEntries.clear();
      playerPlate?.dispose();
      playerRoot.dispose(false, true);
      venue.dispose();
      bangTexture.dispose();
      hemi.dispose();
      sun.dispose();
      camera.dispose();
      scene.dispose();
    },
  };
}

/* ------------------------------------------------------------------ 组件 */

export default function World3DGame(props: World3DGameProps) {
  const { venueKey, cityLabel, objective, dayLabel, points, people, playerName, avatar, paused, transitionText, onOpenMenu } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const resizeRef = useRef<BabylonCanvasResizeCoordinator | null>(null);
  const runtimeRef = useRef<WorldRuntime | null>(null);
  const propsRef = useRef(props);
  const nearIdRef = useRef<string | null>(null);
  const avatarKeyRef = useRef<string | null>(null);
  const keysRef = useRef(new Set<string>());
  const joyRef = useRef({ ix: 0, iz: 0 });
  const joyPointerRef = useRef<number | null>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const [nearId, setNearId] = useState<string | null>(null);
  const [guide, setGuide] = useState<{ angle: number; dist: number; label: string } | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  // 最新 props 同步到 ref，供渲染循环/键盘处理读取（循环内不 setState）
  useEffect(() => {
    propsRef.current = props;
  });

  const handleNearChange = useCallback((pointId: string | null) => {
    nearIdRef.current = pointId;
    setNearId(pointId);
  }, []);

  const triggerInteract = useCallback(() => {
    const current = propsRef.current;
    if (current.paused) return;
    const point = current.points.find((p) => p.id === nearIdRef.current);
    if (point && !point.disabled) current.onInteract(point);
  }, []);

  /* 引擎只建一次；venueKey 变化重建场景（dispose 旧场景） */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!engineRef.current) {
      try {
        const engine = new Engine(canvas, true, { adaptToDeviceRatio: false, antialias: true });
        engineRef.current = engine;
        resizeRef.current = createBabylonCanvasResizeCoordinator(canvas, engine, {
          maxDevicePixelRatio: 1.5,
        });
      } catch (error) {
        console.error("[World3DGame] Babylon 引擎创建失败", error);
        setEngineError("3D 引擎启动失败，请换浏览器或重启后再试。");
        return;
      }
    }
    const engine = engineRef.current;
    let runtime: WorldRuntime;
    try {
      const scene = new Scene(engine);
      runtime = buildWorld(scene, venueKey, propsRef.current.playerName, normalizeAvatar(propsRef.current.avatar), handleNearChange);
      avatarKeyRef.current = JSON.stringify(normalizeAvatar(propsRef.current.avatar));
    } catch (error) {
      console.error("[World3DGame] 场景构建失败", error);
      setEngineError("这座城市的 3D 场景加载失败，请返回后重试。");
      return;
    }
    setEngineError(null);
    runtimeRef.current = runtime;
    runtime.syncPoints(propsRef.current.points);
    runtime.syncPeople(propsRef.current.people);
    handleNearChange(null);

    const renderLoop = () => {
      // 低帧率设备上用子步进补齐真实时间，避免慢动作走不动；单步仍 ≤0.05 防穿墙。
      const dt = Math.min(1, engine.getDeltaTime() / 1000);
      const keys = keysRef.current;
      let ix = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
      let iz = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
      ix += joyRef.current.ix;
      iz += joyRef.current.iz;
      const steps = Math.max(1, Math.ceil(dt / 0.05));
      for (let i = 0; i < steps; i++) {
        runtime.step(dt / steps, {
          ix,
          iz,
          paused: propsRef.current.paused,
          aspect: canvas.clientWidth / Math.max(1, canvas.clientHeight),
        }, i === steps - 1);
      }
    };
    engine.runRenderLoop(renderLoop);
    return () => {
      engine.stopRenderLoop(renderLoop);
      if (runtimeRef.current === runtime) runtimeRef.current = null;
      runtime.dispose();
    };
  }, [venueKey, handleNearChange]);

  /* 组件卸载：释放引擎与 resize 协调器（声明在场景 effect 之后，清理顺序正确） */
  useEffect(
    () => () => {
      resizeRef.current?.dispose();
      resizeRef.current = null;
      engineRef.current?.dispose();
      engineRef.current = null;
    },
    [],
  );

  /* points/people 变化只同步标记与人物，不重建引擎/场景 */
  useEffect(() => {
    runtimeRef.current?.syncPoints(points);
  }, [points]);
  useEffect(() => {
    runtimeRef.current?.syncPeople(people);
  }, [people]);
  useEffect(() => {
    runtimeRef.current?.setPlayerName(playerName);
  }, [playerName]);
  /* 外观变化（新建/读档）只重建玩家人物，不重建场景、不丢位置 */
  const avatarKey = JSON.stringify(normalizeAvatar(avatar));
  useEffect(() => {
    if (!runtimeRef.current || avatarKeyRef.current === avatarKey) return;
    avatarKeyRef.current = avatarKey;
    runtimeRef.current.setPlayerAvatar(normalizeAvatar(avatar));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarKey]);

  /* 暂停时清空输入，避免对话结束后人物自己跑 */
  useEffect(() => {
    if (!paused) return;
    keysRef.current.clear();
    joyRef.current = { ix: 0, iz: 0 };
    joyPointerRef.current = null;
    if (joyKnobRef.current) joyKnobRef.current.style.transform = "translate(0px, 0px)";
    joyBaseRef.current?.classList.remove("is-active");
  }, [paused]);

  /* 键盘：WASD/方向键移动，E/空格互动 */
  useEffect(() => {
    const isEditable = (target: EventTarget | null): boolean =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isEditable(event.target)) return;
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        event.preventDefault();
        keysRef.current.add(key);
      } else if ((key === "e" || key === " ") && !event.repeat) {
        if (key === " ") event.preventDefault();
        triggerInteract();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase());
    const onBlur = () => keysRef.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      keysRef.current.clear();
    };
  }, [triggerInteract]);

  /* 拖动画面水平转镜头（触摸 + 鼠标） */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let drag: { id: number; x: number } | null = null;
    const controls = new AbortController();
    canvas.addEventListener(
      "pointerdown",
      (event) => {
        if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;
        drag = { id: event.pointerId, x: event.clientX };
        canvas.setPointerCapture(event.pointerId);
      },
      { signal: controls.signal },
    );
    canvas.addEventListener(
      "pointermove",
      (event) => {
        if (!drag || drag.id !== event.pointerId) return;
        const runtime = runtimeRef.current;
        if (!runtime) return;
        const difference = Math.max(-48, Math.min(48, event.clientX - drag.x));
        runtime.desiredYaw = wrapYaw(runtime.desiredYaw + difference * 0.0052);
        drag.x = event.clientX;
      },
      { signal: controls.signal },
    );
    const endDrag = (event: PointerEvent) => {
      if (drag?.id === event.pointerId) drag = null;
    };
    canvas.addEventListener("pointerup", endDrag, { signal: controls.signal });
    canvas.addEventListener("pointercancel", endDrag, { signal: controls.signal });
    canvas.addEventListener("lostpointercapture", endDrag, { signal: controls.signal });
    return () => controls.abort();
  }, []);

  /* 虚拟摇杆 */
  const updateJoystick = (event: React.PointerEvent<HTMLDivElement>) => {
    const base = joyBaseRef.current;
    const knob = joyKnobRef.current;
    if (!base || !knob) return;
    const rect = base.getBoundingClientRect();
    const radius = rect.width / 2 - 10;
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > radius) {
      dx = (dx / dist) * radius;
      dy = (dy / dist) * radius;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const rawX = dx / radius;
    const rawZ = -dy / radius;
    const mag = Math.hypot(rawX, rawZ);
    if (mag < 0.14) {
      joyRef.current = { ix: 0, iz: 0 };
    } else {
      const scaled = ((mag - 0.14) / 0.86) * Math.min(1, mag) / mag;
      joyRef.current = { ix: rawX * scaled, iz: rawZ * scaled };
    }
  };
  const resetJoystick = () => {
    joyPointerRef.current = null;
    joyRef.current = { ix: 0, iz: 0 };
    if (joyKnobRef.current) joyKnobRef.current.style.transform = "translate(0px, 0px)";
    joyBaseRef.current?.classList.remove("is-active");
  };

  /* 换天/换城过渡层：淡入，文案清空后淡出再卸载 */
  const [transitionShown, setTransitionShown] = useState<string | null>(null);
  const [transitionVisible, setTransitionVisible] = useState(false);
  useEffect(() => {
    if (transitionText) {
      setTransitionShown(transitionText);
      const frame = requestAnimationFrame(() => setTransitionVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    setTransitionVisible(false);
    const timer = setTimeout(() => setTransitionShown(null), 480);
    return () => clearTimeout(timer);
  }, [transitionText]);

  // 主线指引箭头：每 250ms 读一次玩家位置/镜头，指向重要点（光柱在楼后也找得到）。
  useEffect(() => {
    const timer = window.setInterval(() => {
      const runtime = runtimeRef.current;
      const target = propsRef.current.points.find((p) => p.important && !p.disabled);
      if (!runtime || !target || propsRef.current.paused) { setGuide(null); return; }
      const g = runtime.guideTo(target);
      setGuide(g.dist > 2.3 ? { ...g, label: target.label } : null);
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const nearPoint = !paused ? points.find((p) => p.id === nearId && !p.disabled) : undefined;

  return (
    <div className="w3d-root" onContextMenu={(event) => event.preventDefault()}>
      <canvas
        ref={canvasRef}
        className="w3d-canvas"
        aria-label={`${cityLabel}三维世界：使用左下摇杆或方向键移动，拖动画面转动视角，走近发光标记后点击互动按钮`}
      />

      <div className="w3d-hud">
        <div className="w3d-objective" aria-label={`今日目标：${objective}`}>
          <div className="w3d-objective-meta">
            <span>{dayLabel}</span>
            <span className="w3d-objective-dot" aria-hidden="true" />
            <span>{cityLabel}</span>
          </div>
          <div className="w3d-objective-text">{objective}</div>
          {guide && (
            <div className="w3d-guide" aria-label={`主线方向 ${guide.label}，距离 ${Math.round(guide.dist)} 米`}>
              <span className="w3d-guide-arrow" style={{ transform: `rotate(${guide.angle - 90}deg)` }} aria-hidden="true">➤</span>
              <span>{guide.label} · {Math.round(guide.dist)}m</span>
            </div>
          )}
        </div>
        <button type="button" className="w3d-menu" onClick={onOpenMenu} aria-label="打开菜单">
          <span aria-hidden="true">≡</span> 菜单
        </button>
      </div>

      <div className="w3d-portrait-hint" aria-hidden="true">
        横过手机，视野更开阔
      </div>
      <div className="w3d-keys-hint" aria-hidden="true">
        拖动转视角 · WASD 移动 · E 互动
      </div>

      <div
        ref={joyBaseRef}
        className="w3d-joystick"
        role="application"
        aria-label="虚拟摇杆，拖动移动人物"
        onPointerDown={(event) => {
          if (joyPointerRef.current !== null) return;
          joyPointerRef.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.classList.add("is-active");
          updateJoystick(event);
        }}
        onPointerMove={(event) => {
          if (joyPointerRef.current === event.pointerId) updateJoystick(event);
        }}
        onPointerUp={(event) => {
          if (joyPointerRef.current === event.pointerId) resetJoystick();
        }}
        onPointerCancel={(event) => {
          if (joyPointerRef.current === event.pointerId) resetJoystick();
        }}
        onLostPointerCapture={(event) => {
          if (joyPointerRef.current === event.pointerId) resetJoystick();
        }}
      >
        <div className="w3d-joystick-ring" aria-hidden="true" />
        <div ref={joyKnobRef} className="w3d-joystick-knob" aria-hidden="true" />
      </div>

      {nearPoint && (
        <button
          type="button"
          className="w3d-interact"
          onClick={triggerInteract}
          aria-label={`互动：${nearPoint.label}。${nearPoint.detail}`}
        >
          <span className="w3d-interact-label">
            <span aria-hidden="true">{nearPoint.marker ?? KIND_MARKER[nearPoint.kind]}</span> {nearPoint.label}
          </span>
          <span className="w3d-interact-detail">{nearPoint.detail}</span>
        </button>
      )}

      {transitionShown && (
        <div
          className={`w3d-transition${transitionVisible ? " is-visible" : ""}`}
          aria-live="polite"
          aria-label={transitionShown}
        >
          <div className="w3d-transition-card">
            <div className="w3d-transition-mark" aria-hidden="true">
              ✦
            </div>
            <div className="w3d-transition-text">{transitionShown}</div>
          </div>
        </div>
      )}

      {engineError && (
        <div className="w3d-error" role="alert">
          {engineError}
        </div>
      )}
    </div>
  );
}
