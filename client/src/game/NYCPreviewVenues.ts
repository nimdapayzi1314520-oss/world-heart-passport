import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { NYC_PREVIEW_POINTS } from "./NYCPreviewProgress";
export type NYCPreviewDay = 2 | 3;
export type NYCPreviewPosition = Readonly<{ x: number; z: number }>;
export type NYCPreviewBounds = Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
export type NYCPreviewPoint = NYCPreviewPosition & Readonly<{ id: string; title: string; detail: string }>;
export type NYCPreviewVenue = Readonly<{
  root: TransformNode;
  spawn: NYCPreviewPosition;
  bounds: NYCPreviewBounds;
  title: string;
  subtitle: string;
  points: readonly NYCPreviewPoint[];
  obstacles: readonly NYCPreviewBounds[];
  dispose: () => void;
}>;

const sharedBounds: NYCPreviewBounds = { minX: -5.7, maxX: 5.7, minZ: -4.7, maxZ: 4.7 };
const anchorData: Record<NYCPreviewDay, readonly NYCPreviewPoint[]> = {
  2: [
    { id: NYC_PREVIEW_POINTS[2][0], x: -2.7, z: 1.9, title: "剪辑工作台", detail: "左屏停在一张静帧，右屏把同一段素材切成三份。有人用胶带在旋钮旁写下「先听声音，再看画面」。" },
    { id: NYC_PREVIEW_POINTS[2][1], x: 1.7, z: 3.6, title: "排期白板", detail: "「初剪」「补访」「看片」挤在同一列。会面后面留着一行空白，下一场却已经被安排好了。" },
    { id: NYC_PREVIEW_POINTS[2][2], x: 3.35, z: -0.5, title: "授权工作夹", detail: "夹子里有分开的栏目：「可观看」和「可公开」。允许团队观看的那一栏已经打勾，公开范围还没填。" },
  ],
  3: [
    { id: NYC_PREVIEW_POINTS[3][0], x: 0, z: 3.35, title: "放映幕前", detail: "片段还没有加上片名。放映记录提示：今天只播放内部粗剪，不能把预览当公开授权。" },
    { id: NYC_PREVIEW_POINTS[3][1], x: 0, z: 0.15, title: "试映座位与记录", detail: "座位旁的速记停在同一个时间码：画面没有说谎，却没有回答被拍摄的人是否同意它被公开。" },
    { id: NYC_PREVIEW_POINTS[3][2], x: 3.95, z: -2.2, title: "受访者授权文件", detail: "案卷里的授权表区分了录制、内部试映和公开发行。可以带着这条信息进入大纲里的授权冲突选择。" },
  ],
};

const inside = (pos: NYCPreviewPosition, box: NYCPreviewBounds) =>
  pos.x > box.minX && pos.x < box.maxX && pos.z > box.minZ && pos.z < box.maxZ;

