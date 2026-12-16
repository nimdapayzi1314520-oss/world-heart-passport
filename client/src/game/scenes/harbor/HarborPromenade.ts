import type { SceneBuildContext } from "../SceneManifest";
import { mix, previewSign, PreviewArchitecture } from "../PreviewArchitecture";
import { buildHarborSkyline } from "./HarborSkyline";
import { harborWater } from "./HarborWater";

const graphite = 0x252733, iron = 0x493c40, oak = 0x87553d;
const bronze = 0xae7041, brass = 0xf2b96b, white = 0xffedc2;
const noise = (n: number) => .5 + .5 * Math.cos(n * 463.48);
type Vertex = [number, number, number];

// A promenade around the existing ramp, ferry berth, landmarks and authored route.
export function buildHarborPromenade(ctx: SceneBuildContext): void {
  const city = new PreviewArchitecture();
  buildHarborSkyline(city);
  const skyline = city.finish(ctx, "harbor_distant_city");
  skyline.applyFog = false;
  harborWater(ctx);
  const deck = new PreviewArchitecture();
  const subfloor = ctx.material("pier_structure", "#261C24");
  const steel = ctx.material("pier_iron", "#29212A");
  const light = ctx.material("pier_lantern", "#FFEABC", "#FFF6DA");
  const timber = ctx.material("pier_wood", "#753D25");
  const enamel = ctx.material("pier_sign", "#24384B");
  // The old 30m ground hid the sea up to 10m past the railing.
  ctx.box("harbor_pier", [0, -.24, 4.32], [40.2, .47, 20.2], subfloor);
  for (let row = 0; row < 48; row++) {
    const z = -5.54 + row * .418;
    for (let col = -5; col <= 5; col++) {
      const x = col * 4.42 + row % 3 * 1.45;
      const l = Math.max(-20.1, x - 2.2), r = Math.min(20.1, x + 2.2);
      if (r <= l) continue;
      const tone = (v: number, f: number) => {
        const shine = Math.exp(-Math.pow((v - 5.9 + z * .21) / 4.1, 2)) * .55;
        return mix(0x4e3131, 0xe5945b, .15 + .22 * noise(row + col * 3) + f + shine * (.7 + noise(row) * .48));
      };
      deck.quad([l, .004, z - .202], [r, .004, z - .202], [r, .004, z + .202], [l, .004, z + .202],
        [tone(l, 0), tone(r, 0), tone(r, .06), tone(l, .06)]);
      deck.flat((l + r) / 2, .005, z + .195, r - l, .011, tone(x, .19));
      if (r - l > .32) {
        const grain = z + .13 * Math.sin(row * 43 + col);
        deck.flat(l * .4 + r * .6, .006, grain, (r - l) * .73, .007, tone(x, -.03));
        for (const s of [-1, 1]) deck.flat(r - .097, .006, z + s * .127, .027, .027, 0x3b2c2b);
      }
    }
  }
  for (const x of [-19.7, -13.3, 13.3, 19.7]) deck.flat(x, .008, 4.3, .18, 20, 0x483437);
  const rail = (x: number, z: number, alongX: boolean, span: number) => {
    deck.turned(x, z, [[0, .116, iron], [.085, .116, bronze], [.14, .056, brass], [.91, .039, bronze], [.97, .065, brass],
      [1.03, .04, bronze], [1.1, .086, brass], [1.164, .04, white], [1.169, 0, brass]], 9);
    for (const h of [.26, .59, .94]) {
      const w = h > .7 ? .058 : .023;
      const half = span / 2;
      deck.block(x + (alongX ? half : 0), h, z + (alongX ? 0 : half),
        alongX ? span : w, w, alongX ? w : span, h > .7 ? bronze : iron, h > .7 ? brass : 0xb17e56);
    }
  };
  for (let i = 0; i < 16; i++) rail(-19.6 + i * 2.45, -5.26, true, 2.45);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) rail(s * 19.6, -5.26 + i * 2.12, false, 2.12);
    for (const z of [-1, 4.5, 10]) {
      const x = s * 17;
      ctx.cylinder("harbor_light_post", [x, 1.83, z], 3.66, .1, steel);
      deck.turned(x, z, [[0, .217, iron], [.24, .19, bronze], [.34, .126, iron], [.68, .119, iron], [.78, .057, brass],
        [3.36, .057, bronze], [3.5, .197, iron], [3.58, .125, brass], [3.98, .25, brass], [4.01, .33, iron], [4.25, .055, bronze], [4.39, 0, brass]], 12);
      ctx.sphere("harbor_lantern", [x, 3.822, z], .46, light);
    }
  }
  for (const x of [-14.7, -4.9, 4.9, 14.7]) {
    deck.turned(x, -5.62, [[-.6, .32, iron], [1.44, .32, oak], [1.48, .27, 0x9c7355], [1.48, 0, 0xc09670]], 14);
    for (const h of [.91, .967, 1.024, 1.081]) deck.turned(x, -5.62, [[h, .32, oak], [h + .024, .355, 0xcda570], [h + .055, .32, oak]], 14);
  }
  // A warm ticket hall along the land side, far enough behind the start for the default orbit.
  ctx.box("harbor_terminal_back", [0, 4, 25.6], [64, 8.5, 4], timber);
  deck.flat(0, -.018, 20.1, 55, 12.1, 0x8b5a44, 0x553c35);
  deck.flat(0, 6.11, 19.1, 55, 9.2, 0x633828, 0x30202a);
  deck.block(0, 6.11, 14.6, 55, .31, .32, iron, bronze);
  deck.panel(0, 6.31, 14.43, 55, .07, brass);
  for (let i = -6; i <= 6; i++) {
    const x = i * 4.3;
    deck.panel(x, .1, 23.47, 4.21, 6.81, 0x221924, 0x985736);
    deck.panel(x, .67, 23.44, 3.66, 4.43, 0x282537, 0xcf8960);
    for (const u of [-1.83, -.61, .61, 1.83]) deck.panel(x + u, .61, 23.39, .094, 4.57, 0x211a27, 0x573838);
    for (const h of [1, 3.53, 4.04, 5.08]) deck.panel(x, h, 23.345, 3.77, .092, 0x392529, bronze);
    const post = x + 2.15;
    ctx.box("harbor_gallery_pillar_" + i, [post, 3.05, 15.23], [.25, 6.1, .29], steel);
    deck.block(post, .01, 15.23, .45, .77, .43, iron, bronze);
    deck.block(post, 5.89, 19.1, .27, .24, 9.06, oak);
    for (const side of [-1, 1]) {
      deck.quad([post, 4.5, 15.1], [post + 1.62 * side, 6.1, 15.1], [post + 1.34 * side, 6.1, 15.1], [post, 4.79, 15.1], iron);
    }
    deck.turned(x, 15.6, [[4.65, 0, 0xb77237], [4.72, .12, brass], [4.8, .22, white], [5.09, .246, 0xffda88],
      [5.15, .34, graphite], [5.32, .086, bronze], [5.36, .031, iron], [6.1, .029, iron]], 12, .12);
    deck.flat(x, .009, 13.66, 4.03, .16, 0xab7347);
    deck.flat(x, .011, 13.66, 3.89, .125, 0x4c302c);
  }
  for (const x of [-18, 18]) {
    ctx.box("harbor_pavilion_" + x, [x, 1.43, -3.7], [2.2, 2.86, 2.5], timber);
    deck.block(x, 2.87, -3.7, 2.69, .16, 2.93, iron, bronze);
    deck.block(x, 3.03, -3.7, 2.43, .1, 2.77, graphite, brass);
    deck.panel(x, .91, -2.44, 1.9, 1.66, 0x252637, 0xe2996a);
    for (const u of [-.9, -.27, .27, .9]) deck.panel(x + u, .88, -2.404, .062, 1.74, graphite);
    for (const s of [-1, 1]) deck.side(x + s * 1.116, .93, -3.7, 2.14, 1.68, 0x343746, 0xa9826a);
    deck.block(x, .78, -2.46, 2.32, .13, .34, oak, bronze);
  }
  deck.finish(ctx, "harbor_timber_pier");
  const trim = new PreviewArchitecture();
  buildFerry(trim);
  ctx.box("boarding_ramp", [-5.3, .22, -2.8], [2.9, .33, 1.05], steel);
  for (let i = -5; i <= 5; i++) trim.flat(-5.3 + i * .255, .397, -2.8, .215, .97, oak, bronze);
  trim.block(-9, .018, -4.49, 6.3, .21, 1.55, iron, 0x79503d);
  for (const x of [-12, -5, 5]) {
    for (let j = 0; j < 4; j++) {
      trim.block(x, .5, 7.55 + j * .157, 2.29, .08, .144, oak, 0xb56a38);
      trim.block(x, .67 + j * .146, 7.99 + j * .029, 2.29, .13, .073, oak, bronze);
    }
    for (const s of [-1, 1]) {
      trim.block(x + s * .91, .024, 7.8, .084, .51, .57, graphite);
      trim.block(x + s * .91, .53, 8.07, .093, .7, .109, iron);
      trim.block(x + s * 1.06, .741, 7.8, .07, .06, .62, iron, bronze);
      trim.block(x + s * 1.06, .49, 7.53, .07, .26, .061, iron);
    }
    trim.flat(x, .011, 7.85, 2.31, .85, 0x4e3029, 0x462e2a);
  }
  for (const [x, z] of [[-15, 4.8], [0, 5.4], [9, 10.2]]) flowerBox(trim, x, z);
  // The physical gate stays at the original Manhattan trigger. The departure
  // boards read from both directions, even after a manual orbit.
  for (const x of [13.7, 16.3]) {
    ctx.box("manhattan_route_arch_" + x, [x, 1.74, 4], [.16, 3.48, .16], steel);
    trim.block(x, 0, 4, .255, .61, .255, iron, brass);
    trim.block(x, 2.89, 4, .257, .08, .256, bronze, brass);
  }
  ctx.box("manhattan_route_arch_top", [15, 3.14, 4], [3.21, .58, .18], enamel);
  trim.block(15, 3.425, 4, 3.42, .096, .302, bronze, brass);
  trim.block(15, 2.797, 4, 3.27, .08, .23, bronze, brass);
  for (const z of [3.88, 4.12]) previewSign(ctx, "manhattan_direction_" + z, "M A N H A T T A N", [15, 3.142, z], 3.07, .456, z > 4 ? Math.PI : 0);
  ctx.box("harbor_info_stand", [11.3, .993, 6.2], [1.15, 1.986, .35], enamel);
  for (const side of [-1, 1]) {
    const z = 6.2 + .196 * side;
    trim.panel(11.3, .73, z, .975, .89, 0xce9058, white);
    for (let i = -4; i <= 4; i++) trim.panel(11.3 + i * .094, .77, z + side * .01, .077, .09 + noise(i * 2) * .27, 0x613142);
    trim.panel(11.23, .8, z + side * .02, .055, .486, graphite);
    trim.panel(11.23, 1.28, z + side * .023, .012, .147, graphite);
  }
  trim.block(11.3, 1.93, 6.2, 1.27, .073, .45, bronze, brass);
  previewSign(ctx, "harbor_memory_title", "N Y   •   0 1", [11.3, 1.785, 6.407], 1.052, .202);
  trim.finish(ctx, "harbor_quayside");
}

