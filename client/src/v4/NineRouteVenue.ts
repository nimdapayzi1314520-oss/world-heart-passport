/**
 * 十城 3D 城市街区（3D 化返工）：打开即一座可步行的城市街区——十字街道、
 * 人行道广场、沿街建筑群（窗光条纹/招牌/屋顶）、路灯长椅树木、水体与
 * 每城地标小景。布局对齐 World3DTypes.WORLD_LAYOUT：spawn 在南侧街道，
 * 主线在北侧广场，venues/npcs/convergence 等全部槽位避开碰撞、可走可达。
 *
 * 人物不在此内置：男主/NPC/玩家由 World3DGame 按 GameData 动态放置
 * （LeadFigure.createLeadFigure / createPersonFigure）。
 * 诚实标注：程序化街区缩景，非正式美术，artStatus 恒为 GREYBOX_PREVIEW。
 * 节点预算：单城 child meshes < 420（窗户用发光条纹代替逐个小窗）。
 */

import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Scene } from "@babylonjs/core/scene";
import { getLead } from "../v3/codex/NineLeads";
import { EXPLORE_DATA } from "../v3/codex/WorldAtlas";
import { WORLD_LAYOUT } from "./World3DTypes";

export type RoutePosition = Readonly<{ x: number; z: number }>;
export type RouteBounds = Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
export type RoutePoint = RoutePosition & Readonly<{ id: string; title: string; detail: string }>;
type RouteDefinition = Readonly<{
  leadId: string; city: string; cityId: string; title: string; subtitle: string;
  spawn: RoutePosition; bounds: RouteBounds; points: readonly RoutePoint[];
}>;
export type NineRouteVenue = RouteDefinition & Readonly<{ root: TransformNode; obstacles: readonly RouteBounds[]; dispose(): void }>;

type TreeKind = "round" | "pine" | "palm" | "cedar";
interface CityTheme {
  sky: string; fog: string; fogDensity: number; sun: string; sunIntensity: number; hemiIntensity: number;
  ground: string; sidewalk: string; asphalt: string; plaza: string; lawn: string;
  buildings: readonly string[]; roof: string; signs: readonly string[]; window: string;
  foliage: string; accent: string; water: boolean; waterColor: string;
  tree: TreeKind; heightScale: number; gabled: boolean;
}

/** 十城配色/天光/地标气质：一眼分得清（开发缩景，非地理还原）。 */
const THEMES = {
  // 纽约：黄昏蓝调、高楼、广告屏
  davis: { sky: "#5B7CA8", fog: "#7E97B8", fogDensity: 0.010, sun: "#FFD9A8", sunIntensity: 1.07, hemiIntensity: 0.90,
    ground: "#4A4E57", sidewalk: "#7C7F88", asphalt: "#33363E", plaza: "#8A7F72", lawn: "#5A6E5C",
    buildings: ["#6B4A44", "#46536B", "#7A5C4E", "#3E4A5C", "#8A6A58"], roof: "#2E3138",
    signs: ["#FF7A59", "#FFD57F", "#6EC6E8", "#F28BB4"], window: "#FFE3A3", foliage: "#5F7A5E", accent: "#FFD57F",
    water: false, waterColor: "#3E5A72", tree: "round", heightScale: 1.65, gabled: false },
  // 温哥华：阴雨海堤、雪松、远山
  noah: { sky: "#9FB8BC", fog: "#AEC6C4", fogDensity: 0.014, sun: "#E8F0E8", sunIntensity: 0.84, hemiIntensity: 1.06,
    ground: "#55645E", sidewalk: "#8C9794", asphalt: "#3A4245", plaza: "#97A39B", lawn: "#4E6E55",
    buildings: ["#5A6E72", "#7A8A8C", "#4E625F", "#8C9A94", "#647A80"], roof: "#37474A",
    signs: ["#A2DFC1", "#E8E4D2", "#7FB8C9"], window: "#FFF0C4", foliage: "#3F6248", accent: "#A2DFC1",
    water: true, waterColor: "#4E7A84", tree: "cedar", heightScale: 1.1, gabled: false },
  // 里约：晴空、彩色房子、棕榈、海滩
  luca: { sky: "#7FC4D8", fog: "#A8D8DC", fogDensity: 0.007, sun: "#FFF0C8", sunIntensity: 1.22, hemiIntensity: 1.13,
    ground: "#B89A72", sidewalk: "#D8C4A2", asphalt: "#5A5350", plaza: "#E4D2AC", lawn: "#6E9A5E",
    buildings: ["#E86A5A", "#F2B84B", "#4FA3A5", "#E88BB0", "#7FB069", "#F28C4B"], roof: "#9A5A44",
    signs: ["#FFD57F", "#FFFFFF", "#4FA3A5"], window: "#FFF3D0", foliage: "#4E8A4E", accent: "#FFD57F",
    water: true, waterColor: "#3E9AB8", tree: "palm", heightScale: 0.8, gabled: true },
  // 东京：傍晚河岸、灯笼桥、霓虹招牌
  minato: { sky: "#66709C", fog: "#4A4E6E", fogDensity: 0.010, sun: "#FFC9A3", sunIntensity: 0.94, hemiIntensity: 0.94,
    ground: "#4E4E5C", sidewalk: "#7E7E8E", asphalt: "#34343E", plaza: "#8E8296", lawn: "#55685C",
    buildings: ["#4A4E63", "#5C5468", "#3E4657", "#6B5A6E", "#525A72"], roof: "#2C2E3A",
    signs: ["#FF9E7A", "#F28BB4", "#6EC6E8", "#FFD57F"], window: "#FFE8B8", foliage: "#5E7A66", accent: "#FFA78D",
    water: true, waterColor: "#3A4E72", tree: "round", heightScale: 1.2, gabled: false },
  // 首尔：夜色街机霓虹
  jaewon: { sky: "#4A5484", fog: "#2E3352", fogDensity: 0.011, sun: "#B8C4F0", sunIntensity: 0.77, hemiIntensity: 0.88,
    ground: "#3E4257", sidewalk: "#62677E", asphalt: "#2A2D3A", plaza: "#6E728C", lawn: "#44584E",
    buildings: ["#33385C", "#3E4470", "#2C3050", "#4A3E63", "#38406B"], roof: "#1E2133",
    signs: ["#FF6EC7", "#4DE8E0", "#FFE14D", "#8A7CFF"], window: "#CFE8FF", foliage: "#41646A", accent: "#4DE8E0",
    water: false, waterColor: "#2E4468", tree: "round", heightScale: 1.25, gabled: false },
  // 日内瓦：湖光、钟楼、奶油色建筑
  elian: { sky: "#A8C8D8", fog: "#BCD4DC", fogDensity: 0.008, sun: "#FFF3D8", sunIntensity: 1.14, hemiIntensity: 1.10,
    ground: "#7E8A84", sidewalk: "#B4B8AC", asphalt: "#4A4E4E", plaza: "#C9C2AC", lawn: "#6E9470",
    buildings: ["#D8CBB2", "#C4B498", "#E2D8C4", "#B8A888", "#D0BE9E"], roof: "#6E5A4E",
    signs: ["#B84A3E", "#3E6E8A", "#C9A44E"], window: "#FFF0C4", foliage: "#5E8A62", accent: "#F6C382",
    water: true, waterColor: "#5E96B4", tree: "round", heightScale: 1.0, gabled: true },
  // 都柏林：运河、砖房彩门
  conor: { sky: "#8FA3A0", fog: "#9FB3AE", fogDensity: 0.012, sun: "#F0E4C8", sunIntensity: 0.88, hemiIntensity: 1.04,
    ground: "#5E645E", sidewalk: "#8E948C", asphalt: "#3E4240", plaza: "#9A9A8A", lawn: "#4E7A52",
    buildings: ["#7A5548", "#8C6552", "#6B4A3E", "#96755E", "#7E5E52"], roof: "#3A3E42",
    signs: ["#3E7C59", "#E8B84B", "#B84A3E"], window: "#FFE8B8", foliage: "#4E7A52", accent: "#F7BB82",
    water: true, waterColor: "#44686B", tree: "round", heightScale: 0.9, gabled: true },
  // 哥本哈根：彩色港屋、自行车
  mikkel: { sky: "#A9C6CC", fog: "#BCD2D2", fogDensity: 0.008, sun: "#FFF0D8", sunIntensity: 1.10, hemiIntensity: 1.12,
    ground: "#7A8A8C", sidewalk: "#AEB8B2", asphalt: "#464E52", plaza: "#BFC4B4", lawn: "#6E9A72",
    buildings: ["#D96C4A", "#E8B84B", "#7FA8B8", "#C65A6E", "#E8E0CC", "#5A8A7A"], roof: "#4E4A4E",
    signs: ["#FFFFFF", "#3E6E8A", "#B84A3E"], window: "#FFF3D0", foliage: "#5E9470", accent: "#FAAF93",
    water: true, waterColor: "#4E8296", tree: "round", heightScale: 0.85, gabled: true },
  // 巴塞罗那：暖阳剧场、花摊
  alonso: { sky: "#D9A878", fog: "#E0B98E", fogDensity: 0.008, sun: "#FFE0B0", sunIntensity: 1.17, hemiIntensity: 1.08,
    ground: "#8A7460", sidewalk: "#BCA288", asphalt: "#4E453E", plaza: "#CDB294", lawn: "#5E7A52",
    buildings: ["#C49A72", "#B87A5E", "#D8B088", "#A86A58", "#CDA87E"], roof: "#7A4E3E",
    signs: ["#B84A3E", "#E8B84B", "#3E7C8A"], window: "#FFEFC4", foliage: "#55785A", accent: "#FFD49B",
    water: false, waterColor: "#4E7A8A", tree: "round", heightScale: 1.05, gabled: false },
  // 新加坡：夜色滨海、超级树、熟食中心
  singapore: { sky: "#3E6484", fog: "#5E84A0", fogDensity: 0.010, sun: "#C9DCF0", sunIntensity: 0.80, hemiIntensity: 0.92,
    ground: "#3E4E57", sidewalk: "#66757E", asphalt: "#2C343B", plaza: "#72828A", lawn: "#3E6E57",
    buildings: ["#3E5A72", "#4A6E84", "#35506B", "#5A7E94", "#42627E"], roof: "#24333F",
    signs: ["#FFCC91", "#6EE8C9", "#FF9E7A"], window: "#FFE8B8", foliage: "#3E7A5E", accent: "#FFCC91",
    water: true, waterColor: "#2E4E66", tree: "round", heightScale: 1.4, gabled: false },
} satisfies Record<string, CityTheme>;
type LeadId = keyof typeof THEMES;
const isLeadId = (id: string): id is LeadId => Object.hasOwn(THEMES, id);

