import type { SceneBuildContext } from "../SceneManifest";
import { mix, previewSign, PreviewArchitecture } from "../PreviewArchitecture";
import { curtain, lamp, nightView, rug, wallLamp } from "../HeartlineDetails";

/** Local Day 1 interior study. No changes to the candidate file or the formal path. */
export function buildHeartlineReception(ctx: SceneBuildContext): void {
  const a = new PreviewArchitecture();
  const brass = 0xc38c51, gold = 0xf3c781, trim = 0x86552e, ebony = 0x221923;
  const marble = 0x30252c, shell = 0xd2aa80;

  // Inlaid stone floor with warm pools of light under the pendants.
  for (let i = -10; i < 10; i++) {
    for (let j = -7; j < 9; j++) {
      const sample = (x: number, z: number) => {
        const stripe = Math.abs(x) === 4 || z === -1;
        const warmth = .4 + .24 * Math.cos(.5 * x) + .18 * Math.cos(.81 * z) + .075 * Math.sin(i * 23 + j * 17);
        return mix(0x705644, 0xf8d6a8, warmth * (stripe ? .83 : 1));
      };
      a.quad([i, .003, j], [i + .991, .003, j], [i + .991, .003, j + .991], [i, .003, j + .991],
        [sample(i, j), sample(i + 1, j), sample(i + 1, j + 1), sample(i, j + 1)]);
    }
  }
  for (const side of [-1, 1]) {
    a.flat(4 * side, .008, 1, .18, 15.2, marble);
    a.flat(3.84 * side, .009, 1, .038, 15.2, trim);
    a.flat(0, .008, 2.45 + side * 3.25, 8, .18, marble);
    a.flat(0, .009, 2.45 + side * 3.09, 7.7, .038, trim);
    rug(a, side * 7, 4.55, 4.2, 4.7);
  }
  rug(a, 0, 4.55, 3.54, 8.6);
  for (let i = -5; i < 5; i++) {
    const x = i * 2 + 1;
    a.panel(x, 0, -6.22, 1.99, 5.1, 0x4d2c23, 0x9b603d);
    a.panel(x, .33, -6.19, 1.79, 4.37, 0x281821, 0x5b3027);
    for (const s of [-1, 1]) a.panel(x + .85 * s, .4, -6.175, .024, 4.26, trim, gold);
  }
  a.block(0, 4.79, -6.1, 19.9, .24, .28, 0x6b4533, gold);
  a.block(0, 4.77, -6.075, 19.9, .04, .35, gold);
  // Central arch, ribbed pilasters, backlit fan and pigeonholes behind the desk.
  a.block(0, .02, -5.95, 6.9, 4.72, .24, marble);
  a.panel(0, .17, -5.8, 6.68, 4.45, 0x2c1c2a, 0x45303a);
  a.panel(0, .22, -5.74, 4.22, 2.15, 0x39251c, 0xd79051);
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48 - .5) * Math.PI, next = angle + Math.PI / 48;
    const point = (u: number, r: number, z: number): [number, number, number] => [Math.sin(u) * r, 2.37 + Math.cos(u) * r, z];
    a.quad(point(angle, 0, -5.74), point(angle, 2.11, -5.74), point(next, 2.11, -5.74), point(next, 0, -5.74),
      [0xd79051, 0x965737, 0x965737, 0xd79051]);
    for (const radius of [2.11, 2.2]) {
      a.quad(point(angle, radius, -5.71), point(next, radius, -5.71), point(next, radius + .035, -5.71), point(angle, radius + .035, -5.71), i % 10 < 5 ? gold : brass);
    }
  }
  a.fan(0, 2.38, -5.63, 1.72);
  a.block(0, .3, -5.56, 4.3, 2.04, .22, 0x361d1b);
  for (let c = -5; c <= 5; c++) {
    for (let row = 0; row < 4; row++) {
      a.panel(c * .373, .87 + row * .35, -5.44, .337, .315, 0x4b2d23, 0x110e17);
      if ((c * c + row) % 3 === 1) a.panel(c * .373, .89 + row * .35, -5.416, .22, .046, 0xdcb186);
    }
  }
  a.block(0, 2.31, -5.47, 4.38, .055, .26, brass, gold);
  for (const s of [-1, 1]) {
    a.block(2.19 * s, 0, -5.71, .12, 2.4, .15, brass);
    for (let i = 0; i < 6; i++) {
      a.panel(s * (2.56 + i * .123), .52, -5.79, .065, 3.97, 0x6d412c, brass);
    }
    const x = 3.98 * s;
    a.block(x, 0, -5.85, .96, 4.93, .73, shell);
    for (let i = -5; i <= 5; i++) a.panel(x + i * .079, .62, -5.475, .028, 3.96, 0x79503b, 0xb4845e);
    for (const y of [.06, .42, 4.59, 4.77]) a.block(x, y, -5.85, 1.04, .13, .88, brass, gold);
    wallLamp(a, x, 2.79, -5.34);
  }
  // Deep reception desk with a stone cap, beveled metallic trims, two independent lamps.
  a.block(0, .02, -2.3, 6.02, .27, 1.19, ebony, brass);
  a.block(0, .2, -2.3, 6.01, .07, 1.2, brass, gold);
  a.panel(0, .27, -1.68, 5.91, .965, 0x372323, 0x75462c);
  a.panel(0, .26, -1.665, 3.15, .98, 0x211821, 0x39272e);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const x = (1.6 + i * .077) * s;
      a.panel(x, .27, -1.65, .042, .961, 0x975631, 0xdea661);
      a.panel(x + .016, .27, -1.646, .008, .961, bronzeTone(i), gold);
    }
    lamp(a, s * 1.98, 1.395, -2.25);
    a.flat(s * 2, 1.396, -2.28, .68, .67, 0x4c3329, 0x211922);
  }
  a.fan(0, .31, -1.642, .75, 9);
  a.block(0, 1.221, -2.3, 6.1, .05, 1.34, gold);
  a.block(0, 1.27, -2.3, 6.14, .123, 1.36, marble, 0x473439);
  a.block(.93, 1.395, -2.18, .55, .05, .38, 0x7c2d39, 0x903b43);
  a.flat(.93, 1.448, -2.18, .45, .3, 0xf1e1bb);
  a.turned(-1.05, -2.12, [[1.395, .13, ebony], [1.438, .13, brass], [1.45, .092, gold], [1.51, .075, brass], [1.54, .025, gold], [1.56, .035, 0xffebbc], [1.57, 0, 0xffdc95]]);
  // The elevator is an actual recessed pair of doors. Keep the navigation anchor clear.
  const lift = 7.2;
  a.block(lift, 0, -5.99, 4.25, 4.73, .47, 0x201b21);
  for (const s of [-1, 1]) {
    const x = lift + s * .692;
    a.panel(x, .03, -5.587, 1.36, 3.5, 0x674132, 0xc98f50);
    for (let i = 0; i < 8; i++) {
      const tone = mix(0x785035, 0xe2ab67, Math.sin(i * .56) * .45 + .44);
      a.panel(x + (i - 3.5) * .166, .03, -5.57, .167, 3.5, mix(0x281824, tone, .56), tone);
    }
    a.panel(x + s * .48, .25, -5.56, .018, 3.07, brass, gold);
    a.block(lift + s * 1.48, 0, -5.49, .16, 3.7, .34, brass, gold);
    a.block(lift + s * 1.68, 0, -5.56, .08, 4.23, .22, 0x69452d, brass);
  }
  a.block(lift, 3.57, -5.49, 3.12, .13, .35, brass, gold);
  a.fan(lift, 3.74, -5.49, .67, 9);
  a.block(lift - 1.85, 1.11, -5.61, .18, .46, .14, brass);
  a.panel(lift - 1.85, 1.32, -5.528, .085, .085, 0xffebac);
  a.flat(lift, .024, -5.29, 3.24, .34, 0x67452d, gold);
  a.flat(lift, .014, -4.3, 3.4, 1.84, 0x251822, 0x604842);

  // Ceiling moulding and a three-tier ring chandelier. No per-bulb WebGL lights.
  for (const sign of [-1, 1]) {
    a.block(sign * 3, 4.96, 1.2, .2, .12, 14.6, brass);
    a.block(0, 4.94, 2.3 + sign * 3.3, 6.14, .14, .16, brass);
    a.side(sign * 9.84, .08, 1, 14.95, 1, 0x211a22, 0x5a3325);
    a.side(sign * 9.83, 1, 1, 14.95, .062, gold);
    for (let j = 0; j < 7; j++) {
      const z = -5 + 2.06 * j;
      a.block(sign * 9.77, .08, z, .14, 4.85, .15, trim, gold);
      if (sign < 0) a.side(-9.83, 1.11, z + 1, 1.88, 3.72, 0x70452f, 0xcba077);
    }
  }
  for (let j = 0; j < 3; j++) {
    const y = 4.5 - j * .29, r = 1.33 - j * .37;
    a.turned(0, 2.3, [[y, 0, 0xffedb1], [y, r, brass], [y + .045, r, 0xffca76], [y + .24, r, 0xfff1cb],
      [y + .29, r, brass], [y + .31, 0, gold]], 32, .08);
    for (let i = 0; i < 28; i++) {
      const t = i * Math.PI / 14;
      a.block((r + .006) * Math.cos(t), y, 2.3 + (r + .006) * Math.sin(t), .024, .29, .025, trim, brass);
    }
  }
  a.turned(0, 2.3, [[4.8, .065, gold], [5.08, .065, brass]]);
  nightView(a, "x", 10.4, 1.3, 1.2);
  for (const z of [-2.15, 4.12]) curtain(a, "x", 9.76, z, 6.1, 4.77);
  for (const z of [-5.14, 1, 7.1]) {
    a.block(9.83, .02, z, .24, 5, .39, 0x493228);
  }
  a.block(9.85, 4.59, 1, .25, .49, 15, 0x523226);
  a.block(9.76, 1, 1, .35, .12, 14.96, 0x94663d);
  a.block(9.8, 3.93, 1, .16, .05, 14.98, brass);

  // A vestibule beyond spawn keeps the follow camera inside when looking back.
  a.panel(0, 0, 16, 10, 4.1, 0x221a28, 0x4a3741);
  a.flat(0, .002, 12.5, 10, 7, 0x876448, 0x362029);
  for (const s of [-1, 1]) {
    a.side(4.55 * s, 0, 12.25, 7.55, 5.09, 0x472b28, 0x917055);
    a.panel(1.3 * s, .05, 15.9, 2.5, 3.26, 0x101533, 0x385476);
    a.block(s * 2.56, 0, 15.84, .09, 3.4, .09, gold);
    a.panel(s * .29, 1.2, 15.8, .065, .76, gold);
  }
  a.block(0, 0, 15.84, .09, 3.4, .09, gold);
  a.finish(ctx, "heartline_reception_detail");
  previewSign(ctx, "heartline_wordmark", "H E A R T L I N E", [0, 2.51, -5.305], 2.46, .29);
}

function bronzeTone(i: number): number {
  return mix(0x653b2c, 0xc3934c, .5 + .5 * Math.sin(i * .42));
}