function flowerBox(a: PreviewArchitecture, x: number, z: number): void {
  a.block(x, .035, z, 1.39, .63, 1.006, iron, 0x32251d);
  a.block(x, .613, z, 1.48, .103, 1.105, bronze, brass);
  a.flat(x, .718, z, 1.323, .946, 0x23191c);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) a.panel(x - .56 + i * .16, .13, z + s * .51, .138, .425, 0x3e2e27, oak);
  }
  for (let j = 0; j < 56; j++) {
    const t = j * 2.4, r = noise(j), dx = Math.cos(t), dz = Math.sin(t);
    const u = x + dx * r * .5, v = z + dz * r * .39, y = .74 + (.58 - r * .33) * (.64 + noise(j * .34) * .46);
    const color = mix(0x153e36, 0x98a555, noise(j * 31));
    a.quad([u, .703, v], [u + .15 * dz, y - .12, v - .12 * dx], [u + dx * .37, y, v + dz * .27],
      [u - .15 * dz, y - .12, v + .12 * dx], [0x192f26, color, 0x9e9b4e, color]);
    if (j % 3 === 0) {
      const petal = j % 2 ? 0xe77468 : 0xe8a18c;
      a.turned(u, v, [[y - .18, .013, 0x294936], [y, .026, 0x405933], [y + .087, .066, petal], [y + .1, 0, white]], 5);
    }
  }
}