export function nineRouteVenueDefinition(leadId: string): RouteDefinition | undefined {
  if (!isLeadId(leadId)) return;
  const lead = getLead(leadId);
  const city = EXPLORE_DATA[leadId];
  if (!city || (!lead && leadId !== "singapore") || city.places.length !== 3) return;
  const points = city.places.map((place, i) => ({
    x: WORLD_LAYOUT.explore[i].x, z: WORLD_LAYOUT.explore[i].z,
    id: `route_${leadId}_${i + 1}`, title: place.name, detail: place.opening,
  }));
  return {
    leadId, city: city.city, cityId: lead?.cityId ?? "singapore_city",
    title: `${city.city} · ${lead?.localizedName ?? "汇合节点"}`,
    subtitle: "3D 开发灰盒 · 城市街区为可步行缩景、人物为开发代理，非正式美术",
    spawn: { ...WORLD_LAYOUT.spawn }, bounds: { ...WORLD_LAYOUT.bounds }, points,
  };
}

/** 确定性伪随机：同城每次建出同一街区（高度/配色变化但稳定）。 */
const seeded = (seed: number) => {
  let n = seed >>> 0;
  return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
};

export function createNineRouteVenue(scene: Scene, leadId: string): NineRouteVenue {
  const definition = nineRouteVenueDefinition(leadId);
  if (!definition || !isLeadId(leadId)) throw new RangeError("此角色没有独立路线场景");
  const theme: CityTheme = THEMES[leadId];
  const key = `nine-route-${leadId}`;
  const rand = seeded(leadId.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const root = new TransformNode(key, scene);
  root.metadata = { artStatus: "GREYBOX_PREVIEW", leadId, cityId: definition.cityId, cityBlockout: true };
  const obstacles: RouteBounds[] = [];
  const materials: StandardMaterial[] = [];
  const lights: (HemisphericLight | DirectionalLight | PointLight)[] = [];
  const matCache = new Map<string, StandardMaterial>();
  const mat = (id: string, hex: string, glow = 0) => {
    const cacheKey = `${hex}/${glow}`;
    const cached = matCache.get(cacheKey);
    if (cached) return cached;
    const m = new StandardMaterial(`${key}/${id}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.06, 0.06, 0.06);
    if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
    materials.push(m);
    matCache.set(cacheKey, m);
    return m;
  };
  const M = {
    ground: mat("ground", theme.ground), sidewalk: mat("sidewalk", theme.sidewalk),
    asphalt: mat("asphalt", theme.asphalt), plaza: mat("plaza", theme.plaza), lawn: mat("lawn", theme.lawn),
    roof: mat("roof", theme.roof), leaf: mat("leaf", theme.foliage), trunk: mat("trunk", "#5E4632"),
    accent: mat("accent-glow", theme.accent, 0.45), paper: mat("paper", "#E8DCC4"),
    iron: mat("iron", "#2E3138"), tin: mat("tin", "#9AA0A6"), white: mat("paint-white", "#F2EEE2"),
    water: mat("water", theme.waterColor, 0.12), window: mat("window-glow", theme.window, 0.55),
    wood: mat("wood", "#8A6A4E"), paint: mat("paint", "#B16874"), curb: mat("curb", "#A8ABB0"),
  };
  const buildingMats = theme.buildings.map((hex, i) => mat(`building-${i}`, hex));
  const signMats = theme.signs.map((hex, i) => mat(`sign-${i}`, hex, 0.5));

  // ---- 天空 / 雾 / 光（dispose 时恢复场景原值）----
  const prevSky = scene.clearColor.clone();
  const prevFog = { mode: scene.fogMode, color: scene.fogColor.clone(), density: scene.fogDensity };
  scene.clearColor = Color4.FromHexString(theme.sky + "FF");
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = Color3.FromHexString(theme.fog);
  scene.fogDensity = theme.fogDensity;
  const hemi = new HemisphericLight(`${key}/hemi`, new Vector3(-0.25, 1, -0.3), scene);
  hemi.parent = root;
  hemi.diffuse = Color3.FromHexString(theme.sky).scale(1.6);
  hemi.groundColor = Color3.FromHexString(theme.ground);
  hemi.specular = Color3.Black();
  hemi.intensity = theme.hemiIntensity;
  lights.push(hemi);
  const sun = new DirectionalLight(`${key}/sun`, new Vector3(-0.55, -1, 0.35), scene);
  sun.parent = root;
  sun.diffuse = Color3.FromHexString(theme.sun);
  sun.specular = Color3.Black();
  sun.intensity = theme.sunIntensity;
  lights.push(sun);
  const pointLamp = (id: string, x: number, y: number, z: number, range: number, intensity: number) => {
    const p = new PointLight(`${key}/${id}`, new Vector3(x, y, z), scene);
    p.parent = root;
    p.diffuse = Color3.FromHexString(theme.accent);
    p.specular = Color3.Black();
    p.range = range;
    p.intensity = intensity;
    lights.push(p);
  };

  // ---- 建造小工具（box 的 y 为底面）----
  const box = (id: string, x: number, y: number, z: number, w: number, h: number, d: number,
    style: StandardMaterial, rot?: [number, number, number]): Mesh => {
    const o = MeshBuilder.CreateBox(`${key}/${id}`, { width: w, height: h, depth: d }, scene);
    o.position.set(x, y + h / 2, z);
    o.material = style; o.parent = root; o.isPickable = false;
    if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
    return o;
  };
  const cyl = (id: string, x: number, y: number, z: number, diameter: number, h: number,
    style: StandardMaterial, opts?: { top?: number; tess?: number; rot?: [number, number, number] }): Mesh => {
    const o = MeshBuilder.CreateCylinder(`${key}/${id}`,
      { diameterTop: opts?.top ?? diameter, diameterBottom: diameter, height: h, tessellation: opts?.tess ?? 10 }, scene);
    o.position.set(x, y + h / 2, z);
    o.material = style; o.parent = root; o.isPickable = false;
    if (opts?.rot) o.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    return o;
  };
  const sphere = (id: string, x: number, y: number, z: number, diameter: number,
    style: StandardMaterial, scale?: [number, number, number]): Mesh => {
    const o = MeshBuilder.CreateSphere(`${key}/${id}`, { diameter, segments: 8 }, scene);
    o.position.set(x, y, z);
    o.material = style; o.parent = root; o.isPickable = false;
    if (scale) o.scaling.set(scale[0], scale[1], scale[2]);
    return o;
  };
  const block = (x: number, z: number, w: number, d: number) =>
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  // ---- 地面：街区底盘 + 人行道/广场/草坪 + 十字街道 ----
  // 布局：南北大道 x∈[-2.1,2.1] 通向北广场，东西街 z∈[-5.5,-3.5]，
  // 北广场 z∈[3.4,8.8]（主线/汇合），建筑沿四边排布、门面朝街。
  box("ground", 0, -0.22, 0, 31, 0.2, 23, M.ground);
  box("plaza", 0, -0.02, 6.1, 25.6, 0.045, 5.4, M.plaza);
  box("sidewalk-south", 0, -0.02, -8.1, 27.2, 0.04, 3.0, M.sidewalk);
  box("sidewalk-west", -12.1, -0.02, -1.6, 3.0, 0.04, 10.0, M.sidewalk);
  box("sidewalk-east", 12.1, -0.02, -1.6, 3.0, 0.04, 10.0, M.sidewalk);
  box("block-west", -6.4, -0.02, 0.1, 8.4, 0.05, 6.6, M.lawn);
  box("block-east", 6.4, -0.02, 0.1, 8.4, 0.05, 6.6, M.lawn);
  box("block-southwest", -6.4, -0.02, -6.1, 8.4, 0.045, 1.0, M.sidewalk);
  box("block-southeast", 6.4, -0.02, -6.1, 8.4, 0.045, 1.0, M.sidewalk);
  box("avenue", 0, 0.0, -2.6, 4.2, 0.03, 14.8, M.asphalt);
  box("cross-street", 0, 0.0, -4.5, 27.2, 0.028, 2.0, M.asphalt);
  // 路缘
  for (const side of [-1, 1]) {
    box(`curb-avenue-s-${side}`, side * 2.28, 0, -7.55, 0.16, 0.1, 4.1, M.curb);
    box(`curb-avenue-n-${side}`, side * 2.28, 0, 0.0, 0.16, 0.1, 6.8, M.curb);
    box(`curb-cross-w-${side}`, side * 8.2, 0, -3.42, 10.4, 0.1, 0.16, M.curb);
    box(`curb-cross-e-${side}`, side * 8.2, 0, -5.58, 10.4, 0.1, 0.16, M.curb);
  }
  // 车道虚线 + 斑马线
  let dash = 0;
  for (let z = -9.2; z <= 4.2; z += 1.7) {
    if (z > -5.8 && z < -3.2) continue;
    box(`dash-a-${dash++}`, 0, 0.032, z, 0.14, 0.012, 0.8, M.white);
  }
  for (let x = -12.4; x <= 12.4; x += 1.9) {
    if (Math.abs(x) < 2.6) continue;
    box(`dash-c-${dash++}`, x, 0.03, -4.5, 0.85, 0.012, 0.14, M.white);
  }
  for (const cz of [-3.05, -5.95])
    for (let i = 0; i < 5; i++) box(`zebra-a-${cz}-${i}`, -1.6 + i * 0.8, 0.034, cz, 0.45, 0.012, 0.62, M.white);
  for (const cx of [-2.85, 2.85])
    for (let i = 0; i < 4; i++) box(`zebra-c-${cx}-${i}`, cx, 0.032, -5.15 + i * 0.45, 0.62, 0.012, 0.26, M.white);
  // 广场铺装线（少量大面）
  for (let i = 0; i < 5; i++) box(`plaza-seam-${i}`, 0, 0.028, 3.9 + i * 1.15, 25.4, 0.01, 0.05, M.curb);

  // ---- 建筑：沿街排布，窗光条纹 + 招牌色块 + 屋顶 ----
  type Face = "E" | "W" | "S" | "N";
  let buildingSeq = 0;
  const building = (x: number, z: number, w: number, d: number, h: number, face: Face,
    opts?: { body?: StandardMaterial; sign?: StandardMaterial; screen?: boolean; gabled?: boolean }) => {
    const id = `b${buildingSeq++}`;
    const body = opts?.body ?? buildingMats[Math.floor(rand() * buildingMats.length)];
    const sign = opts?.sign ?? signMats[Math.floor(rand() * signMats.length)];
    box(`${id}-body`, x, 0, z, w, h, d, body);
    block(x, z, w, d);
    const alongX = face === "S" || face === "N";
    const faceLen = alongX ? w : d;
    const fx = face === "E" ? x + w / 2 : face === "W" ? x - w / 2 : x;
    const fz = face === "S" ? z - d / 2 : face === "N" ? z + d / 2 : z;
    const out = face === "E" ? 0.045 : face === "W" ? -0.045 : 0;
    const outZ = face === "S" ? -0.045 : face === "N" ? 0.045 : 0;
    const slab = (sid: string, y: number, len: number, hh: number, style: StandardMaterial, shift = 0) =>
      alongX
        ? box(`${id}-${sid}`, x + shift, y, fz + outZ, len, hh, 0.09, style)
        : box(`${id}-${sid}`, fx + out, y, z + shift, 0.09, hh, len, style);
    // 窗光条纹（少量大面代替逐个小窗）
    const floors = h > 8.5 ? 4 : h > 5.5 ? 3 : 2;
    for (let i = 0; i < floors; i++) {
      const y = 2.9 + (h - 3.7) * (i / Math.max(1, floors - 1)) * 0.92;
      slab(`win-${i}`, Math.min(y, h - 0.9), faceLen * 0.78, 0.52, M.window);
    }
    // 招牌 + 门 + 雨棚
    slab("sign", 2.25, faceLen * 0.62, 0.5, sign);
    slab("door", 0, 0.95, 2.05, M.iron);
    if (alongX) box(`${id}-awning`, x, 2.12, fz + outZ * 6, faceLen * 0.66, 0.08, 0.62, sign);
    else box(`${id}-awning`, fx + out * 6, 2.12, z, 0.62, 0.08, faceLen * 0.66, sign);
    if (opts?.screen) slab("screen", h * 0.52, faceLen * 0.7, h * 0.34, mat(`${id}-screen`, theme.signs[0], 0.65));
    // 屋顶
    if (opts?.gabled ?? theme.gabled) {
      const rise = (alongX ? d : w) * 0.34;
      if (alongX) {
        box(`${id}-roof-a`, x, h + rise * 0.42, z - d * 0.24, w + 0.3, 0.12, d * 0.66, M.roof, [0.62, 0, 0]);
        box(`${id}-roof-b`, x, h + rise * 0.42, z + d * 0.24, w + 0.3, 0.12, d * 0.66, M.roof, [-0.62, 0, 0]);
      } else {
        box(`${id}-roof-a`, x - w * 0.24, h + rise * 0.42, z, w * 0.66, 0.12, d + 0.3, M.roof, [0, 0, -0.62]);
        box(`${id}-roof-b`, x + w * 0.24, h + rise * 0.42, z, w * 0.66, 0.12, d + 0.3, M.roof, [0, 0, 0.62]);
      }
    } else {
      box(`${id}-roof`, x, h, z, w + 0.24, 0.24, d + 0.24, M.roof);
      if (rand() > 0.45) box(`${id}-roofbox`, x + (rand() - 0.5) * w * 0.4, h + 0.24, z + (rand() - 0.5) * d * 0.4,
        0.7, 0.45, 0.7, M.tin);
    }
    return id;
  };
  const hs = theme.heightScale;
  const rowHeights = [4.6, 6.2, 5.1, 6.8, 4.4];
  // 西 / 东沿街楼（门面朝街区中心，venues 槽位在门前人行道）
  const sideSegments: [number, number][] = [[-7.3, 2.9], [-3.6, 3.7], [0.4, 3.9], [4.3, 3.5], [7.6, 2.7]];
  sideSegments.forEach(([z, len], i) => {
    building(-13.15, z, 2.1, len, rowHeights[i] * hs * (0.9 + rand() * 0.25), "E");
    building(13.15, z, 2.1, len, rowHeights[(i + 2) % 5] * hs * (0.9 + rand() * 0.25), "W");
  });
  // 南沿街楼（大道入口在中央留空，spawn 在入口街道上）
  ([[-10.4, 5.6], [-5.0, 4.6], [5.0, 4.6], [10.4, 5.6]] as [number, number][]).forEach(([x, w], i) =>
    building(x, -9.25, w, 1.9, rowHeights[(i + 1) % 5] * hs * 0.92, "N"));
  // 北侧：有水的城市是水岸（水体+栏杆），其余是北沿街楼（中央地标楼带大屏）
  if (theme.water) {
    box("water", 0, -0.14, 10.6, 32, 0.1, 4.8, M.water);
    for (let i = 0; i < 12; i++)
      box(`ripple-${i}`, -12 + (i * 4.7) % 24, -0.03, 8.9 + (i % 4) * 0.85, 0.9 + (i % 3) * 0.5, 0.015, 0.07, M.tin);
    for (let i = 0; i <= 13; i++) box(`rail-post-${i}`, -13 + i * 2, 0, 8.18, 0.09, 0.85, 0.09, M.iron);
    box("rail-bar", 0, 0.8, 8.18, 26.4, 0.07, 0.09, M.iron);
    box("rail-bar-low", 0, 0.42, 8.18, 26.4, 0.05, 0.07, M.iron);
    block(0, 8.18, 26.4, 0.2);
  } else {
    ([[-9.8, 5.2], [-4.6, 4.4], [0, 4.4], [4.6, 4.4], [9.8, 5.2]] as [number, number][]).forEach(([x, w], i) =>
      building(x, 9.15, w, 2.1, (i === 2 ? 8.6 : rowHeights[i]) * hs, "S",
        i === 2 ? { screen: true, gabled: false } : undefined));
  }

  // ---- 通用道具 ----
  const tree = (id: string, x: number, z: number, scale = 1) => {
    block(x, z, 0.36 * scale, 0.36 * scale);
    if (theme.tree === "palm") {
      cyl(`${id}-trunk`, x, 0, z, 0.2 * scale, 2.6 * scale, M.trunk, { top: 0.13 * scale, rot: [0.1, 0, 0.14] });
      const topX = x - 0.36 * scale, topY = 2.6 * scale;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        box(`${id}-frond-${i}`, topX + Math.cos(a) * 0.75 * scale, topY + 0.12, z + Math.sin(a) * 0.75 * scale,
          1.6 * scale, 0.05, 0.3 * scale, M.leaf, [Math.sin(a) * 0.42, -a, -Math.cos(a) * 0.42]);
      }
      sphere(`${id}-coconuts`, topX, topY - 0.08, z, 0.34 * scale, M.trunk);
    } else if (theme.tree === "pine" || theme.tree === "cedar") {
      const tall = theme.tree === "cedar" ? 1.35 : 1;
      cyl(`${id}-trunk`, x, 0, z, 0.24 * scale, 1.1 * scale, M.trunk);
      cyl(`${id}-cone-a`, x, 0.9 * scale, z, 1.7 * scale, 1.9 * scale * tall, M.leaf, { top: 0.05, tess: 8 });
      cyl(`${id}-cone-b`, x, (0.9 + 1.25 * tall) * scale, z, 1.15 * scale, 1.5 * scale * tall, M.leaf, { top: 0.05, tess: 8 });
    } else {
      cyl(`${id}-trunk`, x, 0, z, 0.24 * scale, 1.7 * scale, M.trunk, { top: 0.16 * scale });
      sphere(`${id}-crown-a`, x, 2.25 * scale, z, 1.65 * scale, M.leaf, [1, 0.88, 1]);
      sphere(`${id}-crown-b`, x + 0.42 * scale, 2.75 * scale, z + 0.2 * scale, 1.1 * scale, M.leaf);
    }
  };
  const streetLamp = (id: string, x: number, z: number, armDx: number) => {
    cyl(`${id}-pole`, x, 0, z, 0.11, 3.3, M.iron);
    box(`${id}-arm`, x + armDx * 0.4, 3.22, z, 0.85, 0.07, 0.07, M.iron);
    sphere(`${id}-globe`, x + armDx * 0.78, 3.18, z, 0.3, M.accent);
    block(x, z, 0.26, 0.26);
  };
  const bench = (id: string, x: number, z: number, rotY = 0) => {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    box(`${id}-seat`, x, 0.42, z, 1.7, 0.09, 0.52, M.wood, [0, rotY, 0]);
    box(`${id}-back`, x - s * 0.26, 0.68, z + c * 0.26, 1.7, 0.34, 0.08, M.wood, [0, rotY, 0]);
    for (const dx of [-0.65, 0.65]) box(`${id}-leg-${dx}`, x + c * dx, 0, z - s * dx, 0.1, 0.42, 0.44, M.iron, [0, rotY, 0]);
    block(x, z, Math.abs(c) > 0.5 ? 1.7 : 0.6, Math.abs(c) > 0.5 ? 0.6 : 1.7);
  };
  const planter = (id: string, x: number, z: number) => {
    box(`${id}-box`, x, 0, z, 1.15, 0.5, 0.85, M.tin);
    sphere(`${id}-shrub`, x, 0.72, z, 0.95, M.leaf, [1.15, 0.62, 0.85]);
    block(x, z, 1.15, 0.85);
  };
  const table = (id: string, x: number, z: number, w: number, d: number, h = 0.84) => {
    box(`${id}-top`, x, h, z, w, 0.09, d, M.wood);
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.38, 0.38])
      box(`${id}-leg-${dx}-${dz}`, x + w * dx, 0, z + d * dz, 0.09, h, 0.09, M.iron);
    block(x, z, w, d);
  };
  const canopy = (id: string, x: number, z: number, w = 2.6, style: StandardMaterial = M.roof) => {
    for (const dx of [-0.46, 0.46]) for (const dz of [-0.36, 0.36])
      box(`${id}-post-${dx}-${dz}`, x + w * dx, 0, z + dz, 0.13, 2.1, 0.13, M.wood);
    box(`${id}-roof`, x, 2.1, z, w, 0.16, 1.5, style);
    box(`${id}-trim`, x, 1.98, z - 0.78, w, 0.14, 0.06, M.accent);
    block(x, z, w * 0.94, 0.9);
  };
  const stall = (id: string, x: number, z: number, sign: StandardMaterial, goods: StandardMaterial) => {
    box(`${id}-counter`, x, 0, z, 2.2, 0.88, 0.85, M.wood);
    for (const dx of [-1.0, 1.0]) box(`${id}-post-${dx}`, x + dx, 0, z + 0.32, 0.1, 2.3, 0.1, M.wood);
    box(`${id}-roof`, x, 2.3, z, 2.6, 0.14, 1.5, M.roof);
    box(`${id}-sign`, x, 1.92, z - 0.62, 2.0, 0.36, 0.08, sign);
    for (let i = 0; i < 4; i++)
      cyl(`${id}-goods-${i}`, x - 0.75 + i * 0.5, 0.9, z - 0.12, 0.3, 0.2, i % 2 ? goods : M.paper);
    block(x, z, 2.3, 0.95);
  };
  const showcase = (id: string, x: number, z: number, w: number) => {
    box(`${id}-plinth`, x, 0, z, w, 0.85, 0.9, M.tin);
    box(`${id}-case`, x, 0.86, z, w, 0.14, 0.92, M.window);
    block(x, z, w, 0.92);
  };
  const board = (id: string, x: number, z: number) => {
    for (const dx of [-0.5, 0.5]) box(`${id}-post-${dx}`, x + dx, 0, z, 0.09, 1.2, 0.1, M.iron);
    box(`${id}-frame`, x, 1.12, z, 1.25, 0.7, 0.1, M.wood);
    box(`${id}-paper`, x, 1.2, z - 0.065, 1.02, 0.52, 0.03, M.paper);
    block(x, z, 1.25, 0.26);
  };

  // 树 / 路灯 / 长椅 / 花坛：全部避开 WORLD_LAYOUT 槽位（≥1.2m）
  const treeSpots: [number, number, number][] = [
    [-9.6, -6.3, 1], [9.6, -6.3, 1], [-3.3, -6.3, 0.9], [3.3, -6.3, 0.9],
    [-9.9, -0.6, 1.05], [-4.9, 3.9, 1], [4.9, 3.9, 1], [-9.6, 4.6, 1], [9.9, 4.4, 1],
  ];
  treeSpots.forEach(([x, z, s], i) => tree(`tree-${i}`, x, z, s));
  streetLamp("lamp-avenue-sw", -2.65, -7.2, 1);
  streetLamp("lamp-avenue-se", 2.65, -7.2, -1);
  streetLamp("lamp-avenue-nw", -2.65, 1.4, 1);
  streetLamp("lamp-avenue-ne", 2.65, 1.4, -1);
  streetLamp("lamp-cross-w", -6.2, -3.15, 1);
  streetLamp("lamp-cross-e", 6.2, -3.15, -1);
  streetLamp("lamp-plaza-w", -5.2, 7.95, 1);
  streetLamp("lamp-plaza-e", 5.2, 7.95, -1);
  streetLamp("lamp-south-w", -7.4, -6.35, 1);
  streetLamp("lamp-south-e", 7.4, -6.35, -1);
  bench("bench-plaza-w", -3.4, 4.75);
  bench("bench-plaza-e", 3.4, 4.75);
  bench("bench-plaza-nw", -8.9, 6.5, Math.PI / 2);
  bench("bench-plaza-ne", 8.9, 3.7);
  bench("bench-south-w", -8.6, -6.35);
  bench("bench-south-e", 8.6, -6.35);
  planter("planter-spawn-w", -3.15, -8.7);
  planter("planter-spawn-e", 3.15, -8.7);
  planter("planter-plaza-w", -10.3, 8.0);
  planter("planter-plaza-e", 10.3, 8.0);
  pointLamp("plaza-light", 0, 3.6, 5.6, 13, 0.55);
  pointLamp("avenue-light", 0, 3.4, -6.2, 11, 0.45);
  pointLamp("cross-light", -6.2, 3.2, -4.4, 10, 0.4);

  // ---- 每城地标与特色小景（保留原灰盒意象，放大/移位适配街区）----
  // 小景锚点避开全部槽位：A 西南草坪 / B 大道东 / C 东南草坪 / D 西草坪 / E 东草坪
  const A = { x: -6.2, z: -1.9 }, B = { x: 3.6, z: 2.6 }, C = { x: 6.6, z: -2.4 };
  const backdropTower = (id: string, x: number, z: number, w: number, h: number) => {
    box(`${id}-body`, x, 0, z, w, h, w, mat(`${id}-glass`, "#2E3A4A"));
    box(`${id}-windows`, x, h * 0.35, z - w / 2 - 0.04, w * 0.7, h * 0.5, 0.06, M.window);
  };
  const bridge = (id: string, style: StandardMaterial, lanterns: boolean) => {
    for (let i = 0; i < 5; i++) {
      const t = i / 4, z = 8.1 + t * 3.9, y = 0.25 + Math.sin(t * Math.PI) * 0.85;
      box(`${id}-deck-${i}`, 0, y, z, 2.3, 0.16, 1.05, style, [(t - 0.5) * 0.55, 0, 0]);
    }
    for (const side of [-1, 1]) box(`${id}-rail-${side}`, side * 1.08, 1.05, 10.05, 0.09, 0.09, 4.3, style, [0, 0, 0]);
    if (lanterns) for (let i = 0; i < 6; i++)
      sphere(`${id}-lantern-${i}`, -10 + i * 4, 1.22, 8.18, 0.34, M.accent, [0.85, 1.1, 0.85]);
  };
  const laundry = (id: string, x: number, z: number) => {
    for (const dx of [-1.5, 1.5]) cyl(`${id}-pole-${dx}`, x + dx, 0, z, 0.09, 2.5, M.wood);
    box(`${id}-line`, x, 2.42, z, 3.1, 0.03, 0.03, M.iron);
    for (let i = 0; i < 5; i++)
      box(`${id}-cloth-${i}`, x - 1.2 + i * 0.6, 1.78, z, 0.46, 0.62, 0.04,
        [M.paper, M.paint, signMats[i % signMats.length]][i % 3]);
    block(x, z, 3.1, 0.3);
  };

  switch (leadId) {
    case "davis": {
      backdropTower("backdrop-w", -16.9, -4.5, 3.4, 15);
      backdropTower("backdrop-e", 16.9, 2.5, 3.2, 12.5);
      backdropTower("backdrop-nw", -16.9, 5.5, 3.0, 11);
      // High Line 铁轨小景
      for (const dx of [-0.42, 0.42]) box(`highline-rail-${dx}`, A.x + dx, 0.06, A.z, 0.07, 0.09, 3.6, M.iron);
      for (let i = 0; i < 7; i++) box(`highline-sleeper-${i}`, A.x, 0.03, A.z - 1.6 + i * 0.53, 1.2, 0.06, 0.16, M.wood);
      tree("highline-tree", A.x - 1.5, A.z + 1.2, 0.9);
      // 书店外摆书桌
      table("bookstore-table", B.x, B.z, 2.4, 1.0);
      for (let i = 0; i < 7; i++)
        box(`book-${i}`, B.x - 0.9 + i * 0.3, 0.94, B.z, 0.17, 0.2 + (i % 3) * 0.07, 0.44, i % 2 ? M.paper : M.paint);
      board("bookstore-board", B.x + 1.9, B.z - 0.9);
      // 餐车
      box("foodcart-body", C.x, 0.25, C.z, 1.5, 1.5, 2.6, M.tin);
      box("foodcart-window", C.x - 0.78, 1.15, C.z, 0.06, 0.75, 1.9, M.window);
      box("foodcart-awning", C.x - 0.55, 2.0, C.z, 1.7, 0.1, 2.8, signMats[0]);
      for (const dz of [-0.9, 0.9]) cyl(`foodcart-wheel-${dz}`, C.x - 0.6, 0, C.z + dz, 0.5, 0.14, M.iron, { rot: [0, 0, Math.PI / 2] });
      block(C.x, C.z, 1.6, 2.7);
      break;
    }
    case "noah": {
      // 海堤外远山 + 雪顶
      cyl("mountain-w", -9.5, 0, 15.5, 13, 6.5, mat("mountain", "#5E7A84"), { top: 0.1, tess: 7 });
      cyl("mountain-w-snow", -9.5, 4.9, 15.5, 3.4, 1.7, M.white, { top: 0.1, tess: 7 });
      cyl("mountain-e", 8.5, 0, 16.5, 15, 7.5, mat("mountain-2", "#54707E"), { top: 0.1, tess: 7 });
      cyl("mountain-e-snow", 8.5, 5.7, 16.5, 3.9, 1.9, M.white, { top: 0.1, tess: 7 });
      canopy("seawall-shelter", A.x, A.z, 2.8);
      bench("seawall-bench", A.x, A.z + 0.1);
      stall("granville-stall", C.x, C.z, signMats[0], M.leaf);
      table("produce-table", B.x, B.z, 2.2, 1.0);
      for (let i = 0; i < 6; i++)
        sphere(`produce-${i}`, B.x - 0.8 + i * 0.32, 1.02, B.z, 0.24, i % 3 ? M.leaf : M.accent);
      for (let i = 0; i < 5; i++) box(`boardwalk-${i}`, 8.6, 0.03, 5.2 + i * 0.55, 1.9, 0.06, 0.5, M.wood);
      break;
    }
    case "luca": {
      box("sand", 0, 0.01, 8.12, 26.4, 0.05, 0.85, mat("sand", "#EAD9AE"));
      cyl("hill", 14.5, 0, 15, 12, 6, mat("hill-green", "#4E7A52"), { top: 1.2, tess: 8 });
      // 彩绘台阶
      for (let i = 0; i < 6; i++)
        box(`painted-step-${i}`, A.x, i * 0.17, A.z - 1.3 + i * 0.52, 1.9, 0.18, 0.55, signMats[i % signMats.length]);
      block(A.x, A.z, 1.95, 3.3);
      laundry("courtyard-laundry", B.x, B.z);
      for (let i = 0; i < 4; i++)
        cyl(`rehearsal-drum-${i}`, B.x - 0.9 + i * 0.6, 0, B.z + 1.05, 0.46, 0.42 + (i % 2) * 0.1, i % 2 ? M.wood : M.paint);
      block(B.x, B.z + 1.05, 2.3, 0.55);
      stall("coconut-stall", C.x, C.z, signMats[0], M.leaf);
      for (const [ux, uz] of [[-8.8, 7.7], [8.8, 7.7]] as const) {
        cyl(`umbrella-pole-${ux}`, ux, 0, uz, 0.07, 2.0, M.wood);
        cyl(`umbrella-top-${ux}`, ux, 1.85, uz, 2.1, 0.5, signMats[ux < 0 ? 0 : 2], { top: 0.08, tess: 8 });
        block(ux, uz, 0.3, 0.3);
      }
      break;
    }
    case "minato": {
      bridge("sumida-bridge", mat("bridge-red", "#A83E3E"), true);
      // 喫茶店柜台
      box("kissaten-counter", A.x, 0, A.z, 2.5, 0.95, 0.95, M.wood);
      box("kissaten-awning", A.x, 2.05, A.z - 0.25, 2.9, 0.1, 1.5, mat("noren", "#3E4E6E"));
      for (const dx of [-1.3, 1.3]) box(`kissaten-post-${dx}`, A.x + dx, 0, A.z - 0.8, 0.1, 2.1, 0.1, M.wood);
      for (let i = 0; i < 4; i++) cyl(`kissaten-cup-${i}`, A.x - 0.8 + i * 0.52, 0.96, A.z, 0.2, 0.15, M.paper);
      block(A.x, A.z, 2.6, 1.05);
      // 自动贩卖机
      for (let i = 0; i < 2; i++) {
        box(`vending-${i}`, B.x - 0.55 + i * 1.1, 0, B.z, 0.95, 1.9, 0.7, i ? signMats[2] : signMats[0]);
        box(`vending-glass-${i}`, B.x - 0.55 + i * 1.1, 0.75, B.z - 0.37, 0.66, 1.0, 0.04, M.window);
      }
      block(B.x, B.z, 2.2, 0.8);
      showcase("mask-case", C.x, C.z, 2.2);
      for (let i = 0; i < 3; i++)
        sphere(`paper-mask-${i}`, C.x - 0.65 + i * 0.65, 1.28, C.z, 0.46, M.paper, [0.72, 1, 0.42]);
      break;
    }
    case "jaewon": {
      backdropTower("backdrop-w", -16.9, -2, 3.2, 13);
      backdropTower("backdrop-e", 16.9, 4, 3.2, 11.5);
      // 竖式霓虹招牌
      for (const [sx, sz, si] of [[-12.02, -3.6, 0], [-12.02, 0.4, 1], [12.02, -3.6, 2], [12.02, 0.4, 3]] as const)
        box(`neon-vertical-${sx}-${sz}`, sx, 1.6, sz, 0.1, 3.6, 0.55, signMats[si % signMats.length]);
      table("convenience-terrace", A.x, A.z, 2.2, 1.1);
      for (let i = 0; i < 4; i++) cyl(`noodle-cup-${i}`, A.x - 0.75 + i * 0.5, 0.94, A.z, 0.2, 0.24, M.paper);
      // 街机柜一排
      for (let i = 0; i < 4; i++) {
        const x = B.x - 1.65 + i * 1.1;
        box(`arcade-cabinet-${i}`, x, 0, B.z, 0.95, 1.78, 0.85, M.iron);
        box(`arcade-screen-${i}`, x, 0.95, B.z - 0.45, 0.72, 0.68, 0.05, signMats[i % signMats.length]);
        box(`arcade-panel-${i}`, x, 0.78, B.z - 0.52, 0.8, 0.09, 0.26, M.wood);
      }
      block(B.x, B.z, 4.5, 1.1);
      showcase("book-rack", C.x, C.z, 2.2);
      for (let i = 0; i < 7; i++)
        box(`book-alley-${i}`, C.x - 0.85 + i * 0.28, 1.0, C.z, 0.15, 0.32 + (i % 3) * 0.09, 0.42, i % 3 ? M.paper : M.paint);
      break;
    }
    case "elian": {
      // 湖上喷泉 + 钟楼
      cyl("fountain-base", 0, -0.05, 11.0, 2.2, 0.35, M.tin);
      cyl("fountain-jet", 0, 0.25, 11.0, 0.85, 5.2, mat("fountain-spray", "#EAF4F8", 0.35), { top: 0.14, tess: 8 });
      sphere("fountain-mist", 0, 5.6, 11.0, 1.5, mat("fountain-mist", "#FFFFFF", 0.3), [1, 0.55, 1]);
      box("clock-tower", -10.7, 0, 8.75, 1.6, 6.8, 1.6, buildingMats[0]);
      cyl("clock-roof", -10.7, 6.8, 8.75, 2.0, 1.7, mat("clock-roof", "#3E6E7A"), { top: 0.08, tess: 4 });
      cyl("clock-face", -10.7, 5.15, 7.9, 0.95, 0.1, M.white, { rot: [Math.PI / 2, 0, 0] });
      block(-10.7, 8.75, 1.65, 1.65);
      for (let i = 0; i < 5; i++) cyl(`dock-piling-${i}`, -12 + i * 1.1, -0.1, 8.75, 0.18, 0.8, M.wood);
      // 黄色电车停在东西街东段
      for (const dz of [-0.42, 0.42]) box(`tram-rail-${dz}`, 7.0, 0.035, -4.5 + dz, 4.6, 0.05, 0.08, M.iron);
      box("tram-body", 7.0, 0.35, -4.5, 3.6, 1.85, 1.15, mat("tram-yellow", "#E8B84B"));
      box("tram-windows", 7.0, 1.35, -5.1, 3.2, 0.62, 0.05, M.window);
      box("tram-roof", 7.0, 2.2, -4.5, 3.75, 0.14, 1.3, M.roof);
      block(7.0, -4.5, 3.7, 1.25);
      table("parts-market", C.x, C.z, 2.2, 1.1);
      for (let i = 0; i < 6; i++)
        cyl(`brass-ring-${i}`, C.x - 0.8 + (i % 3) * 0.7, 0.95, C.z - 0.25 + Math.floor(i / 3) * 0.5, 0.3, 0.06, M.accent);
      board("lake-board", A.x, A.z);
      break;
    }
    case "conor": {
      bridge("canal-bridge", M.iron, false);
      // 砖房彩门
      const doorColors = ["#B84A3E", "#2E7D74", "#E8B84B", "#3E5A9E", "#7A4E8A", "#3E7C59"];
      [-7.3, -3.6, 0.4].forEach((z, i) => {
        box(`color-door-w-${i}`, -12.0, 0, z + 0.8, 0.08, 2.05, 0.85, mat(`door-${i}`, doorColors[i]));
        box(`color-door-e-${i}`, 12.0, 0, z - 0.8, 0.08, 2.05, 0.85, mat(`door-e-${i}`, doorColors[i + 3]));
      });
      board("canal-board", A.x, A.z);
      bench("canal-bench", A.x + 1.9, A.z + 0.6);
      table("records-bin", B.x, B.z, 2.6, 1.05);
      for (let i = 0; i < 7; i++) {
        const disc = cyl(`record-${i}`, B.x - 0.95 + i * 0.32, 0.98, B.z, 0.34, 0.035, i % 2 ? M.iron : M.paint);
        disc.rotation.z = Math.PI / 2;
      }
      stall("bread-stall", C.x, C.z, signMats[0], M.accent);
      cyl("pub-sign-pole", 6.6, 0, 2.1, 0.09, 2.9, M.iron);
      box("pub-sign", 6.6, 2.25, 2.1, 0.95, 0.62, 0.07, signMats[1]);
      block(6.6, 2.1, 0.3, 0.3);
      break;
    }
    case "mikkel": {
      // 港湾小船
      box("boat-hull", 6.5, -0.05, 10.7, 3.0, 0.55, 1.05, mat("boat-red", "#A83E3E"));
      cyl("boat-mast", 6.5, 0.4, 10.7, 0.08, 2.9, M.wood);
      box("boat-sail", 6.95, 1.15, 10.7, 0.95, 1.9, 0.05, M.white, [0, 0, 0.18]);
      // 自行车（港屋城市日常）
      const bike = (id: string, x: number, z: number, color: string) => {
        const frame = mat(`${id}-frame`, color);
        for (const dx of [-0.42, 0.42]) {
          const wheel = MeshBuilder.CreateTorus(`${key}/${id}-wheel-${dx}`,
            { diameter: 0.62, thickness: 0.045, tessellation: 18 }, scene);
          wheel.position.set(x + dx, 0.33, z);
          wheel.material = M.iron; wheel.parent = root; wheel.isPickable = false;
        }
        box(`${id}-bar`, x, 0.62, z, 0.85, 0.06, 0.06, frame, [0, 0, 0.1]);
        box(`${id}-seat`, x - 0.3, 0.88, z, 0.3, 0.06, 0.16, M.iron);
        box(`${id}-basket`, x + 0.52, 0.72, z, 0.3, 0.26, 0.34, M.wood);
        block(x, z, 1.15, 0.4);
      };
      bike("bike-w", -8.3, 7.75, "#B84A3E");
      bike("bike-e", 8.4, 7.75, "#3E6E8A");
      bike("bike-mid", -2.9, 8.0, "#3E7C59");
      for (let i = 0; i < 4; i++)
        box(`harbour-step-${i}`, A.x, i * 0.14, A.z - 0.8 + i * 0.52, 2.0, 0.15, 0.55, M.wood);
      block(A.x, A.z, 2.05, 2.2);
      showcase("library-display", B.x, B.z, 2.6);
      for (let i = 0; i < 5; i++)
        box(`library-plan-${i}`, B.x - 0.95 + i * 0.48, 1.01, B.z, 0.36, 0.02, 0.55, M.paper);
      stall("bakery-stall", C.x, C.z, signMats[2], M.wood);
      break;
    }
    case "alonso": {
      // 剧场门头灯泡 + 台阶（北中央地标楼前）
      box("theatre-marquee", 0, 2.95, 7.92, 4.3, 0.55, 0.5, signMats[0]);
      for (let i = 0; i < 8; i++) sphere(`marquee-bulb-${i}`, -1.85 + i * 0.53, 2.82, 7.68, 0.13, M.accent);
      for (let i = 0; i < 3; i++)
        box(`theatre-step-${i}`, 0, i * 0.11, 7.85, 3.4 - i * 0.5, 0.12, 0.7 - i * 0.16, M.curb);
      block(0, 7.85, 3.45, 0.72);
      laundry("gothic-laundry", A.x, A.z);
      // 马赛克长椅
      for (let i = 0; i < 5; i++)
        box(`mosaic-seat-${i}`, B.x - 1.1 + i * 0.55, 0.42, B.z, 0.53, 0.12, 0.62, signMats[i % signMats.length]);
      for (const dx of [-1.15, 1.15]) box(`mosaic-leg-${dx}`, B.x + dx, 0, B.z, 0.16, 0.42, 0.55, M.tin);
      block(B.x, B.z, 2.85, 0.7);
      stall("flower-stall", C.x, C.z, signMats[1], M.paint);
      for (let i = 0; i < 5; i++) {
        cyl(`flower-vase-${i}`, C.x - 0.85 + i * 0.42, 0.9, C.z + 0.18, 0.16, 0.3, M.tin);
        sphere(`flower-head-${i}`, C.x - 0.85 + i * 0.42, 1.38, C.z + 0.18, 0.2, i % 2 ? M.paint : M.accent);
      }
      break;
    }
    case "singapore": {
      backdropTower("skyline-w", -9.5, 14.5, 3.2, 12);
      backdropTower("skyline-m", -2.5, 15.5, 3.6, 14.5);
      backdropTower("skyline-e", 5.5, 15, 3.2, 11);
      backdropTower("skyline-far", 11.5, 14.5, 3.0, 9.5);
      // 超级树（滨海花园意象）
      const supertree = (id: string, x: number, z: number, h: number) => {
        cyl(`${id}-trunk`, x, 0, z, 0.55, h, M.trunk, { top: 0.34 });
        cyl(`${id}-canopy`, x, h, z, 3.0, 0.22, M.leaf, { top: 2.2, tess: 12 });
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          sphere(`${id}-light-${i}`, x + Math.cos(a) * 1.25, h - 0.12, z + Math.sin(a) * 1.25, 0.17, M.accent);
        }
        block(x, z, 0.62, 0.62);
      };
      supertree("supertree-w", -9.8, 6.2, 4.6);
      supertree("supertree-e", 9.8, 6.2, 4.6);
      supertree("supertree-n", 0, 9.1, 5.4);
      stall("hawker-stall-b", B.x, B.z, signMats[0], M.accent);
      stall("hawker-stall-c", C.x, C.z, signMats[1], M.paint);
      canopy("hawker-seating", A.x, A.z, 3.0, signMats[2]);
      table("hawker-table", A.x, A.z + 0.15, 1.9, 0.85);
      for (let i = 0; i < 4; i++) box(`boardwalk-${i}`, -8.6, 0.03, 3.9 + i * 0.55, 1.9, 0.06, 0.5, M.wood);
      break;
    }
  }

  // 探索地点光环（与 points 对齐）
  for (const anchor of definition.points) {
    const ring = MeshBuilder.CreateTorus(`${key}/${anchor.id}/ring`,
      { diameter: 0.85, thickness: 0.06, tessellation: 28 }, scene);
    ring.position.set(anchor.x, 0.09, anchor.z);
    ring.material = M.accent; ring.isPickable = false; ring.parent = root;
    cyl(`${anchor.id}/dot`, anchor.x, 0.04, anchor.z, 0.16, 0.04, M.accent);
  }

  let disposed = false;
  return {
    ...definition, root, obstacles,
    dispose() {
      if (disposed) return;
      disposed = true;
      lights.forEach((l) => l.dispose());
      root.dispose();
      materials.forEach((m) => m.dispose());
      scene.clearColor = prevSky;
      scene.fogMode = prevFog.mode;
      scene.fogColor = prevFog.color;
      scene.fogDensity = prevFog.density;
    },
  };
}
