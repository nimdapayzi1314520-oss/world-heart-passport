import type { SceneBuildContext } from "../SceneManifest";
import { PreviewArchitecture, mix } from "../PreviewArchitecture";
import { curtain, lamp, nightView, rug, wallLamp } from "../HeartlineDetails";

type Point = [number, number, number];
const dark = 0x211a21, walnut = 0x58301e, brass = 0xad7544, gold = 0xf0c78b;
const linen = 0xf6e7cb, indigo = 0x253345, claret = 0x83233b;

// Sewn edges, a soft crown and a small seam around the silhouette of each cushion.
function cushion(a: PreviewArchitecture, x: number, y: number, z: number,
  w: number, h: number, d: number, tone: number, tilt = 0): void {
  const corners = 24;
  const ring = (t: number, r: number, v: number): Point => {
    const angle = t * Math.PI * 2 / corners;
    const rounded = (n: number) => Math.sign(n) * Math.sqrt(Math.abs(n));
    const u = rounded(Math.cos(angle)) * w * r / 2;
    const depth = rounded(Math.sin(angle)) * d * r / 2;
    return [x + u, y + v * h / 2 - depth * tilt, z + depth];
  };
  const profile = [[0, -1, .53], [.84, -.84, .48], [1, -.09, .28], [1.025, 0, .09],
    [.994, .08, .25], [.89, .75, .11], [.58, .96, .025], [0, 1, .02]];
  for (let row = 1; row < profile.length; row++) {
    const [r, v, base] = profile[row - 1], [s, u, top] = profile[row];
    const low = mix(tone, dark, base), high = mix(tone, dark, top);
    for (let i = 0; i < corners; i++) {
      a.quad(ring(i, r, v), ring(i + 1, r, v), ring(i + 1, s, u), ring(i, s, u), [low, low, high, high]);
    }
  }
}

