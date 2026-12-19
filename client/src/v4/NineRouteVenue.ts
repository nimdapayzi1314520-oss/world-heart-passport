/**
 * 十城 3D 城市街区（3D 化返工）：打开即一座可步行的城市街区——十字街道、
 * 人行道广场、沿街建筑群（窗格/招牌/屋顶）、路灯长椅树木、水体、渐变天空
 * 穹顶+云朵+远景剪影环，以及每城标志性地标剪影（背景层，不挡动线）。
 * 纽约（davis）另在东西草坪各建一间可进入的程序化室内：Day2 纪录片
 * 工作室与 Day3 试映室（低墙+半开放屋顶，第三人称镜头可俯瞰室内；
 * 非正式 GLB，仓库内无 GLB 本体）。布局对齐 World3DTypes.WORLD_LAYOUT：
 * spawn 在南侧街道，主线在北侧广场，venues/npcs/convergence 等全部
 * 槽位避开碰撞、可走可达；剧情互动点坐标不动。
 *
 * 人物不在此内置：男主/NPC/玩家由 World3DGame 按 GameData 动态放置
 * （LeadFigure.createLeadFigure / createPersonFigure）。
 * 诚实标注：程序化街区缩景，非正式美术，artStatus 恒为 GREYBOX_PREVIEW。
 * 性能：全部静态几何按材质合并（MergeMeshes），运行时 child meshes
 * 约 35–55（draw call 同量级，远低于 420 预算）；合并前图元数记在
 * root.metadata.authoredMeshes，顶点总量约 3 万级，手机可承受。
 */

