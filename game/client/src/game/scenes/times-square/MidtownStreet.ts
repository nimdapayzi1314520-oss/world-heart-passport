import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type { SceneBuildContext } from "../SceneManifest";

// Local gameplay study. One vertex-colour batch for architecture, one shared atlas for signs.
// Keep every draw under the existing disposable preview root.
export function buildMidtownStreet(ctx: SceneBuildContext): void {
  const root = ctx.node("midtown_preview_streets", [0, 0, 0]);
  const scene = root.getScene();
  const vertices: number[] = [], indices: number[] = [], colors: number[] = [];
  const quad = (x: number, y: number, z: number, dx: number, dz: number, height: number, top: number, bottom = top) => {
    const n = vertices.length / 3;
    vertices.push(x, y, z, x + dx, y, z + dz, x + dx, y + height, z + dz, x, y + height, z);
    for (const c of [bottom, bottom, top, top]) colors.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const paving = (x: number, z: number, w: number, d: number, y: number, color: number, far = color) => {
    const n = vertices.length / 3;
    vertices.push(x, y, z, x + w, y, z, x + w, y, z + d, x, y, z + d);
    for (const c of [color, color, far, far]) colors.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const glow = [0xffc580, 0xde558b, 0x81bcea, 0xe28a68];
  const towers = [0x1a2440, 0x24273c, 0x17253d, 0x332b42];
  const signs: { x: number; y: number; z: number; angle: number; w: number; index: number }[] = [];
  const block = (x: number, z: number, angle: number, width: number, h: number, style: number, hotel = false) => {
    const nx = Math.sin(angle), nz = Math.cos(angle);
    const front = (u: number, y: number, w: number, height: number, depth: number, top: number, bottom = top) =>
      quad(x + nz * u - nx * depth, y, z - nx * u - nz * depth, nz * w, -nx * w, height, top, bottom);
    const half = width / 2;
    const tint = glow[style];
    front(-half, 0, width, h, 0, towers[style], 0x131724);
    for (const side of [-half, half]) {
      quad(x + nz * side, 0, z - nx * side, nx * 7, nz * 7, h, 0x13192b, 0x111420);
      front(side - .09, .1, .18, h - .1, .1, 0x505269, 0x85604c);
    }
    for (let floor = 0; floor * 2.45 + 6 < h; floor++) {
      const y = 4.25 + floor * 2.45;
      front(-half, y - .22, width, .11, .04, 0x46485b);
      for (let col = 0; col < Math.floor(width / 1.4); col++) {
        const u = -half + .34 + col * 1.4;
        const k = (floor * 17 + col * 11 + style * 7 + col * floor) % 13;
        front(u, y, 1.02, 1.6, .06, 0x100f20);
        front(u + .04, y + .07, .94, 1.46, .07, k < 3 ? 0xffcf92 : k < 5 ? 0x8aafd0 : 0x374462, k < 3 ? 0x93574b : 0x151a30);
        front(u + .48, y, .045, 1.6, .08, 0x222237);
      }
    }
    // Recessed glass, stone piers, canopy and a lit band at pedestrian eye level.
    front(-half, .12, width, 2.76, .05, 0x755457, 0x27253b);
    const bays = Math.round(width / 1.5);
    for (let i = 0; i < bays; i++) {
      const u = -half + i * width / bays;
      front(u, .06, .14, 2.92, .17, 0xb59471, 0x57423e);
      front(u + .14, .25, width / bays - .16, 2.26, .12, hotel ? 0xffd593 : tint, 0x342c44);
      front(u + .14, 2.05, width / bays - .16, .07, .15, 0x3d2830);
      front(u + .14, .68, width / bays - .16, .68, .16, 0x252234, 0x453039);
    }
    front(-half, 2.82, width, .86, .2, 0x141c29, 0x292333);
    front(-half, 3.68, width, .08, .24, tint);
    front(-half, 2.76, width, .06, .24, 0xffdfac);
    if (hotel) {
      front(-1.55, 0, 3.1, 2.8, .22, 0x382633);
      for (const u of [-1.38, .04]) {
        front(u, .06, 1.34, 2.58, .25, 0x885946, 0x15192a);
        front(u + .62, .92, .065, .72, .27, 0xffdb98);
      }
      for (const u of [-2.4, 2.4]) {
        front(u - .23, 0, .46, 2.8, .28, 0x81523a, 0x322333);
        front(u - .065, 1.1, .13, 1.1, .29, 0xffe6ad);
      }
      ctx.box("heartline_marquee", [x - 1.15, 2.93, z], [2.3, .34, 6.3], ctx.material("marquee_bronze", "#452B2A"));
      ctx.box("heartline_marquee_trim", [x - 2.31, 2.88, z], [.04, .08, 6.32], ctx.material("marquee_light", "#80502E", "#F4B967"));
      paving(x - 3.9, z - 1.1, 3.9, 2.2, .026, 0x73334a);
      for (const edge of [-1.03, 1.03]) paving(x - 3.9, z + edge, 3.9, .028, .03, 0xe3b177);
    }
    const signDepth = hotel ? 2.34 : .31;
    signs.push({ x: x - nx * signDepth, y: hotel ? 3.2 : 3.24, z: z - nz * signDepth, angle, w: Math.min(width * .8, 5.1), index: hotel ? 0 : style + 1 });
  };

  // Keep the rear and side streets beyond playable bounds. Setbacks leave genuine sightlines.
  for (const side of [-1, 1]) {
    block(side * 17.25, .2, side * Math.PI / 2, 7.4, 19, side > 0 ? 1 : 2);
    block(side * 17.25, 7.2, side * Math.PI / 2, 6.6, 14, 0, side > 0);
    block(side * 17.25, 12, side * Math.PI / 2, 3, 22, 1);
    block(side * 23, 19.5, side * Math.PI / 2, 12, 22, 3);
    block(side * 22.5, -11, side * Math.PI / 2, 15, 18, 2);
    block(side * 14, -16.5, Math.PI, 12, 26, side > 0 ? 2 : 1);
    block(side * 7, -22, Math.PI, 3, 17, 3);
  }
  for (let i = 0; i < 6; i++) block(-25 + 10 * i, 26 + (i % 3) * 1.25, 0, 10, [29, 15, 23, 17, 32, 20][i], i % 4);
  for (let i = -12; i < 12; i++) {
    paving(i * 1.8, -15, .019, 40, .008, 0x191f31);
    paving(-22, i * 1.8, 44, .022, .009, 0x191f31);
  }
  for (const z of [-1.75, 5.3]) paving(-17, z, 34, .085, .041, 0xd1ae7e);
  for (let i = -16; i < 16; i += 3.2) paving(i, 1.8, 1.6, .095, .043, 0xe6c984);
  for (const x of [-13, -9, 9, 13]) {
    for (let z = -9; z <= 15; z += 4) {
      paving(x, z, .075, 2.4, .04, 0x57423d, 0xd79c66);
    }
  }
  const mesh = new Mesh("midtown_architecture", scene);
  mesh.parent = root;
  const mat = ctx.material("midtown_evening", "#FFFFFF", "#FFFFFF");
  mat.disableLighting = true;
  mat.backFaceCulling = false;
  mesh.material = mat;
  const data = new VertexData();
  data.positions = vertices;
  data.indices = indices;
  data.colors = colors;
  data.applyToMesh(mesh);

  if (typeof document === "undefined") return;
  const atlas = new DynamicTexture("midtown_lettering", { width: 512, height: 320 }, scene, true);
  const ink = atlas.getContext();
  const labels = ["H E A R T L I N E   H O T E L", "B R O A D W A Y", "M I D T O W N", "S T U D I O    4 2", "N E W   Y O R K    •    C A F É"];
  ink.fillStyle = "#141623";
  ink.fillRect(0, 0, 512, 320);
  labels.forEach((label, i) => {
    ink.fillStyle = ["#ffe2a1", "#ffcf98", "#ff91ac", "#a1e5fc", "#f6c8ad"][i];
    ink.font = "bold 30px Georgia";
    ink.fillText(label, (512 - Math.min(490, ink.measureText(label).width)) / 2, i * 64 + 43, 490);
  });
  atlas.update();
  const lettering = ctx.material("midtown_names", "#FFFFFF", "#FFFFFF");
  lettering.disableLighting = true;
  lettering.diffuseTexture = atlas;
  const planes = signs.map((sign, i) => {
    const plane = ctx.plane("street_sign_" + i, [sign.x, sign.y, sign.z], sign.w, sign.index ? .64 : .48, lettering, [0, sign.angle, 0], root);
    plane.isPickable = false;
    const uv = plane.getVerticesData("uv")!;
    for (let j = 1; j < uv.length; j += 2) uv[j] = (4 - sign.index + uv[j]) / 5;
    plane.setVerticesData("uv", uv);
    return plane;
  });
  const merged = Mesh.MergeMeshes(planes, true);
  if (merged) {
    merged.parent = root;
    merged.isPickable = false;
  }
}