export function buildHeartlineBedroom(ctx: SceneBuildContext): void {
  const a = new PreviewArchitecture();
  // Walnut boards cut at staggered lengths, inlaid rug and a coved ceiling.
  for (let j = 0; j < 28; j++) {
    const depth = 10 / 28, z = -5 + (j + .5) * depth;
    for (let k = 0; k < 7; k++) {
      const l = -8.5 + k * 2.52 - (j % 3) * .68;
      const shade = .52 + .14 * Math.sin(j * 32 + k * 27) + .27 * Math.cos(z * 1.1);
      a.flat(l + 1.26, .003, z, 2.51, depth - .009, mix(0x472c29, 0xac6943, shade), mix(0x351f22, 0xc38859, shade));
    }
  }
  rug(a, .6, 2.35, 6, 2.85);
  rug(a, 2.35, -1.39, 6.13, 4.26);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -4.13 + 1.65 * i;
      a.side(7.39 * s, .07, z, 1.64, 3.57, 0x62412e, 0xcb9b6b);
      a.side(7.37 * s, .92, z, 1.51, 2.5, 0x966441, 0xe1b786);
      a.side(7.36 * s, .12, z, 1.54, .71, 0x291c21, walnut);
    }
    a.block(7.31 * s, 3.49, 0, .2, .18, 9.6, walnut, gold);
    a.block(7.29 * s, 3.44, 0, .21, .05, 9.6, gold);
    a.block(0, 3.49, 4.6 * s, 14.5, .18, .21, walnut);
    a.block(0, 3.44, 4.58 * s, 14.5, .05, .22, 0xffdda2);
    for (let i = 0; i < 3; i++) {
      const x = s * (2.8 + 1.82 * i);
      a.panel(x, 0, 4.68, 1.8, 3.45, 0x754a33, 0xdea975);
      a.panel(x, .1, 4.65, 1.71, .88, dark, walnut);
      a.panel(x, 1.04, 4.65, 1.69, 2.31, 0xbd8a5c, 0xe4be92);
    }
  }
  // Glazing and curtain folds sit in front of a skyline at several depths.
  nightView(a, "z", -5, -2, .35);
  curtain(a, "z", -4.36, -1.87, 5.66, 3.5);
  for (const x of [-4.54, -2.84, -1.09, .87]) {
    a.block(x, 1.24, -4.56, .069, 1.87, .078, dark);
    a.panel(x, 1.3, -4.514, .026, 1.72, brass, gold);
  }
  a.block(-1.86, 2.74, -4.55, 5.5, .051, .08, dark);
  a.block(-1.86, 1.22, -4.54, 5.52, .105, .34, walnut, 0xe2bb88);
  a.panel(-1.86, .02, -4.61, 5.43, 1.2, dark, walnut);
  a.block(-1.86, 3.02, -4.6, 5.68, .43, .3, walnut);
  a.panel(-1.86, 3.05, -4.43, 5.66, .038, brass, gold);
  // Bedside joinery and stitched headboard with the same fan as reception.
  a.panel(4.13, 0, -4.69, 6.44, 3.55, walnut, 0xe0a66a);
  a.block(2.35, .04, -3.025, 5.56, 3.24, .34, 0x502c25, brass);
  for (let i = 0; i < 15; i++) {
    const x = 2.35 + (i - 7) * .351;
    a.panel(x, .65, -2.846, .346, 2.43, 0x172333, 0x384459);
    a.panel(x - .151, .65, -2.84, .021, 2.43, 0x233347, 0x52637a);
  }
  a.fan(2.35, 1.99, -2.823, .89);
  a.panel(2.35, 3.11, -2.841, 5.32, .042, gold);
  a.block(2.35, .06, -1.45, 5.15, .66, 3.29, dark, walnut);
  a.block(2.35, .18, -1.45, 5.16, .05, 3.3, brass, gold);
  cushion(a, 2.35, .84, -1.44, 5.04, .49, 3.1, linen);
  a.flat(2.35, 1.096, -.45, 4.86, .78, 0x842a3c, 0x571833);
  for (const z of [-.8, -.11]) a.flat(2.35, 1.101, z, 4.86, .024, gold);
  for (const s of [-1, 1]) {
    const x = 2.35 + s * 2.43;
    a.side(x, .67, -.45, .78, .43, 0x441222, 0x86273c);
    cushion(a, 2.35 + s * 1.14, 1.34, -2.383, 1.98, .69, .8, linen, .64);
    cushion(a, 2.35 + s * .92, 1.26, -1.94, 1.41, .51, .67, 0xe4ceb6, .48);
    cushion(a, 2.35 + s * .43, 1.31, -1.67, .84, .61, .39, claret, .48);
    const table = s > 0 ? 5.65 : -.8;
    a.block(table, .09, -2.35, 1.016, 1.08, .926, walnut);
    a.block(table, 1.135, -2.35, 1.109, .064, 1.01, brass, 0xcda781);
    for (const y of [.16, .65]) {
      a.panel(table, y, -1.867, .88, .44, 0x2a1a1f, 0x6e3e2b);
      a.block(table, y + .26, -1.824, .23, .041, .069, brass, gold);
    }
    lamp(a, table, 1.2, -2.32, 1.23);
  }
  // Travelling desk: writing light, open notebook, room key and the passport.
  a.block(5.8, 1.24, 2, 1.702, .07, .944, brass, walnut);
  a.flat(5.84, 1.314, 2, 1.47, .8, 0x4c3027, 0x53342c);
  a.block(5.65, 1.316, 2.08, .444, .081, .61, claret, 0x9c3347);
  a.flat(5.65, 1.399, 2.08, .377, .023, gold);
  a.flat(5.25, 1.317, 1.86, .173, .302, 0xf0d0a1);
  lamp(a, 6.297, 1.32, 1.99, 1.15);
  for (const s of [-1, 1]) {
    for (const l of [-1, 1]) a.block(4.55 + .401 * s, .03, 2 + .35 * l, .082, .57, .079, walnut);
    a.block(-5.15 + .91 * s, 0, 2.7, .11, .4, .62, walnut);
    a.block(-5.15 + .38 * s, .77, 2.7, .063, .688, .919, brass, gold);
    a.block(-6.1 + 1.073 * s, 0, -3.302, .1, 3.46, .25, brass, gold);
    a.panel(-6.1 + .48 * s, .17, -3.327, .87, 3, 0x47241b, 0x92613b);
    a.panel(1.69 * s, 0, 4.47, .17, 3.37, brass, gold);
    a.panel(.78 * s, .06, 4.57, 1.52, 3.21, 0x3f201d, 0x925938);
    a.panel(.78 * s, .25, 4.55, 1.29, 2.8, 0x341c1c, walnut);
    a.panel(.78 * s, .29, 4.54, 1.24, 2.72, walnut, 0x7c4933);
    a.block(.17 * s, 1.13, 4.47, .065, .77, .088, brass, gold);
  }
  a.block(-4.97, 0, -4, .12, 3.63, 1.47, walnut);
  a.block(-6.13, 0, -3.48, 2.51, 3.65, .13, walnut);
  a.block(-5.54, 1.45, -3.242, .295, .067, .14, brass, gold);
  a.block(0, 3.25, 4.52, 3.7, .147, .18, brass, gold);
  a.block(0, 0, 4.647, 3.73, 3.33, .041, dark);
  for (const x of [-6.59, -5.88]) a.panel(x, .24, .606, .65, 3.29, walnut, 0x885438);
  a.block(-6.25, 0, 1.15, 1.54, .23, 1.05, dark);
  wallLamp(a, 6.77, 2.29, -4.47);
  cushion(a, 4.55, .65, 2, .974, .25, .881, indigo);
  a.finish(ctx, "heartline_bedroom_detail");
}