export function createNYCPreviewVenue(scene: Scene, day: NYCPreviewDay): NYCPreviewVenue {
  const studio = day === 2;
  const key = `nyc-preview-day${day}`;
  const root = new TransformNode(key, scene);
  root.metadata = { artStatus: "GREYBOX_PREVIEW", day };
  const materials: StandardMaterial[] = [];
  const obstacles: NYCPreviewBounds[] = [];
  const lights: (HemisphericLight | PointLight)[] = [];

  const mat = (id: string, hex: string, glow = 0) => {
    const m = new StandardMaterial(`${key}/${id}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.075, 0.075, 0.075);
    if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
    materials.push(m);
    return m;
  };
  const box = (id: string, x: number, floorY: number, z: number, width: number, height: number, depth: number, material: StandardMaterial) => {
    const mesh = MeshBuilder.CreateBox(`${key}/${id}`, { width, height, depth }, scene);
    mesh.position.set(x, floorY + height / 2, z);
    mesh.material = material;
    mesh.parent = root;
    mesh.isPickable = false;
    return mesh;
  };
  // Footprints cover the entire furnishing rather than individual legs.
  const blocking = (x: number, z: number, width: number, depth: number) => {
    obstacles.push({minX:x - width/2, maxX:x + width/2, minZ:z - depth/2, maxZ:z + depth/2});
  };
  const light = (id: string, x: number, y: number, z: number, hex: string, strength: number, range: number) => {
    const p = new PointLight(`${key}/${id}`, new Vector3(x, y, z), scene);
    p.parent = root;
    p.diffuse = Color3.FromHexString(hex);
    p.specular = Color3.Black();
    p.intensity = strength;
    p.range = range;
    lights.push(p);
  };

  const floor = mat("floor", studio ? "#45434b" : "#302b43");
  const walls = mat("walls", studio ? "#474a51" : "#252235");
  const trim = mat("trim", studio ? "#7b6d5e" : "#423247");
  const dark = mat("dark-metal", "#181b24");
  const desk = mat("surface", studio ? "#9b7154" : "#684456");
  const accent = mat("accent", studio ? "#5dd5c9" : "#e8b57c", 0.45);
  const paper = mat("paper", studio ? "#d8ceb4" : "#d2b69a");
  const carpet = mat("carpet", studio ? "#334f52" : "#512c49");
  const panelGlow = mat("backlit-panel", studio ? "#487483" : "#6a749e", 0.23);
  const pin = mat("investigation-marker", studio ? "#88f1db" : "#ffcf8f", 0.68);

  box("floor", 0, -0.17, 0, 12, 0.17, 10, floor);
  box("rear-wall", 0, 0, 4.93, 12, 3.5, 0.14, walls);
  // Cutaway room: short return walls keep the following camera outside the ceiling.
  for (const x of [-5.93, 5.93]) {
    box(`side-wall-${x}`, x, 0, 2.15, 0.14, 2.8, 5.55, walls);
    box(`side-sill-${x}`, x, 0, -2.7, 0.14, 0.24, 4.2, trim);
  }
  box("rear-baseboard", 0, 0, 4.82, 11.8, 0.15, 0.07, trim);
  box("entry-threshold", 0, 0, -4.86, 5.2, 0.032, 0.14, accent);

  const fill = new HemisphericLight(`${key}/ambient-fill`, new Vector3(0, 1, -0.25), scene);
  fill.parent = root;
  fill.diffuse = Color3.FromHexString(studio ? "#c1d4d4" : "#adb8da");
  fill.groundColor = Color3.FromHexString(studio ? "#73665d" : "#59455c");
  fill.specular = Color3.Black();
  fill.intensity = studio ? 0.62 : 0.43;
  lights.push(fill);
  if (studio) {
    light("workbench-warm", -2.7, 2.5, 3.3, "#ffd9ac", 0.66, 7);
    light("window-cool", -4.75, 2.15, -0.05, "#91cced", 0.44, 7);
    box("edit-work-surface", -2.7, .84, 3.2, 3.65, 0.12, 1.25, desk);
    for (const x of [-4.16, -1.24]) for (const z of [2.76, 3.63]) box(`edit-leg-${x}-${z}`, x, 0, z, 0.1, 0.84, 0.1, dark);
    for (const x of [-3.35, -2.05]) {
      box(`edit-monitor-foot-${x}`, x, .96, 3.65, 0.45, 0.055, 0.37, dark);
      box(`edit-monitor-bezel-${x}`, x, 1.17, 3.67, 1.05, 0.67, 0.13, dark);
      box(`edit-monitor-display-${x}`, x, 1.23, 3.598, .89, .55, .014, panelGlow);
      for (let i=0;i<3;i++) box(`edit-timeline-${x}-${i}`, x + i*.12-.12, 1.30+i*.1, 3.585, .52-i*.1, .026, .013, accent);
    }
    box("control-surface", -2.7, .96, 2.84, 1.22, .07, .38, dark);
    for (let i=0;i<7;i++) box(`fader-${i}`, -3.15 + i*.15, 1.03, 2.84, .053, .018, .22, trim);
    blocking(-2.7, 3.2, 3.65, 1.25);
    box("edit-floor-mat", -2.9, 0, 1.4, 3.8, .02, 1.35, carpet);

    box("schedule-frame", 1.7, 1.18, 4.75, 2.85, 1.78, .1, trim);
    box("schedule-writing-area", 1.7, 1.24, 4.685, 2.7, 1.65, .025, paper);
    for (let col=0;col<4;col++) for (let row=0;row<3;row++) {
      if ((col === 3 && row === 2) || (col === 0 && row === 1)) continue;
      box(`schedule-card-${col}-${row}`, 0.74 + col*.63, 1.53 + row*.41, 4.66, .48, .28, .022, row === 1 ? panelGlow : trim);
    }
    box("schedule-led", 1.7, 3.05, 4.62, 2.38, .06, .045, accent);

    box("release-cabinet", 4.68, 0, -0.5, 1.35, 1.0, 1.34, desk);
    for (let i=0;i<3;i++) {
      box(`release-drawer-line-${i}`, 3.997, 0.22+i*.24, -0.5, .022, .026, 1.19, dark);
      box(`release-folder-${i}`, 4.49+i*.09, 1.005+i*.035, -0.5-i*.15, .58, .035, .78, i === 2 ? accent : paper);
    }
    blocking(4.68, -0.5, 1.35, 1.34);
    box("loft-window", -5.828, 0.88, 1.0, .12, 1.7, 2.45, panelGlow);
    for (const z of [-.16,.62,1.38,2.16]) box(`loft-window-frame-${z}`, -5.752, .83, z, .11, 1.8, .06, dark);
    box("loft-window-crossbar", -5.75, 1.68, 1.0, .13, .055, 2.48, dark);
  } else {
    light("screen-wash", 0, 2.65, 3.45, "#bacaff", .92, 8);
    light("house-amber", 4.65, 1.7, -1.1, "#f4ad70", .58, 5.5);
    light("back-row-light", -4.75, 1.5, -1.3, "#9a81c5", .44, 5.5);
    box("projection-stage", 0, 0, 4.38, 8.7, 0.15, .91, carpet);
    blocking(0, 4.38, 8.7, .91);
    box("screen-frame", 0, 0.86, 4.75, 7.2, 2.62, .19, dark);
    box("projection-surface", 0, 1.02, 4.64, 6.8, 2.26, .04, panelGlow);
    // Stacked scenic silhouettes only; not a fake cinematic or licensed footage.
    for (let i=0;i<14;i++) {
      const x = -2.95 + i*.45;
      const h = .28+((i*7)%13)*.063;
      box(`cutout-buildings-${i}`, x, 1.16, 4.607, .31, h, .022, i%3 === 0 ? trim : walls);
    }
    box("projection-letterbox-low", 0, 1.02, 4.604, 6.80, .12, .025, dark);
    box("projection-letterbox-high", 0, 3.16, 4.604, 6.80, .12, .025, dark);

    box("central-aisle-carpet", 0, 0, -.6, 2.05, .021, 7.0, carpet);
    for (let i=0;i<15;i++) for (const x of [-.93,.93]) box(`aisle-amber-${i}-${x}`, x, .021, -3.72+i*.48, .041, .014, .135, accent);
    for (const side of [-1,1]) for (let row=0;row<3;row++) {
      const z = -2.0+row*1.43;
      blocking(side*2.48, z, 2.47, .83);
      for (let col=0;col<3;col++) {
        const x=side*(1.7+col*.78);
        box(`seat-plinth-${x}-${row}`, x, 0, z, .53, .31, .6, dark);
        box(`seat-base-${x}-${row}`, x, .31, z, .62, .13, .62, carpet);
        box(`seat-back-${x}-${row}`, x, .40, z-.28, .62, .59, .17, carpet);
        box(`seat-arm-${x}-${row}`, x+.32, .51, z, .07, .09, .52, trim);
      }
    }
    box("notes-clipboard", -1.7, .46, .86, .37, .025, .42, paper);
    for (let i=0;i<3;i++) box(`notes-ink-${i}`, -1.7, .486, .77+i*.08, .23-i*.045, .009, .016, dark);
    box("permissions-table", 5.08, .68, -2.2, 1.21, .11, 1.2, desk);
    box("permissions-table-base", 5.08, 0, -2.2, .54, .68, .75, dark);
    box("permissions-folder", 5.05, .79, -2.25, .66, .025, .81, paper);
    box("permissions-tab", 5.32, .81, -2.57, .19, .025, .20, accent);
    blocking(5.08, -2.2, 1.21, 1.2);
    for (let i=0;i<5;i++) for (const x of [-5.8,5.8]) {
      box(`wall-acoustic-${x}-${i}`, x, .6, -.2+i*.9, .1, 1.85, .49, i%2 ? trim : carpet);
    }
  }

  const points = anchorData[day];
  for (const point of points) {
    const ring = MeshBuilder.CreateTorus(`${key}/${point.id}/ground-ring`, { diameter: 0.53, thickness: 0.055, tessellation: 24 }, scene);
    ring.position.set(point.x, .045, point.z);
    ring.parent = root;
    ring.material = pin;
    ring.isPickable = false;
    const center = MeshBuilder.CreateCylinder(`${key}/${point.id}/ground-dot`, { diameter: .10, height: .026, tessellation: 12 }, scene);
    center.position.set(point.x, .027, point.z);
    center.parent = root;
    center.material = pin;
    center.isPickable = false;
  }

  // Restrict local lighting to this greybox if the calling scene also holds other sets.
  const meshes = root.getChildMeshes();
  for (const l of lights) l.includedOnlyMeshes = meshes;
  const spawn = { x: 0, z: -4.1 };
  if ([spawn, ...points].some(p => !inside(p, sharedBounds) || obstacles.some(b => inside(p, b)))) {
    throw new Error(`Blocked or invalid spawn/anchor in ${key}`);
  }
  let disposed = false;
  return {
    root, spawn, bounds: sharedBounds, obstacles, points,
    title: studio ? "布鲁克林 · 独立纪录片工作室" : "曼哈顿 · 独立影院试映室",
    subtitle: studio ? "开发灰盒 · 误认与工作节奏" : "开发灰盒 · 真相不是免责条款",
    dispose: () => {
      if (disposed) return;
      disposed = true;
      lights.forEach(l => l.dispose());
      root.dispose();
      materials.forEach(m => m.dispose());
    },
  };
}
