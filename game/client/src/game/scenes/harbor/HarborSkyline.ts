import { PreviewArchitecture, mix } from "../PreviewArchitecture";

type Point = [number, number, number];
const tau = Math.PI * 2;
const sun = .38;
const at = (t: number, r: number, y: number): Point => [r * Math.sin(t), y, -r * Math.cos(t)];
const noise = (i: number) => .5 + .5 * Math.sin(1.2 + i * 77.419);

// A continuous sky and a waterfront in the round. Even orbiting behind the
// traveler sees the opposite shore rather than the back of the arrival image.
export function buildHarborSkyline(a: PreviewArchitecture): void {
  const sky: [number, number, number][] = [
    [-18, 0x74748f, 0xdd996b], [0, 0xca8495, 0xffb451], [6, 0xd39997, 0xffca73],
    [13, 0xb893a1, 0xf79867], [23, 0x787da3, 0xdd8c81], [45, 0x45668d, 0x645d87],
    [91, 0x224564, 0x415578], [162, 0x233750, 0x233750],
  ];
  for (let i = 0; i < 72; i++) {
    const t = i * tau / 72, b = (i + 1) * tau / 72;
    const col = (u: number, j: number) => mix(sky[j][1], sky[j][2], Math.max(0, Math.cos(u - sun)) ** 6);
    for (let j = 1; j < sky.length; j++) {
      const lo = sky[j - 1][0], hi = sky[j][0];
      a.quad(at(t, 113, lo), at(b, 113, lo), at(b, 113, hi), at(t, 113, hi),
        [col(t, j - 1), col(b, j - 1), col(b, j), col(t, j)]);
    }
  }
  const halo = (t: number, r: number): Point => {
    const [x, y, z] = at(sun, 106, 8.58);
    return [x + Math.cos(sun) * Math.cos(t) * r, y + Math.sin(t) * r, z + Math.sin(sun) * Math.cos(t) * r];
  };
  for (let i = 0; i < 44; i++) {
    const t = i * tau / 44, b = (i + 1) * tau / 44;
    a.quad(halo(0, 0), halo(t, 2.09), halo(b, 2.09), halo(0, 0), 0xfff9d3);
    a.quad(halo(t, 2.09), halo(t, 8.5), halo(b, 8.5), halo(b, 2.09), [0xffef9f, 0xffb564, 0xffb564, 0xffef9f]);
  }
  // Long streaks of sunset clouds, above the distant skyline.
  for (let i = 0; i < 50; i++) {
    const t = i * 2.405, y = 13 + noise(i * .4) * 21;
    const w = .05 + noise(i) * .22, h = .33 + noise(i * 7) * 1.2;
    const warm = Math.max(0, Math.cos(t - sun)) ** 3;
    const tint = mix(0xb496a7, 0xffb579, warm), shade = mix(0x8581a1, 0xd57e77, warm);
    a.quad(at(t - w, 99, y - h), at(t, 99, y - h * .8), at(t + w * .8, 99, y + h * .3), at(t, 99, y + h * .5), [shade, tint, shade, shade]);
    a.quad(at(t - w * .6, 99, y - .25), at(t + w * .82, 99, y + h * .2), at(t + w * .45, 99, y + h * .4), at(t - .05, 99, y + h), shade);
  }
  for (let i = 0; i < 148; i++) {
    const t = i * tau / 148;
    const h = .4 + (Math.abs(t - sun) < .15 ? 1.6 : 6.4) * noise(2 + i * .64);
    const warm = Math.max(0, Math.cos(t - sun)) ** 7;
    a.quad(at(t, 87, -1), at(t + .043, 87, -1), at(t + .043, 87, h), at(t, 87, h),
      [0x635875, 0x635875, mix(0x6f6786, 0xdc8865, warm), mix(0x6f6786, 0xdc8865, warm)]);
    if (t > .75 && t < 5.5) {
      for (let j = 0; j < 3; j++) {
        const u = t + j * .012 + .002;
        const y = .61 + ((j * i) % 4) * .93;
        if (h > y + .55) a.quad(at(u, 86.7, y), at(u + .006, 86.7, y), at(u + .006, 86.7, y + .39), at(u, 86.7, y + .39), 0xe3af85);
      }
      if (i % 4 === 0) a.quad(at(t + .012, 87, h), at(t + .033, 87, h), at(t + .032, 87, h + .9), at(t + .012, 87, h + .9), 0x746a82);
    }
  }
  for (let i = -19; i <= 19; i++) {
    const x = i * 4.3, z = -54 - noise(i) * 11;
    const h = (i === 0 ? 13.7 : 4.7 + noise(i) * 10.4) * (i > 3 && i < 10 ? .23 : 1);
    const tint = mix(0x454059, 0x98767a, noise(i * 2));
    const w = 3.1 + noise(i * 3) * 2;
    const d = 3.9;
    a.block(x, -.53, z, w, h + .53, d, tint, 0xc48870);
    const f = z + d / 2;
    a.panel(x, 0, f + .02, w, h, 0x393649, tint);
    a.side(x + w / 2 + .02, 0, z, d, h, 0x593c4c, mix(tint, 0xffba6c, .54));
    for (let j = 0; j < 6; j++) {
      const u = x + w * ((j + .5) / 6 - .5);
      a.panel(u, 0, f + .042, .049, h, 0x363349, mix(tint, 0xebe0d6, .46));
      for (let k = .75; k < h - .5; k += .93) {
        const n = noise(j + i * k * 3.17);
        if (n < .36) continue;
        const c = n < .48 ? 0xe7a673 : n < .6 ? 0xa78591 : 0x443e57;
        a.panel(u + .13, k, f + .066, w * .094, .52, c, mix(c, 0xc89182, .38));
      }
    }
    if (i % 3 !== 1) {
      a.block(x, h, z, w * .81, .65, d * .88, tint);
      a.block(x, h + .65, z, w * .54, .66, d * .67, tint, 0xfbb36c);
    }
    if (i === -3 || i === 3) {
      a.block(x, h, z, w * .56, 2.1, 2.3, tint);
      a.block(x, h + 2.1, z, .08, 1.93, .08, 0x39384b);
    }
  }
  // Tapered glass tower, faceted crown and a continuous quay in front of it.
  const x = -4.3, z = -48;
  const p = (dx: number, y: number, dz: number): Point => [x + dx, y, z + dz];
  const tower = [p(-2.3, 0, 2.3), p(2.3, 0, 2.3), p(2.3, 0, -2.3), p(-2.3, 0, -2.3)];
  const crown = [p(-1.42, 18.2, 0), p(0, 18.2, 1.42), p(1.42, 18.2, 0), p(0, 18.2, -1.42)];
  for (let j = 0; j < 4; j++) {
    const b = (j + 1) % 4;
    a.quad(tower[j], tower[b], crown[b], tower[j], [0x24334d, 0x514654, 0x637ca0, 0x24334d]);
    a.quad(tower[j], crown[b], crown[j], tower[j], [0x47495d, 0xf4a67c, 0x797f9f, 0x47495d]);
    a.quad(crown[j], crown[b], [crown[b][0], 18.59, crown[b][2]], [crown[j][0], 18.59, crown[j][2]], 0xffc788);
  }
  a.block(x, 18.3, z, .14, 4.6, .14, 0x363445);
  a.block(x, 22.9, z, .17, .2, .17, 0xff8663);
  for (let i = -17; i <= 17; i++) {
    const x = i * 3.75, z = -39 - noise(i * .7) * 6, h = 1.04 + noise(i) * 2.4;
    a.block(x, -.54, z, 4.02, h + .54, 4.2, 0x423546, 0x88675d);
    a.panel(x, h - .22, z + 2.15, 3.91, .083, 0xe4a369);
    for (let j = 0; j < 5; j++) a.panel(x + j * .7 - 1.45, .33, z + 2.16, .38, .46, 0x774541, 0xef9557);
  }
  a.block(0, -.57, -36, 132, .75, 1, 0x272938, 0x595060);
  for (let i = -62; i < 62; i += 1.4) a.panel(i, .12, -35.47, .17, .085, 0xffdf8f);
}