import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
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
  // 专用材质（不走 mat 缓存，避免与不透明同色材质误合并）：天空/云/光晕/光束/招牌字
  const textures: DynamicTexture[] = [];
  const mixHex = (a: string, b: string, t: number) =>
    Color3.Lerp(Color3.FromHexString(a), Color3.FromHexString(b), t).toHexString();
  const flatMat = (id: string, hex: string, alpha = 1, glow = 0) => {
    const m = new StandardMaterial(`${key}/${id}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = Color3.Black();
    if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
    if (alpha < 1) m.alpha = alpha;
    materials.push(m);
    return m;
  };
  const cloudMat = flatMat("cloud", mixHex(theme.fog, "#FFFFFF", 0.55), 0.82, 0.25);
  cloudMat.fogEnabled = false;
  const glowMat = flatMat("lamp-glow", theme.accent, 0.26, 0.7);
  glowMat.disableLighting = true;
  const beamMat = flatMat("projector-beam", "#FFE9B8", 0.16, 0.9);
  beamMat.disableLighting = true;
  beamMat.backFaceCulling = false;
  const darkGlass = mat("dark-glass", "#232A33", 0.1);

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
  /** 两点间细杆（桥索/吊臂/手臂等）：盒体沿 +z 对齐方向向量。 */
  const beamBetween = (id: string, a: [number, number, number], b: [number, number, number],
    thick: number, style: StandardMaterial): Mesh => {
    const va = new Vector3(a[0], a[1], a[2]), vb = new Vector3(b[0], b[1], b[2]);
    const o = MeshBuilder.CreateBox(`${key}/${id}`,
      { width: thick, height: thick, depth: Vector3.Distance(va, vb) }, scene);
    o.position.copyFrom(va.add(vb).scale(0.5));
    o.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      new Vector3(0, 0, 1), vb.subtract(va).normalize(), new Quaternion());
    o.material = style; o.parent = root; o.isPickable = false;
    return o;
  };

  // ---- 天空：渐变穹顶（顶点色）+ 日/月 + 云朵 + 外围地面 + 远景剪影环 ----
  // 穹顶/云/日月关 fog 并与 theme.sky/fog 同源配色；dispose 恢复 clearColor/fog 原值（见文末）。
  const skyMat = flatMat("sky-dome", "#FFFFFF");
  skyMat.disableLighting = true;
  skyMat.fogEnabled = false;
  skyMat.backFaceCulling = false;
  const dome = MeshBuilder.CreateSphere(`${key}/sky-dome`,
    { diameter: 96, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  dome.parent = root; dome.isPickable = false; dome.material = skyMat;
  dome.alwaysSelectAsActiveMesh = true;
  {
    const pos = dome.getVerticesData("position") ?? [];
    const zenith = Color3.FromHexString(mixHex(theme.sky, "#1E2A44", 0.35));
    const mid = Color3.FromHexString(theme.sky);
    const horizon = Color3.FromHexString(mixHex(theme.fog, "#FFFFFF", 0.22));
    const below = Color3.FromHexString(theme.fog);
    const colors: number[] = [];
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / 48;
      const c = y < 0 ? Color3.Lerp(horizon, below, Math.min(1, -y * 3))
        : y < 0.18 ? Color3.Lerp(horizon, mid, y / 0.18)
        : Color3.Lerp(mid, zenith, Math.min(1, (y - 0.18) / 0.55));
      colors.push(c.r, c.g, c.b, 1);
    }
    dome.setVerticesData("color", colors);
  }
  const nightSky = leadId === "jaewon" || leadId === "singapore";
  const sunDir = new Vector3(0.55, 1, -0.35).normalize();
  const sunDiscMat = flatMat("sun-disc", nightSky ? "#E8EEF8" : mixHex(theme.sun, "#FFFFFF", 0.3), 1, 0.9);
  sunDiscMat.disableLighting = true; sunDiscMat.fogEnabled = false;
  const sunHaloMat = flatMat("sun-halo", nightSky ? "#B8C8E8" : theme.sun, 0.22, 0.7);
  sunHaloMat.disableLighting = true; sunHaloMat.fogEnabled = false;
  sphere("sun-disc", sunDir.x * 44, sunDir.y * 44, sunDir.z * 44, nightSky ? 2.2 : 3.4, sunDiscMat);
  sphere("sun-halo", sunDir.x * 44, sunDir.y * 44, sunDir.z * 44, nightSky ? 4.6 : 7.5, sunHaloMat);
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2, r = 20 + rand() * 14;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = 15 + rand() * 9;
    for (let j = 0; j < 3; j++)
      sphere(`cloud-${i}-${j}`, cx + (j - 1) * (2.6 + rand() * 1.4), cy + (j === 1 ? 0.55 : 0),
        cz + (rand() - 0.5) * 2.4, 4.6 + rand() * 2.4, cloudMat, [1.5 + rand() * 0.5, 0.3, 0.95]);
  }
  // 外围地面：水城为湖海面、其余为城市肌理，与 fog 融合出地平线
  box("outer-ground", 0, -0.3, 0, 120, 0.08, 120,
    mat("outer-ground", theme.water ? mixHex(theme.waterColor, theme.fog, 0.35)
      : mixHex(theme.ground, theme.fog, 0.3), theme.water ? 0.08 : 0));
  // 远景剪影环（r≈30，背景层不登记 obstacles）：天际线城 vs 山丘城
  const backdropA = mat("backdrop-a", mixHex(theme.sky, theme.ground, 0.55));
  const backdropB = mat("backdrop-b", mixHex(theme.sky, theme.ground, 0.68));
  const hillMat = mat("backdrop-hill", mixHex(theme.foliage, theme.sky, 0.45));
  const skylineCity = leadId === "davis" || leadId === "jaewon" || leadId === "minato"
    || leadId === "singapore" || leadId === "alonso";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.12, r = 30 + rand() * 4;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (skylineCity) {
      const h = 7 + rand() * 8;
      box(`backdrop-${i}`, x, -0.25, z, 7 + rand() * 4, h, 4, i % 2 ? backdropA : backdropB,
        [0, -a - Math.PI / 2, 0]);
      if (rand() < 0.3) cyl(`backdrop-spire-${i}`, x, h - 0.25, z, 0.3, 3, backdropB, { top: 0.05 });
    } else {
      cyl(`backdrop-${i}`, x, -0.25, z, 13 + rand() * 7, 4.5 + rand() * 4.5,
        i % 2 ? hillMat : backdropA, { top: 0.6, tess: 7 });
    }
  }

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
  // 车道边线 + 停止线 + 井盖（路面标线层，全部平贴不挡路）
  for (const side of [-1, 1]) {
    box(`edge-avenue-${side}`, side * 1.95, 0.032, -2.6, 0.09, 0.012, 14.6, M.white);
    box(`edge-cross-n-${side}`, side * 8.2, 0.03, -3.68, 10.4, 0.012, 0.09, M.white);
    box(`edge-cross-s-${side}`, side * 8.2, 0.03, -5.32, 10.4, 0.012, 0.09, M.white);
  }
  box("stop-avenue-s", 1.0, 0.034, -6.5, 1.7, 0.012, 0.3, M.white);
  box("stop-avenue-n", -1.0, 0.034, -2.5, 1.7, 0.012, 0.3, M.white);
  box("stop-cross-e", 3.7, 0.032, -5.0, 0.3, 0.012, 0.9, M.white);
  box("stop-cross-w", -3.7, 0.032, -4.0, 0.3, 0.012, 0.9, M.white);
  [[0.9, -7.8], [-1.0, 0.8], [5.5, -4.9], [-6.5, -4.1]].forEach(([x, z], i) =>
    cyl(`manhole-${i}`, x, 0.032, z, 0.55, 0.015, M.iron));
  // 广场入口徽章（平贴铺装图案，避开 story/leadHome 槽位）
  cyl("plaza-medallion", 0, 0.028, 4.45, 3.2, 0.014, M.curb);
  cyl("plaza-medallion-in", 0, 0.042, 4.45, 2.3, 0.014, M.plaza);
  cyl("plaza-medallion-dot", 0, 0.056, 4.45, 0.85, 0.014, M.accent);
  // 大道口花坛（花色取本城招牌色，城市间可辨）
  for (const side of [-1, 1]) {
    box(`flowerbed-${side}`, side * 3.55, 0, 3.62, 1.8, 0.32, 0.55, M.wood);
    box(`flowerbed-soil-${side}`, side * 3.55, 0.32, 3.62, 1.66, 0.05, 0.42, M.trunk);
    for (let i = 0; i < 6; i++)
      sphere(`flowerbed-bloom-${side}-${i}`, side * 3.55 - 0.68 + i * 0.27, 0.5,
        3.62 + (i % 2 ? 0.11 : -0.11), 0.17, signMats[i % signMats.length]);
    block(side * 3.55, 3.62, 1.8, 0.55);
  }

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
    const nx = face === "E" ? 1 : face === "W" ? -1 : 0;
    const nz = face === "S" ? -1 : face === "N" ? 1 : 0;
    const slab = (sid: string, y: number, len: number, hh: number, style: StandardMaterial,
      shift = 0, out2 = 0) =>
      alongX
        ? box(`${id}-${sid}`, x + shift, y, fz + nz * (0.045 + out2), len, hh, 0.09, style)
        : box(`${id}-${sid}`, fx + nx * (0.045 + out2), y, z + shift, 0.09, hh, len, style);
    // 窗格：每层 3 段窗带 + 竖框间隙，个别暗窗（合并后 draw call 不增）
    const floors = h > 8.5 ? 4 : h > 5.5 ? 3 : 2;
    const winSpan = faceLen * 0.78, seg = (winSpan - 0.24) / 3;
    for (let i = 0; i < floors; i++) {
      const y = Math.min(2.9 + (h - 3.7) * (i / Math.max(1, floors - 1)) * 0.92, h - 0.9);
      for (let s = 0; s < 3; s++)
        slab(`win-${i}-${s}`, y, seg, 0.52, rand() < 0.22 ? darkGlass : M.window,
          -winSpan / 2 + seg / 2 + s * (seg + 0.12));
    }
    // 店面玻璃 + 招牌（伪文字块）+ 门 + 雨棚
    slab("storefront", 0.12, faceLen * 0.74, 1.72, darkGlass);
    slab("sign", 2.25, faceLen * 0.62, 0.5, sign, 0, 0.02);
    for (let g = 0; g < 2; g++)
      slab(`sign-glyph-${g}`, 2.38, 0.17, 0.24, M.white, (g - 0.5) * 0.4, 0.075);
    slab("door", 0, 0.95, 2.05, M.iron, 0, 0.045);
    if (alongX) box(`${id}-awning`, x, 2.12, fz + nz * 0.27, faceLen * 0.66, 0.08, 0.62, sign);
    else box(`${id}-awning`, fx + nx * 0.27, 2.12, z, 0.62, 0.08, faceLen * 0.66, sign);
    // 竖招牌（约半数建筑，带伪文字块）
    if (h > 3.6 && rand() < 0.45) {
      const vs = signMats[Math.floor(rand() * signMats.length)];
      const shift = faceLen / 2 - 0.34, vh = Math.min(2.7, h - 1.9);
      slab("vsign", 1.45, 0.44, vh, vs, shift, 0.06);
      for (let g = 0; g < 2; g++)
        slab(`vsign-glyph-${g}`, 1.85 + g * (vh - 0.9), 0.2, 0.34, M.white, shift, 0.115);
    }
    if (opts?.screen) slab("screen", h * 0.52, faceLen * 0.7, h * 0.34, mat(`${id}-screen`, theme.signs[0], 0.65));
    // 屋顶
    if (opts?.gabled ?? theme.gabled) {
      const rise = (alongX ? d : w) * 0.34;
      if (alongX) {
        box(`${id}-roof-a`, x, h + rise * 0.42, z - d * 0.24, w + 0.3, 0.12, d * 0.66, M.roof, [-0.62, 0, 0]);
        box(`${id}-roof-b`, x, h + rise * 0.42, z + d * 0.24, w + 0.3, 0.12, d * 0.66, M.roof, [0.62, 0, 0]);
      } else {
        box(`${id}-roof-a`, x - w * 0.24, h + rise * 0.42, z, w * 0.66, 0.12, d + 0.3, M.roof, [0, 0, 0.62]);
        box(`${id}-roof-b`, x + w * 0.24, h + rise * 0.42, z, w * 0.66, 0.12, d + 0.3, M.roof, [0, 0, -0.62]);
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
  const tree = (id: string, x: number, z: number, scale = 1, kind: TreeKind = theme.tree) => {
    block(x, z, 0.36 * scale, 0.36 * scale);
    box(`${id}-pit`, x, 0.02, z, 0.85 * scale, 0.05, 0.85 * scale, M.curb);
    box(`${id}-mulch`, x, 0.07, z, 0.65 * scale, 0.03, 0.65 * scale, M.trunk);
    if (kind === "palm") {
      cyl(`${id}-trunk`, x, 0, z, 0.2 * scale, 2.6 * scale, M.trunk, { top: 0.13 * scale, rot: [0.1, 0, 0.14] });
      const topX = x - 0.36 * scale, topY = 2.6 * scale;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        box(`${id}-frond-${i}`, topX + Math.cos(a) * 0.75 * scale, topY + 0.12, z + Math.sin(a) * 0.75 * scale,
          1.6 * scale, 0.05, 0.3 * scale, M.leaf, [Math.sin(a) * 0.42, -a, -Math.cos(a) * 0.42]);
      }
      sphere(`${id}-coconuts`, topX, topY - 0.08, z, 0.34 * scale, M.trunk);
    } else if (kind === "pine" || kind === "cedar") {
      const tall = kind === "cedar" ? 1.35 : 1;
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
    sphere(`${id}-halo`, x + armDx * 0.78, 3.18, z, 0.85, glowMat); // 光晕
    cyl(`${id}-pool`, x + armDx * 0.78, 0.035, z, 1.7, 0.012, glowMat); // 地面光池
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
    for (let i = 0; i < 4; i++)
      sphere(`${id}-bloom-${i}`, x + (i % 2 ? 0.32 : -0.32), 0.98, z + (i < 2 ? 0.2 : -0.2),
        0.17, signMats[i % signMats.length]);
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
  // 北段路灯在 z=-1.2：避开纽约两间室内朝大道的门（z=1.4），不封门口走道
  streetLamp("lamp-avenue-nw", -2.65, -1.2, 1);
  streetLamp("lamp-avenue-ne", 2.65, -1.2, -1);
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

  /** 文字招牌：色板恒在；有 DOM 时叠 DynamicTexture 真文字（无 DOM 的测试环境只留色板）。 */
  const signText = (id: string, text: string, x: number, y: number, z: number,
    w: number, h: number, rotY: number, bg = "#232A33", fg = "#FFD57F") => {
    const alongZ = Math.abs(Math.sin(rotY)) > 0.5;
    box(`${id}-board`, x, y - h / 2, z, alongZ ? 0.1 : w, h, alongZ ? w : 0.1,
      mat(`${id}-board`, bg, 0.25));
    if (typeof document === "undefined") return;
    const texture = new DynamicTexture(`${key}/${id}-type`, { width: 512, height: 96 }, scene, true);
    const ctx = texture.getContext();
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = fg; ctx.font = "bold 42px sans-serif";
    ctx.fillText(text, (512 - Math.min(492, ctx.measureText(text).width)) / 2, 62, 492);
    texture.update();
    textures.push(texture);
    const m = flatMat(`${id}-face`, "#FFFFFF", 1, 0.35);
    m.diffuseTexture = texture;
    m.disableLighting = true;
    const plane = MeshBuilder.CreatePlane(`${key}/${id}-face`, { width: w, height: h }, scene);
    plane.position.set(x + Math.sin(rotY) * 0.06, y, z + Math.cos(rotY) * 0.06);
    plane.rotation.y = rotY;
    plane.material = m; plane.parent = root; plane.isPickable = false;
  };

  /**
   * 可进入室内（程序化几何，非正式 GLB）：6×3.6m、低墙 2.7m、半开放屋顶
   * （边梁+横梁+两侧屋檐板，中央敞开保证第三人称镜头俯瞰）、吊灯、假窗。
   * 门开在朝大道一侧（doorSide=+1 东墙 / -1 西墙），门洞宽 1.4m；
   * 墙体 obstacles 分段登记、门洞不登记，玩家半径 0.38 可正常进出。
   */
  const interiorRoom = (id: string, cx: number, cz: number, doorSide: 1 | -1,
    opts: { wall: StandardMaterial; lining: StandardMaterial; floor: StandardMaterial;
      sign: string; signBg: string }) => {
    const W = 6, D = 3.6, H = 2.7, T = 0.18;
    box(`${id}-floor`, cx, 0, cz, W, 0.07, D, opts.floor);
    box(`${id}-threshold`, cx + doorSide * (W / 2 + 0.28), 0.01, cz, 0.72, 0.05, 1.5, M.curb);
    // 北/南墙 + 远侧墙（整段登记）
    for (const s of [-1, 1]) {
      box(`${id}-wall-${s < 0 ? "s" : "n"}`, cx, 0, cz + s * (D / 2 - T / 2), W, H, T, opts.wall);
      block(cx, cz + s * (D / 2 - T / 2), W, T);
      box(`${id}-lining-${s < 0 ? "s" : "n"}`, cx, 0.07, cz + s * (D / 2 - T - 0.02),
        W - 0.4, H - 0.35, 0.04, opts.lining);
      // 假窗：发光窗格嵌墙，两面可见
      const wx = cx - doorSide * 1.7, wz = cz + s * (D / 2 - T / 2);
      box(`${id}-window-frame-${s}`, wx, 1.42, wz, 1.16, 1.06, 0.24, M.iron);
      box(`${id}-window-pane-${s}`, wx, 1.49, wz, 1.02, 0.92, 0.27, M.window);
      box(`${id}-window-mullion-${s}`, wx, 1.49, wz, 0.07, 0.92, 0.29, M.iron);
    }
    box(`${id}-wall-far`, cx - doorSide * (W / 2 - T / 2), 0, cz, T, H, D - 2 * T, opts.wall);
    block(cx - doorSide * (W / 2 - T / 2), cz, T, D - 2 * T);
    box(`${id}-lining-far`, cx - doorSide * (W / 2 - T - 0.02), 0.07, cz,
      0.04, H - 0.35, D - 0.4, opts.lining);
    // 门墙：两段墙 + 门楣，门洞 z∈[cz-0.7, cz+0.7] 不登记 obstacle
    const doorX = cx + doorSide * (W / 2 - T / 2);
    for (const s of [-1, 1]) {
      box(`${id}-wall-door-${s}`, doorX, 0, cz + s * 1.25, T, H, 1.1, opts.wall);
      block(doorX, cz + s * 1.25, T, 1.1);
    }
    box(`${id}-lintel`, doorX, 2.15, cz, T, H - 2.15, 1.4, opts.wall);
    for (const s of [-1, 1])
      box(`${id}-door-post-${s}`, doorX, 0, cz + s * 0.72, T + 0.1, 2.15, 0.12, M.wood);
    // 移门面板（滑开贴在内墙边）+ 门垫
    box(`${id}-door-panel`, cx + doorSide * (W / 2 - T - 0.07), 0.07, cz + 1.22,
      0.06, 2.05, 1.12, M.wood);
    block(cx + doorSide * (W / 2 - T - 0.07), cz + 1.22, 0.14, 1.12);
    sphere(`${id}-door-handle`, cx + doorSide * (W / 2 - T - 0.16), 1.05, cz + 0.78, 0.11, M.accent);
    box(`${id}-doormat`, cx + doorSide * (W / 2 - 0.6), 0.075, cz, 0.95, 0.02, 1.3, M.accent);
    // 半开放屋顶：边梁 + 横梁 + 两侧屋檐板（中央敞开）
    for (const s of [-1, 1]) {
      box(`${id}-beam-${s < 0 ? "s" : "n"}`, cx, H, cz + s * (D / 2 - T / 2), W + 0.16, 0.16, T + 0.14, M.wood);
      box(`${id}-eave-${s < 0 ? "s" : "n"}`, cx, H + 0.16, cz + s * (D / 2 - 0.45), W, 0.06, 0.9, M.roof);
    }
    for (const s of [-1, 1])
      box(`${id}-beam-side-${s}`, cx + s * (W / 2 - T / 2), H, cz, T + 0.14, 0.16, D, M.wood);
    for (const dx of [-1.8, 0, 1.8])
      box(`${id}-beam-cross-${dx}`, cx + dx, H + 0.02, cz, 0.14, 0.14, D, M.wood);
    // 吊灯 ×2 + 室内点光源
    for (const dx of [-1.5, 1.5]) {
      cyl(`${id}-lamp-cord-${dx}`, cx + dx, H - 0.48, cz, 0.03, 0.5, M.iron);
      cyl(`${id}-lamp-shade-${dx}`, cx + dx, H - 0.72, cz, 0.44, 0.24, M.iron, { top: 0.14 });
      sphere(`${id}-lamp-bulb-${dx}`, cx + dx, H - 0.78, cz, 0.2, M.accent);
    }
    pointLamp(`${id}-light`, cx, 2.3, cz, 7.5, 0.55);
    signText(`${id}-sign`, opts.sign, cx + doorSide * (W / 2 + 0.09), 2.43, cz,
      2.3, 0.5, doorSide > 0 ? Math.PI / 2 : -Math.PI / 2, opts.signBg);
  };

  const landmarks: string[] = [];
  const interiorDoors: { id: string; x: number; z: number }[] = [];

  switch (leadId) {
    case "davis": {
      landmarks.push("empire-state-tower", "statue-of-liberty", "brooklyn-bridge",
        "day2-documentary-studio", "day3-screening-room");
      backdropTower("backdrop-w", -16.9, -4.5, 3.4, 15);
      backdropTower("backdrop-e", 16.9, 2.5, 3.2, 12.5);
      backdropTower("backdrop-nw", -16.9, 5.5, 3.0, 11);
      // 帝国大厦式阶梯塔楼（西北背景）
      const empire = mat("empire-stone", "#8A7A68");
      box("empire-base", -19, 0, 8.5, 5.5, 6, 5.5, empire);
      box("empire-mid", -19, 6, 8.5, 4.2, 6, 4.2, empire);
      box("empire-top", -19, 12, 8.5, 2.8, 5, 2.8, empire);
      box("empire-crown", -19, 17, 8.5, 1.6, 2.2, 1.6, empire);
      cyl("empire-spire", -19, 19.2, 8.5, 0.18, 3.4, M.tin, { top: 0.04 });
      sphere("empire-beacon", -19, 22.75, 8.5, 0.36, M.accent);
      [[5.0, 2.2], [3.8, 8.4], [2.5, 13.6], [1.4, 17.7]].forEach(([w, y], i) =>
        box(`empire-windows-${i}`, -19, y, 8.5 - [2.78, 2.13, 1.43, 0.83][i], w, 0.55, 0.06, M.window));
      // 自由女神像（东北背景，基座+长袍+火炬）
      const patina = mat("liberty-patina", "#4E9A8A");
      cyl("liberty-island", 18.5, -0.15, 10.5, 5.2, 0.55, mat("liberty-stone", "#7E7A72"), { tess: 10 });
      box("liberty-pedestal", 18.5, 0.4, 10.5, 2.2, 4.0, 2.2, mat("liberty-pedestal", "#9A8F7C"));
      box("liberty-pedestal-top", 18.5, 4.4, 10.5, 2.7, 0.5, 2.7, mat("liberty-pedestal-2", "#8A7F6C"));
      cyl("liberty-robe", 18.5, 4.9, 10.5, 2.0, 3.6, patina, { top: 1.1, tess: 10 });
      cyl("liberty-torso", 18.5, 8.5, 10.5, 1.05, 1.6, patina, { top: 0.9 });
      sphere("liberty-head", 18.5, 10.35, 10.5, 0.72, patina);
      cyl("liberty-crown", 18.5, 10.55, 10.5, 0.8, 0.22, patina);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        cyl(`liberty-spike-${i}`, 18.5 + Math.cos(a) * 0.34, 10.72, 10.5 + Math.sin(a) * 0.34,
          0.09, 0.55, patina, { top: 0.02 });
      }
      beamBetween("liberty-arm", [19.0, 9.6, 10.5], [19.75, 11.15, 10.5], 0.34, patina);
      cyl("liberty-torch", 19.75, 11.1, 10.5, 0.17, 0.5, M.wood);
      sphere("liberty-flame", 19.75, 11.85, 10.5, 0.52, M.accent, [0.8, 1.3, 0.8]);
      box("liberty-tablet", 17.72, 8.6, 10.5, 0.18, 0.95, 0.75, mat("liberty-tablet", "#3E7A6C"));
      // 布鲁克林桥（东侧背景：双石塔+桥面+悬索）
      const bridgeStone = mat("brooklyn-stone", "#9A8A76");
      for (const tz of [-5.5, 3.5]) {
        for (const tx of [19.85, 21.15]) box(`brooklyn-leg-${tz}-${tx}`, tx, 0, tz, 0.95, 11, 1.05, bridgeStone);
        box(`brooklyn-arch-low-${tz}`, 20.5, 6.4, tz, 2.3, 1.0, 1.05, bridgeStone);
        box(`brooklyn-arch-top-${tz}`, 20.5, 10.1, tz, 2.3, 0.9, 1.05, bridgeStone);
      }
      box("brooklyn-deck", 20.5, 4.6, -1, 2.4, 0.35, 17, M.wood);
      box("brooklyn-road", 20.5, 4.96, -1, 1.6, 0.05, 17, M.asphalt);
      const cableY = (z: number) => { // 主跨抛物线近似：塔顶 11.2 → 跨中 6.4
        const t = (z + 5.5) / 9;
        return 11.2 - 4.8 * 4 * t * (1 - t);
      };
      for (const cx of [19.7, 21.3]) {
        let prev: [number, number, number] = [cx, 5.0, -10.5];
        for (const z of [-8, -5.5]) {
          const next: [number, number, number] = [cx, z === -5.5 ? 11.2 : 8.6, z];
          beamBetween(`brooklyn-cable-s-${cx}-${z}`, prev, next, 0.07, M.iron);
          prev = next;
        }
        for (let i = 1; i <= 5; i++) {
          const z = -5.5 + i * 1.8;
          const next: [number, number, number] = [cx, cableY(z), z];
          beamBetween(`brooklyn-cable-m-${cx}-${i}`, prev, next, 0.07, M.iron);
          prev = next;
        }
        for (const z of [6, 8.5]) {
          const next: [number, number, number] = [cx, z === 8.5 ? 5.0 : 8.6, z];
          beamBetween(`brooklyn-cable-n-${cx}-${z}`, prev, next, 0.07, M.iron);
          prev = next;
        }
      }
      for (let i = 0; i < 6; i++) {
        const z = -4.4 + i * 1.55;
        for (const cx of [19.7, 21.3])
          box(`brooklyn-suspender-${i}-${cx}`, cx, 4.95, z, 0.045, cableY(z) - 4.95, 0.045, M.iron);
      }
      // High Line 铁轨小景
      for (const dx of [-0.42, 0.42]) box(`highline-rail-${dx}`, A.x + dx, 0.06, A.z, 0.07, 0.09, 3.6, M.iron);
      for (let i = 0; i < 7; i++) box(`highline-sleeper-${i}`, A.x, 0.03, A.z - 1.6 + i * 0.53, 1.2, 0.06, 0.16, M.wood);
      tree("highline-tree", A.x - 1.5, A.z + 1.2, 0.9);
      // 书店外摆书桌（南移至东南草坪，避让试映室）
      table("bookstore-table", 4.4, -2.2, 2.4, 1.0);
      for (let i = 0; i < 7; i++)
        box(`book-${i}`, 3.5 + i * 0.3, 0.94, -2.2, 0.17, 0.2 + (i % 3) * 0.07, 0.44, i % 2 ? M.paper : M.paint);
      board("bookstore-board", 3.05, -3.0);
      // 餐车
      box("foodcart-body", C.x, 0.25, C.z, 1.5, 1.5, 2.6, M.tin);
      box("foodcart-window", C.x - 0.78, 1.15, C.z, 0.06, 0.75, 1.9, M.window);
      box("foodcart-awning", C.x - 0.55, 2.0, C.z, 1.7, 0.1, 2.8, signMats[0]);
      for (const dz of [-0.9, 0.9]) cyl(`foodcart-wheel-${dz}`, C.x - 0.6, 0, C.z + dz, 0.5, 0.14, M.iron, { rot: [0, 0, Math.PI / 2] });
      block(C.x, C.z, 1.6, 2.7);
      // ---- Day2 纪录片工作室（西草坪，门朝东对大道；程序化室内，非 GLB）----
      interiorRoom("studio", -6.3, 1.4, 1, {
        wall: mat("studio-brick", "#7A5548"), lining: mat("studio-lining", "#E4D8C2"),
        floor: mat("studio-floor", "#9A7A58"), sign: "纪录片工作室 · DAY 2", signBg: "#3E4A5C",
      });
      interiorDoors.push({ id: "day2-documentary-studio", x: -3.3, z: 1.4 });
      box("studio-rug", -6.1, 0.075, 1.4, 2.8, 0.02, 1.9, mat("studio-rug", "#3E6E72"));
      // 屏幕墙（西墙）
      box("studio-screen-frame", -9.06, 0.95, 1.4, 0.1, 1.6, 2.7, M.iron);
      box("studio-screen", -8.99, 1.05, 1.4, 0.06, 1.4, 2.5, mat("studio-screen", "#BFE3F2", 0.7));
      box("studio-screen-img-a", -8.95, 1.38, 0.85, 0.03, 0.68, 0.9, signMats[0]);
      box("studio-screen-img-b", -8.95, 1.55, 1.98, 0.03, 0.45, 0.72, signMats[2]);
      for (let i = 0; i < 3; i++)
        box(`studio-timeline-${i}`, -8.95, 1.12 + i * 0.09, 1.4, 0.03, 0.05, 2.2 - i * 0.5,
          i % 2 ? M.white : M.accent);
      // 剪辑台 + 三联屏 + 椅子
      box("studio-desk-top", -7.7, 0.78, 1.4, 1.0, 0.08, 2.4, M.wood);
      for (const dz of [0.35, 2.45]) box(`studio-desk-leg-${dz}`, -7.7, 0.07, dz, 0.9, 0.71, 0.08, M.iron);
      block(-7.7, 1.4, 1.05, 2.45);
      [0.75, 1.4, 2.05].forEach((z, i) => {
        box(`studio-monitor-${i}`, -8.02, 0.92, z, 0.07, 0.52, 0.58, M.iron);
        box(`studio-monitor-screen-${i}`, -7.97, 0.97, z, 0.03, 0.42, 0.5,
          mat("studio-monitor-glow", "#9FD8E8", 0.65));
        box(`studio-monitor-stand-${i}`, -8.02, 0.86, z, 0.16, 0.06, 0.2, M.iron);
      });
      box("studio-keyboard", -7.45, 0.87, 1.4, 0.32, 0.03, 0.9, M.iron);
      cyl("studio-mug", -7.5, 0.86, 0.55, 0.1, 0.12, signMats[0]);
      box("studio-scripts", -7.5, 0.865, 2.28, 0.3, 0.02, 0.42, M.paper);
      const chairMat = mat("studio-chair", "#37414F");
      box("studio-chair-seat", -6.8, 0.5, 1.4, 0.55, 0.09, 0.55, chairMat);
      box("studio-chair-back", -6.52, 0.62, 1.4, 0.08, 0.62, 0.52, chairMat);
      cyl("studio-chair-post", -6.8, 0.12, 1.4, 0.07, 0.4, M.iron);
      cyl("studio-chair-base", -6.8, 0.07, 1.4, 0.5, 0.05, M.iron);
      block(-6.8, 1.4, 0.6, 0.6);
      // 沙发（北墙）+ 海报（南墙）+ 书架 + 绿植 + 落地灯 + 挂钟
      const sofaMat = mat("studio-sofa", "#8A5A6B");
      box("studio-sofa-base", -5.9, 0.18, 2.56, 2.2, 0.42, 0.82, sofaMat);
      box("studio-sofa-back", -5.9, 0.55, 2.88, 2.2, 0.55, 0.18, sofaMat);
      for (const dx of [-1.0, 1.0]) box(`studio-sofa-arm-${dx}`, -5.9 + dx, 0.45, 2.56, 0.2, 0.35, 0.82, sofaMat);
      for (const dx of [-0.52, 0.52])
        box(`studio-sofa-cushion-${dx}`, -5.9 + dx, 0.6, 2.5, 0.95, 0.12, 0.68, mat("studio-cushion", "#A8768A"));
      block(-5.9, 2.56, 2.25, 0.9);
      [-6.9, -5.9, -4.9].forEach((x, i) => {
        box(`studio-poster-frame-${i}`, x, 1.28, -0.15, 0.74, 0.99, 0.04, M.iron);
        box(`studio-poster-${i}`, x, 1.34, -0.13, 0.62, 0.87, 0.04, signMats[i % signMats.length]);
      });
      box("studio-shelf", -8.3, 0.07, 0.0, 1.3, 1.5, 0.34, M.wood);
      for (let r = 0; r < 2; r++) {
        box(`studio-shelf-board-${r}`, -8.3, 0.55 + r * 0.5, 0.19, 1.16, 0.05, 0.05, M.iron);
        for (let i = 0; i < 4; i++)
          box(`studio-shelf-book-${r}-${i}`, -8.72 + i * 0.28, 0.6 + r * 0.5, 0.17,
            0.16, 0.34 + (i % 2) * 0.08, 0.06, (i + r) % 2 ? M.paper : M.paint);
      }
      block(-8.3, 0.0, 1.35, 0.42);
      cyl("studio-plant-pot", -3.85, 0.07, 2.72, 0.42, 0.4, mat("studio-pot", "#B86A4E"));
      sphere("studio-plant-a", -3.85, 0.95, 2.72, 0.78, M.leaf, [1, 1.15, 1]);
      sphere("studio-plant-b", -3.7, 1.35, 2.62, 0.52, M.leaf);
      block(-3.85, 2.72, 0.48, 0.48);
      cyl("studio-floorlamp-pole", -3.85, 0.07, 0.08, 0.06, 1.5, M.iron);
      cyl("studio-floorlamp-shade", -3.85, 1.5, 0.08, 0.44, 0.36, M.accent, { top: 0.3 });
      block(-3.85, 0.08, 0.34, 0.34);
      cyl("studio-clock", -4.55, 1.95, 2.95, 0.46, 0.05, M.white, { rot: [Math.PI / 2, 0, 0] });
      box("studio-clock-hand", -4.55, 2.18, 2.91, 0.04, 0.18, 0.03, M.iron);
      // ---- Day3 试映室（东草坪，门朝西对大道；程序化室内，非 GLB）----
      interiorRoom("screening", 6.3, 1.4, -1, {
        wall: mat("screening-wall", "#4A3E4E"), lining: mat("screening-lining", "#5C4A5E"),
        floor: mat("screening-floor", "#33303A"), sign: "试映室 · DAY 3", signBg: "#6E2434",
      });
      interiorDoors.push({ id: "day3-screening-room", x: 3.3, z: 1.4 });
      const carpet = mat("screening-carpet", "#9E2B35");
      box("screening-carpet-main", 4.55, 0.075, 1.4, 2.3, 0.02, 0.95, carpet);
      box("screening-carpet-aisle", 7.05, 0.075, 0.3, 3.3, 0.02, 0.82, carpet);
      box("screening-carpet-trim", 4.55, 0.09, 0.9, 2.3, 0.012, 0.07, M.accent);
      box("screening-carpet-trim-2", 4.55, 0.09, 1.9, 2.3, 0.012, 0.07, M.accent);
      // 银幕（东墙）
      box("screening-screen-frame", 9.06, 0.8, 1.4, 0.1, 1.78, 2.98, M.iron);
      box("screening-screen", 8.99, 0.92, 1.4, 0.06, 1.54, 2.78, mat("screening-screen", "#F4F7FA", 0.55));
      box("screening-screen-img-a", 8.95, 1.12, 0.82, 0.03, 0.66, 1.0, signMats[2]);
      box("screening-screen-img-b", 8.95, 1.48, 1.98, 0.03, 0.5, 0.85, signMats[0]);
      cyl("screening-screen-sun", 8.94, 1.98, 2.18, 0.34, 0.04, M.accent, { rot: [0, 0, Math.PI / 2] });
      // 座椅两排（南侧留走道可走到银幕前）
      const seatMat = mat("screening-seat", "#7A2E3E");
      for (const rx of [6.5, 7.7]) {
        for (const z of [1.28, 2.0, 2.72]) {
          box(`screening-seat-base-${rx}-${z}`, rx, 0.07, z, 0.5, 0.35, 0.52, M.iron);
          box(`screening-seat-cushion-${rx}-${z}`, rx, 0.42, z, 0.52, 0.14, 0.56, seatMat);
          box(`screening-seat-back-${rx}-${z}`, rx - 0.3, 0.5, z, 0.14, 0.74, 0.56, seatMat);
        }
        block(rx, 2.0, 0.88, 1.98);
      }
      // 放映机（西北角）+ 光束锥
      box("screening-projector-stand", 3.85, 0.07, 2.62, 0.5, 1.25, 0.5, M.iron);
      box("screening-projector", 3.85, 1.32, 2.62, 0.55, 0.22, 0.42, mat("screening-projector", "#2E3138"));
      sphere("screening-projector-lens", 4.14, 1.45, 2.56, 0.15, M.accent);
      block(3.85, 2.62, 0.56, 0.56);
      {
        const from = new Vector3(4.16, 1.45, 2.55), to = new Vector3(8.95, 1.68, 1.4);
        const beam = MeshBuilder.CreateCylinder(`${key}/screening-beam`,
          { diameterTop: 0.18, diameterBottom: 2.3, height: Vector3.Distance(from, to), tessellation: 16 }, scene);
        beam.position.copyFrom(from.add(to).scale(0.5));
        beam.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
          new Vector3(0, 1, 0), from.subtract(to).normalize(), new Quaternion());
        beam.material = beamMat; beam.parent = root; beam.isPickable = false;
      }
      // 音箱 + 海报 + 出口牌 + 爆米花小桌
      for (const z of [0.02, 2.78]) {
        box(`screening-speaker-${z}`, 8.82, 0.07, z, 0.34, 1.05, 0.34, M.iron);
        cyl(`screening-speaker-cone-${z}`, 8.62, 0.68, z, 0.24, 0.06, M.tin, { rot: [0, 0, Math.PI / 2] });
        block(8.82, z, 0.42, 0.42);
      }
      [5.2, 6.3, 7.4].forEach((x, i) => {
        box(`screening-poster-frame-${i}`, x, 1.32, 2.95, 0.74, 0.99, 0.04, M.iron);
        box(`screening-poster-${i}`, x, 1.38, 2.93, 0.62, 0.87, 0.04, signMats[(i + 1) % signMats.length]);
      });
      box("screening-exit", 3.44, 2.26, 1.4, 0.06, 0.24, 0.72, mat("screening-exit", "#3ECF6E", 0.8));
      box("screening-snack-table", 3.9, 0.07, 0.08, 0.62, 0.78, 0.5, M.wood);
      for (let i = 0; i < 3; i++) {
        cyl(`screening-popcorn-${i}`, 3.72 + i * 0.18, 0.85, 0.08, 0.13, 0.16, i % 2 ? M.white : carpet);
        sphere(`screening-popcorn-top-${i}`, 3.72 + i * 0.18, 1.05, 0.08, 0.15, M.paper);
      }
      block(3.9, 0.08, 0.68, 0.56);
      break;
    }
    case "noah": {
      landmarks.push("totem-pole", "canada-place-sails", "snow-mountains");
      // 图腾柱（西侧人行道，翼沿 z 展开不碰建筑立面）
      box("totem-base", -11.7, 0, 4.3, 1.0, 0.5, 1.0, M.tin);
      cyl("totem-pole", -11.7, 0.4, 4.3, 0.42, 4.4, mat("totem-wood", "#5E4632"));
      box("totem-head-top", -11.7, 3.85, 4.3, 0.85, 0.72, 0.52, mat("totem-red", "#B84A3E"));
      box("totem-beak", -11.12, 3.98, 4.3, 0.62, 0.24, 0.3, M.accent);
      for (const s of [-1, 1])
        box(`totem-wing-${s}`, -11.7, 4.32, 4.3 + s * 0.72, 0.5, 0.16, 1.1,
          mat("totem-red-2", "#A83E34"), [-s * 0.35, 0, 0]);
      box("totem-head-mid", -11.7, 3.08, 4.3, 0.8, 0.66, 0.5, mat("totem-teal", "#2E7D74"));
      for (const s of [-1, 1]) sphere(`totem-eye-${s}`, -11.28, 3.48, 4.3 + s * 0.16, 0.15, M.white);
      box("totem-head-low", -11.7, 2.32, 4.3, 0.85, 0.68, 0.52, mat("totem-dark", "#3A2E28"));
      box("totem-teeth", -11.26, 2.5, 4.3, 0.05, 0.18, 0.5, M.white);
      block(-11.7, 4.3, 0.95, 0.95);
      // 加拿大广场白帆（东北水面背景）
      box("sails-base", 10.5, -0.05, 12.7, 6.2, 0.8, 2.4, mat("sails-base", "#C9CFD4"));
      for (let i = 0; i < 5; i++)
        box(`sail-${i}`, 8.3 + i * 1.12, 0.75, 12.7, 0.95, 2.7 - Math.abs(i - 2) * 0.35, 0.1,
          M.white, [0.48, 0, 0]);
      cyl("sails-mast", 10.5, 0.75, 13.3, 0.09, 3.4, M.tin);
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
      landmarks.push("christ-the-redeemer", "sugarloaf-cable-car", "copacabana-wave");
      // 基督像（西北山顶，张开双臂朝向城市）
      cyl("christ-hill", -18, 0, 13, 13, 7, mat("christ-hill", "#446E4C"), { top: 1.6, tess: 8 });
      box("christ-pedestal", -18, 6.9, 13, 1.7, 1.7, 1.7, mat("christ-stone", "#B8B2A4"));
      cyl("christ-robe", -18, 8.6, 13, 1.5, 3.6, mat("christ-white", "#EDEAE2"), { top: 0.85, tess: 10 });
      box("christ-chest", -18, 12.05, 13, 0.95, 1.15, 0.62, mat("christ-white-2", "#E4E0D4"));
      box("christ-arms", -18, 12.62, 13, 4.7, 0.42, 0.42, mat("christ-white-3", "#EDEAE2"));
      sphere("christ-head", -18, 13.5, 13, 0.62, mat("christ-head", "#E4E0D4"));
      // 糖面包山锥峰 + 缆车
      box("sand", 0, 0.01, 8.12, 26.4, 0.05, 0.85, mat("sand", "#EAD9AE"));
      cyl("hill", 14.5, 0, 15, 12, 6, mat("hill-green", "#4E7A52"), { top: 1.2, tess: 8 });
      cyl("sugarloaf-peak", 14.5, 4.8, 15, 7, 4.4, mat("sugarloaf", "#527E56"), { top: 0.5, tess: 8 });
      cyl("cable-pylon", 10.5, 0, 11.5, 0.3, 5.2, M.iron);
      box("cable-pylon-arm", 10.5, 5.05, 11.5, 1.1, 0.14, 0.14, M.iron);
      for (const dx of [-0.28, 0.28])
        beamBetween(`cable-line-${dx}`, [10.5 + dx, 5.2, 11.5], [14.2 + dx, 8.7, 14.6], 0.045, M.iron);
      box("cable-car", 11.95, 5.85, 12.95, 0.95, 0.88, 0.95, signMats[0]);
      box("cable-car-roof", 11.95, 6.73, 12.95, 1.05, 0.1, 1.05, M.iron);
      cyl("cable-car-hanger", 11.95, 6.8, 12.95, 0.06, 0.55, M.iron);
      // 科帕卡巴纳波浪铺装（广场南缘黑白波纹，平贴）
      for (let i = 0; i < 25; i++)
        box(`copacabana-wave-${i}`, -12 + i, 0.035, 7.32 + Math.sin(i * 0.9) * 0.16,
          0.92, 0.015, 0.34, i % 2 ? M.iron : M.white);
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
      landmarks.push("tokyo-tower", "torii-gate", "sakura-trees");
      // 东京塔（东北背景：四脚桁架+双展望台+天线）
      const towerRed = mat("tokyo-tower-red", "#C84A3E");
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        beamBetween(`tokyo-leg-${sx}-${sz}`, [18 + sx * 2.3, 0, 11 + sz * 2.3],
          [18 + sx * 0.72, 9, 11 + sz * 0.72], 0.42, towerRed);
        beamBetween(`tokyo-upper-${sx}-${sz}`, [18 + sx * 0.72, 9.8, 11 + sz * 0.72],
          [18 + sx * 0.34, 15, 11 + sz * 0.34], 0.3, towerRed);
      }
      for (const y of [3, 6]) {
        const r = 2.3 - (y / 9) * 1.58;
        beamBetween(`tokyo-brace-f-${y}`, [18 - r, y, 11 - r], [18 + r, y + 1.4, 11 - r], 0.16, M.white);
        beamBetween(`tokyo-brace-b-${y}`, [18 + r, y, 11 + r], [18 - r, y + 1.4, 11 + r], 0.16, M.white);
      }
      box("tokyo-deck-low", 18, 9, 11, 3.2, 1.1, 3.2, towerRed);
      box("tokyo-deck-low-windows", 18, 9.32, 11, 3.3, 0.5, 3.3, M.window);
      box("tokyo-deck-high", 18, 15, 11, 1.9, 0.95, 1.9, towerRed);
      box("tokyo-deck-high-windows", 18, 15.28, 11, 2.0, 0.42, 2.0, M.window);
      cyl("tokyo-antenna", 18, 15.95, 11, 0.2, 4.6, towerRed, { top: 0.04 });
      sphere("tokyo-beacon", 18, 20.75, 11, 0.34, M.accent);
      // 鸟居（大道北口，柱登记 obstacle、中央可通行，镜头在笠木上方）
      const vermilion = mat("torii-vermilion", "#C84A2E");
      for (const sx of [-1, 1]) {
        cyl(`torii-pillar-${sx}`, sx * 1.55, 0, 3.55, 0.34, 3.3, vermilion);
        block(sx * 1.55, 3.55, 0.42, 0.42);
      }
      box("torii-kasagi", 0, 3.3, 3.55, 4.35, 0.34, 0.44, vermilion);
      box("torii-shimaki", 0, 2.98, 3.55, 3.9, 0.2, 0.36, vermilion);
      box("torii-nuki", 0, 2.58, 3.55, 3.5, 0.24, 0.3, vermilion);
      box("torii-gakuzuka", 0, 2.82, 3.55, 0.26, 0.42, 0.3, vermilion);
      // 樱花树（广场两角）
      for (const sx of [-1, 1]) {
        cyl(`sakura-trunk-${sx}`, sx * 10.7, 0, 5.1, 0.26, 1.9, M.trunk, { top: 0.17 });
        sphere(`sakura-crown-a-${sx}`, sx * 10.7, 2.55, 5.1, 1.9, mat("sakura", "#F2B8C6"), [1.15, 0.78, 1.05]);
        sphere(`sakura-crown-b-${sx}`, sx * 10.35, 3.05, 5.35, 1.25, mat("sakura-2", "#F6CBD6"));
        sphere(`sakura-crown-c-${sx}`, sx * 11.05, 2.95, 4.85, 1.1, mat("sakura-3", "#EFA8BC"));
        block(sx * 10.7, 5.1, 0.42, 0.42);
      }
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
      landmarks.push("n-seoul-tower", "hanok-roofs");
      // N 首尔塔（北侧山丘背景，夜色光环）
      cyl("namsan-hill", -6, 0, 16.5, 12, 5.5, mat("namsan", "#2E4438"), { top: 2.2, tess: 8 });
      box("ntower-base", -6, 5.4, 16.5, 2.4, 1.2, 2.4, mat("ntower-base", "#4A5064"));
      cyl("ntower-shaft", -6, 6.6, 16.5, 1.1, 7, mat("ntower-shaft", "#C9CFD8"), { top: 0.7 });
      cyl("ntower-pod", -6, 13.6, 16.5, 2.6, 1.3, mat("ntower-pod", "#8A94A8"));
      cyl("ntower-pod-windows", -6, 13.95, 16.5, 2.66, 0.55, M.window);
      cyl("ntower-spire", -6, 14.9, 16.5, 0.16, 3.8, M.tin, { top: 0.04 });
      sphere("ntower-beacon", -6, 18.95, 16.5, 0.34, signMats[0]);
      const ntowerRing = MeshBuilder.CreateTorus(`${key}/ntower-ring`,
        { diameter: 3.5, thickness: 0.07, tessellation: 28 }, scene);
      ntowerRing.position.set(-6, 13.5, 16.5);
      ntowerRing.material = M.accent; ntowerRing.parent = root; ntowerRing.isPickable = false;
      // 韩屋屋顶（北沿街楼四栋：弯曲屋面+上翘檐角，中央大屏楼不加）
      const hanokTile = mat("hanok-tile", "#3A3F4A");
      ([[-9.8, 5.2, 0], [-4.6, 4.4, 1], [4.6, 4.4, 3], [9.8, 5.2, 4]] as [number, number, number][])
        .forEach(([x, w, i]) => {
          const h = rowHeights[i] * hs;
          box(`hanok-ridge-${i}`, x, h + 1.02, 9.15, w * 0.68, 0.22, 0.32, hanokTile);
          box(`hanok-slope-s-${i}`, x, h + 0.52, 8.43, w + 0.75, 0.14, 1.75, hanokTile, [-0.52, 0, 0]);
          box(`hanok-slope-n-${i}`, x, h + 0.52, 9.87, w + 0.75, 0.14, 1.75, hanokTile, [0.52, 0, 0]);
          for (const sx of [-1, 1])
            box(`hanok-eave-${i}-${sx}`, x + sx * (w / 2 + 0.32), h + 0.3, 7.82,
              0.6, 0.1, 0.42, hanokTile, [0.3, 0, sx * 0.55]);
        });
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
      landmarks.push("jet-deau", "st-pierre-cathedral", "lake-swans");
      // 大喷泉 Jet d'Eau：双段水柱+水雾+彩虹弧+栈桥
      const spray = mat("fountain-spray", "#EAF4F8", 0.35);
      box("fountain-pier", 0, -0.02, 9.7, 1.1, 0.18, 2.8, M.tin);
      cyl("fountain-base", 0, -0.05, 11.0, 2.2, 0.35, M.tin);
      cyl("fountain-jet", 0, 0.25, 11.0, 0.85, 5.2, spray, { top: 0.3, tess: 8 });
      cyl("fountain-jet-top", 0, 5.0, 11.0, 0.5, 3.4, spray, { top: 0.08, tess: 8 });
      sphere("fountain-mist", 0, 8.55, 11.0, 1.6, mat("fountain-mist", "#FFFFFF", 0.3), [1, 0.55, 1]);
      sphere("fountain-mist-l", -0.85, 7.7, 11.0, 1.0, spray, [1, 0.6, 1]);
      sphere("fountain-mist-r", 0.85, 7.7, 11.0, 1.0, spray, [1, 0.6, 1]);
      for (let i = 0; i < 7; i++) {
        const a = (15 + i * 25) * Math.PI / 180;
        sphere(`fountain-rainbow-${i}`, Math.cos(a) * 3.4, 0.6 + Math.sin(a) * 3.4, 12.9,
          0.34, [signMats[0], M.accent, signMats[1], M.leaf, signMats[2], M.paint, signMats[0]][i]);
      }
      // 圣皮埃尔大教堂双塔（西北湖岸背景）
      box("cathedral-nave", -14.5, 0, 13.5, 4.5, 5, 3, buildingMats[0]);
      for (const tx of [-16.2, -12.8]) {
        box(`cathedral-tower-${tx}`, tx, 0, 13.5, 1.5, 9.5, 1.5, buildingMats[1]);
        cyl(`cathedral-roof-${tx}`, tx, 9.5, 13.5, 2.0, 2.2, mat("cathedral-roof", "#3E6E7A"),
          { top: 0.08, tess: 4 });
        box(`cathedral-window-${tx}`, tx, 6.8, 12.72, 0.5, 1.4, 0.06, M.window);
      }
      cyl("cathedral-rose", -14.5, 3.4, 11.95, 1.15, 0.1, signMats[0], { rot: [Math.PI / 2, 0, 0] });
      cyl("cathedral-spire", -14.5, 5, 13.5, 0.55, 3, mat("cathedral-spire", "#3E6E7A"), { top: 0.06, tess: 6 });
      // 湖面天鹅
      for (const [sx, sz] of [[-6, 10.6], [7.5, 11.3]] as const) {
        sphere(`swan-body-${sx}`, sx, 0.14, sz, 0.85, M.white, [1.3, 0.62, 0.82]);
        cyl(`swan-neck-${sx}`, sx + 0.48, 0.3, sz, 0.16, 0.66, M.white, { rot: [0, 0, -0.35] });
        sphere(`swan-head-${sx}`, sx + 0.72, 0.82, sz, 0.3, M.white);
        cyl(`swan-beak-${sx}`, sx + 0.92, 0.67, sz, 0.13, 0.3, M.accent, { top: 0.03, rot: [0, 0, -Math.PI / 2] });
      }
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
      landmarks.push("harp-bridge", "spire-of-dublin", "georgian-color-doors");
      // 竖琴桥（东侧水面：斜塔+扇形索+桥面）
      box("harp-deck", 11.8, 0.55, 10.9, 6.4, 0.3, 1.7, M.white);
      box("harp-rail", 11.8, 1.18, 10.12, 6.4, 0.07, 0.07, M.tin);
      beamBetween("harp-pylon", [14.7, 0.3, 10.9], [13.3, 7.8, 10.9], 0.44, M.white);
      for (let i = 0; i < 6; i++) {
        const t = 0.32 + i * 0.135;
        beamBetween(`harp-cable-${i}`,
          [14.7 + (13.3 - 14.7) * t, 0.3 + 7.5 * t, 10.9], [8.9 + i * 0.82, 0.88, 10.9], 0.05, M.tin);
      }
      // 都柏林尖塔（北侧背景针塔）
      cyl("spire-base", 5, 0, 15.5, 1.7, 0.8, M.tin, { tess: 10 });
      cyl("spire-needle", 5, 0.8, 15.5, 0.85, 19, mat("spire-steel", "#B8C2C8", 0.12), { top: 0.05, tess: 10 });
      sphere("spire-beacon", 5, 20.05, 15.5, 0.3, M.accent);
      bridge("canal-bridge", M.iron, false);
      // 砖房彩门 + 白门框/扇形窗/石阶
      const doorColors = ["#B84A3E", "#2E7D74", "#E8B84B", "#3E5A9E", "#7A4E8A", "#3E7C59"];
      [-7.3, -3.6, 0.4].forEach((z, i) => {
        box(`color-door-w-${i}`, -12.0, 0, z + 0.8, 0.08, 2.05, 0.85, mat(`door-${i}`, doorColors[i]));
        box(`color-door-e-${i}`, 12.0, 0, z - 0.8, 0.08, 2.05, 0.85, mat(`door-e-${i}`, doorColors[i + 3]));
        box(`door-frame-w-${i}`, -12.0, 2.05, z + 0.8, 0.1, 0.24, 1.08, M.white);
        box(`door-frame-e-${i}`, 12.0, 2.05, z - 0.8, 0.1, 0.24, 1.08, M.white);
        box(`door-fanlight-w-${i}`, -12.0, 2.32, z + 0.8, 0.08, 0.32, 0.72, M.window);
        box(`door-fanlight-e-${i}`, 12.0, 2.32, z - 0.8, 0.08, 0.32, 0.72, M.window);
        box(`door-step-w-${i}`, -11.8, 0, z + 0.8, 0.44, 0.14, 1.05, M.curb);
        box(`door-step-e-${i}`, 11.8, 0, z - 0.8, 0.44, 0.14, 1.05, M.curb);
        sphere(`door-knob-w-${i}`, -11.94, 1.05, z + 0.8, 0.09, M.accent);
        sphere(`door-knob-e-${i}`, 11.94, 1.05, z - 0.8, 0.09, M.accent);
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
      landmarks.push("nyhavn-houses", "little-mermaid", "marble-church-dome");
      // 新港彩色港屋排（北岸水对面，山墙朝港）
      [-10.5, -7.8, -5.1, -2.4, 0.3].forEach((x, i) => {
        const h = [5.5, 6.5, 5, 7, 6][i];
        box(`nyhavn-house-${i}`, x, 0, 14.8, 2.5, h, 2.4, buildingMats[i % buildingMats.length]);
        box(`nyhavn-roof-w-${i}`, x - 0.62, h + 0.5, 14.8, 1.7, 0.12, 2.65, M.roof, [0, 0, 0.62]);
        box(`nyhavn-roof-e-${i}`, x + 0.62, h + 0.5, 14.8, 1.7, 0.12, 2.65, M.roof, [0, 0, -0.62]);
        box(`nyhavn-windows-${i}`, x, h * 0.42, 13.56, 1.7, 0.5, 0.06, M.window);
        box(`nyhavn-windows-top-${i}`, x, h * 0.72, 13.56, 1.7, 0.5, 0.06, M.window);
        box(`nyhavn-door-${i}`, x, 0, 13.56, 0.62, 1.45, 0.06, M.iron);
      });
      // 小美人鱼（东北礁石，铜绿像）
      const mermaid = mat("mermaid-bronze", "#4E8A7A");
      sphere("mermaid-rock-a", 11.6, 0.02, 10.9, 1.7, mat("mermaid-rock", "#7A7E82"), [1.2, 0.5, 1]);
      sphere("mermaid-rock-b", 10.9, -0.05, 11.4, 1.1, mat("mermaid-rock-2", "#6E7276"), [1.1, 0.45, 1]);
      sphere("mermaid-rock-c", 12.35, -0.08, 10.45, 0.95, mat("mermaid-rock-3", "#84888C"), [1, 0.42, 1]);
      box("mermaid-tail", 11.32, 0.55, 10.9, 0.98, 0.32, 0.44, mermaid, [0, 0, 0.32]);
      box("mermaid-fin", 10.82, 0.38, 10.9, 0.52, 0.08, 0.58, mermaid, [0, 0, -0.45]);
      cyl("mermaid-torso", 11.68, 0.82, 10.9, 0.52, 0.88, mermaid, { top: 0.42 });
      sphere("mermaid-head", 11.68, 1.98, 10.9, 0.46, mermaid);
      sphere("mermaid-hair", 11.72, 2.02, 11.02, 0.52, mat("mermaid-hair", "#3E7264"), [1, 1.18, 1]);
      beamBetween("mermaid-arm", [11.55, 1.5, 10.9], [11.12, 0.95, 10.78], 0.16, mermaid);
      // 大理石教堂圆顶（西北背景）
      cyl("marble-drum", -13.5, 0, 14, 4.6, 3.2, buildingMats[4], { tess: 12 });
      sphere("marble-dome", -13.5, 3.15, 14, 4.8, mat("marble-dome", "#4E8A7A"), [1, 0.72, 1]);
      cyl("marble-lantern", -13.5, 5.15, 14, 0.9, 1.1, buildingMats[4], { tess: 8 });
      cyl("marble-spire", -13.5, 6.25, 14, 0.14, 1.5, M.tin, { top: 0.04 });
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
      landmarks.push("sagrada-familia", "mosaic-tile-wall", "palm-trees");
      // 圣家堂四尖塔（北侧背景，剧场楼后）+ 施工吊车
      const sandstone = mat("sagrada-stone", "#C8A87E");
      box("sagrada-facade", 0, 0, 16, 9.2, 7, 2.5, sandstone);
      cyl("sagrada-rose", 0, 4.1, 14.7, 2.2, 0.12, signMats[1], { rot: [Math.PI / 2, 0, 0] });
      [-3.6, -1.2, 1.2, 3.6].forEach((x, i) => {
        const h = [15, 17.5, 17.5, 15][i];
        cyl(`sagrada-tower-${i}`, x, 0, 16, 1.7, h, sandstone, { top: 1.05, tess: 10 });
        cyl(`sagrada-pinnacle-${i}`, x, h, 16, 0.85, 2.2, sandstone, { top: 0.18, tess: 8 });
        sphere(`sagrada-finial-${i}`, x, h + 2.42, 16, 0.44, signMats[i % signMats.length]);
        box(`sagrada-slit-${i}`, x, h * 0.32, 14.62, 0.34, h * 0.5, 0.08, darkGlass);
      });
      cyl("sagrada-crane-mast", 6.5, 0, 16, 0.22, 13, M.iron);
      beamBetween("sagrada-crane-jib", [6.5, 12.8, 16], [2.4, 13.6, 16], 0.16, M.iron);
      beamBetween("sagrada-crane-cable", [3.2, 13.45, 16], [3.2, 10.6, 16], 0.04, M.iron);
      box("sagrada-crane-load", 3.2, 9.95, 16, 0.8, 0.62, 0.8, M.tin);
      // 马赛克瓷砖墙（西侧人行道，trencadís 碎瓷感）
      box("mosaic-wall", -12.32, 0, 5.6, 0.35, 1.05, 3.4, mat("mosaic-wall", "#E8DCC4"));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
        box(`mosaic-tile-${r}-${c}`, -12.12, 0.14 + r * 0.3, 4.32 + c * 0.85,
          0.05, 0.24, 0.68, signMats[(r + c) % signMats.length]);
      for (let i = 0; i < 4; i++)
        sphere(`mosaic-wave-${i}`, -12.32, 1.12, 4.35 + i * 0.85, 0.55, signMats[i % signMats.length],
          [0.55, 0.5, 1.15]);
      block(-12.32, 5.6, 0.48, 3.45);
      // 棕榈树（广场两角，地中海气质）
      tree("palm-w", -10.7, 5.1, 1.05, "palm");
      tree("palm-e", 10.7, 5.1, 1.05, "palm");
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
      landmarks.push("marina-bay-sands", "merlion");
      // 滨海湾金沙：三塔 + 船型顶（西北水面背景）
      const mbsGlass = mat("mbs-glass", "#46687E", 0.15);
      [-16.1, -13.5, -10.9].forEach((x, i) => {
        box(`mbs-tower-${i}`, x, 0, 16.5, 1.9, 12.5, 2.6, mbsGlass, [0, 0, (i - 1) * 0.035]);
        box(`mbs-windows-${i}`, x, 1, 15.16, 1.35, 10.5, 0.07, M.window);
      });
      box("mbs-boat", -13.5, 12.5, 16.5, 8.6, 0.7, 3.0, mat("mbs-boat", "#D8DEE2"));
      box("mbs-bow", -8.9, 12.55, 16.5, 1.9, 0.6, 2.1, mat("mbs-boat-2", "#C9D2D8"), [0, 0.5, 0]);
      box("mbs-stern", -18.1, 12.55, 16.5, 1.9, 0.6, 2.1, mat("mbs-boat-3", "#C9D2D8"), [0, -0.5, 0]);
      box("mbs-garden", -13.5, 13.2, 16.5, 7.6, 0.35, 2.4, M.leaf);
      box("mbs-pool", -13.5, 13.56, 15.9, 6.8, 0.12, 0.9, M.water);
      // 鱼尾狮（东侧水面，朝西向城市喷水）
      cyl("merlion-pedestal", 12.4, -0.1, 11.2, 2.2, 1.0, mat("merlion-stone", "#9AA0A6"), { tess: 10 });
      cyl("merlion-body", 12.4, 0.9, 11.2, 1.15, 1.9, M.white, { top: 0.8, tess: 10 });
      box("merlion-tail", 13.08, 1.0, 11.2, 0.72, 0.95, 0.16, M.white, [0, 0, -0.5]);
      sphere("merlion-chest", 12.4, 2.8, 11.2, 1.05, M.white);
      cyl("merlion-mane", 12.4, 2.85, 11.2, 1.38, 1.05, mat("merlion-mane", "#C9CFD4"), { top: 0.95, tess: 9 });
      sphere("merlion-head", 12.32, 3.72, 11.2, 0.78, M.white);
      box("merlion-snout", 11.92, 3.42, 11.2, 0.55, 0.42, 0.5, M.white);
      for (const s of [-1, 1])
        cyl(`merlion-ear-${s}`, 12.42, 4.02, 11.2 + s * 0.27, 0.2, 0.34, M.white, { top: 0.05 });
      const spout = mat("merlion-spout", "#DFF2FA", 0.4);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        sphere(`merlion-spout-${i}`, 11.62 - 2.35 * t, 3.5 - 3.35 * t * t, 11.2,
          0.2 + t * 0.14, spout);
      }
      cyl("merlion-splash", 9.27, 0.0, 11.2, 1.35, 0.09, spout);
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

  // ---- 性能合并：静态几何按材质 MergeMeshes（手机 draw call 从数百降到数十）----
  // 天空穹顶/日月/招牌字面等独有材质单 mesh 不合并；透明云/光晕各自合并为一。
  const byMaterial = new Map<StandardMaterial, Mesh[]>();
  for (const m of root.getChildMeshes()) {
    const material = m.material as StandardMaterial | null;
    if (!material) continue;
    const group = byMaterial.get(material);
    if (group) group.push(m as Mesh); else byMaterial.set(material, [m as Mesh]);
  }
  let authoredMeshes = 0;
  byMaterial.forEach((group, material) => {
    authoredMeshes += group.length;
    if (group.length < 2) return;
    const merged = Mesh.MergeMeshes(group, true, true);
    if (merged) {
      merged.name = `${key}/merged-${material.name.split("/").slice(1).join("-") || "mat"}`;
      merged.parent = root;
      merged.isPickable = false;
    }
  });
  root.metadata.landmarks = landmarks;
  root.metadata.interiorDoors = interiorDoors;
  root.metadata.proceduralInterior = interiorDoors.map((d) => d.id);
  root.metadata.authoredMeshes = authoredMeshes;
  root.metadata.runtimeMeshes = root.getChildMeshes().length;

  let disposed = false;
  return {
    ...definition, root, obstacles,
    dispose() {
      if (disposed) return;
      disposed = true;
      lights.forEach((l) => l.dispose());
      root.dispose();
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
      scene.clearColor = prevSky;
      scene.fogMode = prevFog.mode;
      scene.fogColor = prevFog.color;
      scene.fogDensity = prevFog.density;
    },
  };
}