function buildFerry(a: PreviewArchitecture): void {
  // Planked profiles taper at bow and stern. A single set of deck lights.
  const stations = [[-5.7,.28],[-5.04,1.19],[-3.5,1.55],[3.38,1.55],[4.62,1.18],[6,.062]];
  const centre = -8.89, z = -8.82;
  for (let j = 1; j < stations.length; j++) {
    const edge = (index: number, s: number, y: number): Vertex =>
      [centre + stations[index][0], y, z + s * stations[index][1] * (y * .12 + .91)];
    for (const s of [-1, 1]) {
      for (const [l, h, tone] of [[-.62,.08,0xbf5636],[.08,.93,0x19344a],[.93,1.08,white]]) {
        a.quad(edge(j - 1, s, l), edge(j, s, l), edge(j, s, h), edge(j - 1, s, h), tone);
      }
    }
    a.quad(edge(j - 1, -1, 1.08), edge(j, -1, 1.08), edge(j, 1, 1.08), edge(j - 1, 1, 1.08), 0xb9a483);
  }
  for (let j = 0; j < 2; j++) {
    const w = 7.51 - j * 1.82, y = 1.08 + j * 1.11, d = 2.51 - j * .72;
    a.block(centre, y, z, w, 1.1, d, 0xefe1c5);
    a.block(centre, y + 1.04, z, w + .41, .134, d + .29, 0xb84329, 0xd77840);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 11 - 3 * j; i++) {
        a.panel(centre - w / 2 + .482 + i * .647, y + .305, z + s * (d / 2 + .02), .485, .61, 0x152d41, i % 3 ? 0x60778c : 0xe8a964);
      }
      a.side(centre + s * (w / 2 + .02), y + .31, z, d * .87, .61, 0x193249, 0x66899a);
    }
  }
  a.turned(centre - 1.36, z, [[3.22,.38, iron], [3.68,.36, bronze], [3.72,.38, 0xba422d], [4.1,.38, 0xf2b034],
    [4.14,.41, graphite], [4.24,.41, graphite], [4.24,0, 0x151927]], 14);
  a.block(centre + 1.12, 3.15, z, .049, 1.68, .043, iron);
  a.block(centre + 1.12, 4.47, z, .72, .039, .043, white);
  a.block(centre + 1.12, 4.81, z, .08, .081, .071, 0xffb256);
}
