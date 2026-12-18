import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type { SceneBuildContext } from "./SceneManifest";

type P = [number, number, number];
type Colours = [number, number, number, number];
const channels = (rgb: number): P => [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
export const mix = (a: number, b: number, t: number) => {
  const [r, g, blue] = channels(a), [u, v, w] = channels(b);
  const weight = Math.max(0, Math.min(t, 1));
  return (Math.round(r + (u - r) * weight) << 16) | (Math.round(g + (v - g) * weight) << 8) | Math.round(blue + (w - blue) * weight);
};

/**
 * Fine architectural trim in the local walkthrough. Keep the manifest's structural
 * walls and furniture as camera occluders. Fine detail is one unlit, depth-tested
 * colour batch, so a row of window lights costs no additional lights or materials.
 */
export class PreviewArchitecture {
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  quad(a: P, b: P, c: P, d: P, color: number | Colours): void {
    const i = this.points.length / 3;
    this.points.push(...a, ...b, ...c, ...d);
    const tones = typeof color === "number" ? [color, color, color, color] : color;
    for (const tone of tones) {
      const [r, g, blue] = channels(tone);
      this.colors.push(r / 255, g / 255, blue / 255, 1);
    }
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  // Dimensions are in metres. Wall panels are centred, y is their lower edge.
  panel(x: number, y: number, z: number, width: number, height: number, bottom: number, top = bottom): void {
    const l = x - width / 2, r = x + width / 2;
    this.quad([l, y, z], [r, y, z], [r, y + height, z], [l, y + height, z], [bottom, bottom, top, top]);
  }

  side(x: number, y: number, z: number, depth: number, height: number, bottom: number, top = bottom): void {
    const l = z - depth / 2, r = z + depth / 2;
    this.quad([x, y, l], [x, y, r], [x, y + height, r], [x, y + height, l], [bottom, bottom, top, top]);
  }

  flat(x: number, y: number, z: number, width: number, depth: number, back: number, front = back): void {
    const l = x - width / 2, r = x + width / 2, n = z - depth / 2, f = z + depth / 2;
    this.quad([l, y, n], [r, y, n], [r, y, f], [l, y, f], [back, back, front, front]);
  }

  block(x: number, y: number, z: number, width: number, height: number, depth: number, color: number, top = color): void {
    const side = mix(color, 0x170f1b, .32), base = mix(color, 0x140e1e, .24);
    this.panel(x, y, z + depth / 2, width, height, base, color);
    this.panel(x, y, z - depth / 2, width, height, base, color);
    this.side(x - width / 2, y, z, depth, height, side, color);
    this.side(x + width / 2, y, z, depth, height, side, color);
    this.flat(x, y + height, z, width, depth, top);
    this.flat(x, y, z, width, depth, side);
  }

  // Revolve a small radius profile around Y, including tapered shades and metal rims.
  turned(x: number, z: number, profile: [number, number, number][], segments = 20, sheen = .38): void {
    for (let i = 0; i < segments; i++) {
      const a = i * Math.PI * 2 / segments, b = (i + 1) * Math.PI * 2 / segments;
      const point = (r: number, y: number, t: number): P => [x + r * Math.cos(t), y, z + r * Math.sin(t)];
      const shade = (color: number, t: number) => mix(color, 0x241224, sheen * (.5 + .5 * Math.cos(t * 3 + .35)));
      for (let j = 1; j < profile.length; j++) {
        const [y, r, from] = profile[j - 1], [h, s, to] = profile[j];
        this.quad(point(r, y, a), point(r, y, b), point(s, h, b), point(s, h, a),
          [shade(from, a), shade(from, b), shade(to, b), shade(to, a)]);
      }
    }
  }

  // Concentric pointed flutes over a recessed fan, seen in lobby, lift and bedroom.
  fan(x: number, y: number, z: number, size: number, count = 13): void {
    const point = (i: number, r: number, forward = 0): P => {
      const a = (i / count - .5) * 2.68;
      return [x + Math.sin(a) * size * r, y + Math.cos(a) * size * r, z + forward];
    };
    for (let i = 0; i < count; i++) {
      const h = 1 - .055 * Math.abs(i - (count - 1) / 2);
      const a = point(i + .04, h), b = point(i + .96, h);
      const c = point(i + .5, h + .045, size * .035), d = point(i + .5, .05, size * .02);
      this.quad(point(i + .04, .05), a, c, d, [0x71432d, 0xc78746, 0xffdd95, 0xc18645]);
      this.quad(d, c, b, point(i + .96, .05), [0xb06d36, 0xf0ba70, 0x865130, 0x593325]);
      this.quad(point(i, 1.11), point(i, 1.125), point(i + 1, 1.125), point(i + 1, 1.11), 0xf4c88c);
    }
  }

  finish(ctx: SceneBuildContext, name: string): Mesh {
    if (!this.points.length || this.points.length / 3 >= 65536) throw new Error("Invalid preview geometry budget: " + name);
    const root = ctx.node(name + "_root", [0, 0, 0]);
    const mesh = new Mesh(name, root.getScene());
    mesh.parent = root;
    mesh.isPickable = false;
    const mat = ctx.material(name + "_palette", "#FFFFFF", "#FFFFFF");
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mesh.material = mat;
    const data = new VertexData();
    data.positions = this.points;
    data.colors = this.colors;
    data.indices = this.indices;
    data.applyToMesh(mesh);
    return mesh;
  }
}

// A small sign, never a wall image. Its texture is owned by the level material.
export function previewSign(ctx: SceneBuildContext, name: string, text: string, centre: P, width: number, height: number, angle = Math.PI): void {
  if (typeof document === "undefined") return;
  const mat = ctx.material(name + "_ink", "#FFFFFF", "#FFFFFF");
  const canvas = new DynamicTexture(name + "_type", { width: 512, height: 64 }, mat.getScene(), true);
  const ink = canvas.getContext();
  ink.fillStyle = "#231b24";
  ink.fillRect(0, 0, 512, 64);
  ink.fillStyle = "#fbd59c";
  ink.font = "bold 38px Georgia";
  ink.fillText(text, (512 - Math.min(494, ink.measureText(text).width)) / 2, 46, 494);
  canvas.update();
  mat.disableLighting = true;
  mat.diffuseTexture = canvas;
  const mesh = ctx.plane(name, centre, width, height, mat, [0, angle, 0]);
  mesh.isPickable = false;
}
