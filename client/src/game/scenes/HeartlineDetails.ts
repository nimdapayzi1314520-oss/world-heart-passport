import { PreviewArchitecture, mix } from "./PreviewArchitecture";

const bronze = 0xb77946, gold = 0xf3c185, dark = 0x251923;

// Real near and far building faces outside a window. Projected depth changes with the camera.
export function nightView(a: PreviewArchitecture, axis: "x" | "z", edge: number, centre: number, y: number): void {
  const face = (u: number, base: number, distance: number, w: number, h: number, low: number, high = low) => {
    if (axis === "x") a.side(edge + distance, base, centre + u, w, h, low, high);
    else a.panel(centre + u, base, edge - distance, w, h, low, high);
  };
  face(0, -13, 36, 186, y + 14, 0x130f27, 0xc47d6d);
  face(0, y + 1, 36, 186, 9, 0xc47d6d, 0x32375c);
  face(0, y + 10, 36, 186, 52, 0x32375c, 0x07112b);
  for (let i = -12; i <= 12; i++) {
    const top = y + .65 + Math.abs(Math.sin(i * 15.1)) * 3;
    face(i * 4.4, -8, 26 + i % 3, 4.35, 8 + top, 0x30233d, 0x67506a);
  }
  for (let i = -7; i <= 7; i++) {
    const u = i * 3.2;
    const depth = 13 + (i * i % 7) * 1.6;
    const top = y + (i === 0 ? 4.1 : Math.sin(i * 9.3) * 2.1 + Math.cos(i * 1.15) * 2.4 + 1.8);
    face(u, -6, depth, 3.24, top + 6, 0x0b1527, 0x283657);
    face(u + 1.32, -6, depth - .02, .55, top + 6, 0x0d1421, 0x141d36);
    for (let row = 0; row < 15; row++) {
      const h = top - row * .57 - .45;
      if (h < -4) break;
      for (let col = 0; col < 5; col++) {
        const k = Math.abs((i * 73 + row * 19 + col * 41 + row * col) % 17);
        if (k < 7) continue;
        face(u - 1.36 + col * .49, h, depth - .05, .25, .26, k < 10 ? 0xedb978 : k < 12 ? 0x87a9d0 : 0x46506b);
      }
    }
    if (i === 0) {
      for (let tier = 0; tier < 4; tier++) {
        const w = 2.5 - tier * .58;
        face(u, top + tier * .52, depth, w, .56, 0x875635, 0xffdf9f);
        face(u, top + tier * .52 + .48, depth - .05, w, .05, 0xffe9b3);
      }
      face(u, top + 2, depth, .07, 1.35, gold, 0xfffbef);
    }
  }
  for (let i = -4; i <= 4; i++) {
    const top = y - .7 + Math.sin(i * 4.55) * 1.25;
    face(i * 4.3, -6, 5 + i % 2, 4.32, 6 + top, 0x090e20, 0x191d35);
    face(i * 4.3, top, 5 + i % 2, 4.32, .08, 0x454055);
    for (let j = 0; j < 6; j++) {
      const u = i * 4.3 + j * .59 - 1.53;
      face(u, top - .95, 4.9 + i % 2, .34, .68, j % 3 ? 0x5f4043 : 0x1a273b, j % 3 ? 0xe0a969 : 0x394e77);
    }
  }
}

export function lamp(a: PreviewArchitecture, x: number, y: number, z: number, h = 1): void {
  const ring = (profile: [number, number, number][], sheen?: number) =>
    a.turned(x, z, profile.map(([offset, r, tone]) => [y + offset * h, r * h, tone]), 20, sheen);
  ring([[0, .16, dark], [.04, .16, bronze], [.065, .125, gold], [.1, .07, bronze], [.17, .026, gold],
    [.5, .025, bronze], [.54, .06, gold], [.6, .035, bronze]]);
  ring([[.45, 0, 0xffdb89], [.45, .29, gold], [.475, .29, 0xffe0a1], [.7, .225, 0xfff5e2], [.76, .16, 0xffd895],
    [.78, 0, gold]], .1);
  ring([[.78, .028, gold], [.815, .035, 0xffebba], [.84, 0, bronze]]);
}

export function curtain(a: PreviewArchitecture, axis: "x" | "z", edge: number, centre: number, span: number, height: number): void {
  for (const s of [-1, 1]) {
    const p = (t: number, h: number, drape: number): [number, number, number] => {
      const u = centre + s * (span / 2 + .13 - t * drape);
      const d = .08 + Math.cos(t * Math.PI * 12) * .055;
      return axis === "z" ? [u, h, edge + d] : [edge - d, h, u];
    };
    const tone = (t: number) => mix(0x340f20, 0x963342, .5 + .5 * Math.cos(t * Math.PI * 12));
    for (let i = 0; i < 24; i++) {
      const l = i / 24, r = (i + 1) / 24;
      a.quad(p(l, .07, .52), p(r, .07, .52), p(r, 1.42, .34), p(l, 1.42, .34), [0x300f1f, 0x300f1f, tone(r), tone(l)]);
      a.quad(p(l, 1.42, .34), p(r, 1.42, .34), p(r, height, .89), p(l, height, .89), [tone(l), tone(r), tone(r), tone(l)]);
      a.quad(p(l, 1.39, .36), p(r, 1.39, .36), p(r, 1.47, .36), p(l, 1.47, .36), [bronze, bronze, gold, gold]);
    }
  }
}

export function wallLamp(a: PreviewArchitecture, x: number, y: number, z: number): void {
  a.block(x, y - .5, z, .22, 1, .14, 0x55342c);
  a.block(x, y - .45, z + .08, .16, .9, .12, bronze);
  a.turned(x, z + .16, [[y - .36, .14, bronze], [y - .33, .15, gold], [y - .29, .135, 0xffc471],
    [y, .135, 0xfff4d7], [y + .29, .135, 0xffda8a], [y + .33, .15, gold], [y + .36, .14, bronze]], 12, .14);
}

export function rug(a: PreviewArchitecture, x: number, z: number, w: number, d: number, y = .021): void {
  a.flat(x, y, z, w, d, 0x441529, 0x552132);
  for (const s of [-1, 1]) {
    for (const offset of [.075, .15, .19]) {
      const color = offset === .15 ? 0xc08a59 : 0x9c5a44;
      a.flat(x + s * (w / 2 - offset), y + .003, z, .016, d - 2 * offset, color);
      a.flat(x, y + .003, z + s * (d / 2 - offset), w - 2 * offset, .016, color);
    }
    for (let j = -.5 * d + .4; j < d / 2 - .3; j += .33) {
      const u = x + s * (w / 2 - .29);
      a.quad([u - .054, y + .004, z + j], [u, y + .004, z + j + .094], [u + .054, y + .004, z + j], [u, y + .004, z + j - .094], 0xac6844);
    }
  }
}
