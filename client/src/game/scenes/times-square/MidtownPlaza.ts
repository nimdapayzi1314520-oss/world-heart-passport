import type { SceneBuildContext } from "../SceneManifest";
import { PreviewArchitecture, mix, previewSign } from "../PreviewArchitecture";

const pink = 0xff527c, ice = 0x8ddefb, gold = 0xffca72, night = 0x101729;

// An actual street beyond Davis rather than a perspective photograph at ground level.
// Only the authored Day 1 district is walkable.
export function buildMidtownPlaza(ctx: SceneBuildContext): void {
  const a = new PreviewArchitecture();
  a.flat(0, -.018, 0, 120, 132, 0x172237, 0x0c1621);
  a.flat(0, -.012, -44, 10, 42, 0x131932);
  for (const s of [-1, 1]) {
    a.panel(0, -.3, 61 * s, 124, 48, 0x674762, 0x0b142c);
    a.side(55 * s, -.3, 0, 124, 48, 0x433653, 0x0b142c);
    a.flat(s * 4.86, .014, -37, .18, 38, 0xf3b871, 0x414262);
    for (let i = 0; i < 6; i++) {
      const z = -25.5 - 5.4 * i, x = s * (7.1 + i * .13);
      const h = 14 + (11 * i % 13);
      a.block(x, 0, z, 3.35, h, 5.3, i % 2 ? 0x35243f : 0x202e4a);
      a.side(x - s * 1.69, .36, z, 4.98, 2.54, night, i % 2 ? pink : ice);
      a.side(x - s * 1.725, 3.08, z, 5.08, .15, gold);
      for (let y = 4; y < h - 1; y += 1.77) {
        a.side(x - s * 1.72, y, z, 4.8, 1.03, 0x181932, y % 3 < 1 ? 0xa5896c : 0x494961);
      }
      a.block(s * 4.86, .005, z, .09, 4.3, .09, 0x25212f);
      a.block(s * 4.66, 4.27, z, .6, .17, .16, gold);
    }
    for (let i = 0; i < 7; i++) {
      const z = i * 7.9 - 27, x = s * (32.9 + i % 3);
      const h = 16 + i % 3 * 3;
      a.block(x, 0, z, 7.2, h, 8.08, 0x211832);
      for (let j = 0; j < 7; j++) {
        a.side(x - s * 3.63, 1 + j * 2.2, z, 7.43, 1.03, 0x1e2235, j % 2 ? 0x757fb3 : 0xb47760);
      }
    }
  }
  for (let i = -3; i <= 3; i++) {
    const height = 18 + i * i + (i === 0 ? 14 : 0);
    const x = i * 6;
    a.block(x, 0, -53, 5.99, height, 5.2, 0x18182a);
    for (let row = 0; row < height / 1.6; row++) {
      for (let c = -2; c <= 2; c++) {
        const k = (i * i + 2 * c + row * 7) % 11;
        a.panel(x + c, .6 + row * 1.54, -50.35, .77, .98, 0x282236, k < 3 ? 0xfda865 : 0x49597a);
      }
    }
  }
  // Illuminated red tiers beyond the northern plaza edge.
  for (let i = 0; i < 8; i++) {
    const z = -11.4 - i * .64;
    a.block(0, 0, z, 9.3, .26 * (i + 1), .65, 0x932742, 0x631e3c);
    a.panel(0, .26 * i + .045, z + .34, 9.2, .18, 0xb41236, 0xff484c);
    for (const x of [-4.68, 0, 4.68]) a.block(x, .26 * i, z, .039, 1.26, .036, 0x8d89a3);
  }
  for (const x of [-4.68, 0, 4.68]) {
    a.quad([x, 1.2, -11], [x, 3.26, -16.2], [x, 3.32, -16.2], [x, 1.26, -11], 0xd3bcb8);
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.44;
    a.turned(x, -10.58, [[.01,.14,night],[.05,.14,night],[.07,.096,0x555363],[.69,.094,0x454552],
      [.7,.094,0xffb08a],[.78,.094,0xffd7a9],[.825,.096,0x635567],[.83,0,0x353649]], 8);
  }
  // Original graphic light boards across multiple depths. No video player or remote ads.
  const billboard = (x: number, z: number, y: number, w: number, h: number, shade: number, glow: number, i: number) => {
    a.block(x, y - .16, z - .19, w + .32, h + .32, .35, 0x151626);
    a.panel(x, y, z, w, h, shade, glow);
    for (let j = 0; j < 5; j++) {
      const u = x - w / 2 + w * .2 * j, v = y + (Math.sin(i + j * 4.8) * .23 + .47) * h;
      const l = mix(shade, glow, .12 + j * .1), r = mix(glow, 0xffccb7, .067 * j);
      a.quad([u,y,z+.04],[u+w/5,y,z+.04],[u+w/5,v,z+.04],[u,v+h*.15,z+.04],[l,shade,r,l]);
      a.quad([u,v+h*.15,z+.04],[u+w/5,v,z+.04],[u+w/5,y+h,z+.04],[u,y+h,z+.04],[r,l,glow,r]);
    }
    a.panel(x, y + .07, z + .09, w, .072, 0xffe3ce);
    a.panel(x, y + h, z + .09, w, .062, glow);
    for (let j = 1; j < h * 4; j++) a.panel(x, y + j * .25, z + .07, w, .014, shade);
  };
  for (const s of [-1,1]) {
    billboard(s * 13.93, -16.05, 4.05, 10.82, 7.05, s < 0 ? 0x462685 : 0x542249, s < 0 ? ice : pink, 4);
    billboard(s * 6.98, -21.56, 4.23, 2.57, 10.63, s < 0 ? 0x882a42 : 0x3b3980, s < 0 ? gold : 0x7ca4f0, 2);
    for (let j = 0; j < 3; j++) {
      const z = j * 6.11 - .1, x = s * 16.95;
      const tone = [pink, 0x9acdfb, 0xf69f68][j];
      a.side(x, 4, z, 5.85, 4.59, 0x482449, tone);
      for (let k = 0; k < 9; k++) {
        const u = z + k * .62 - 2.46;
        a.side(x - s * .05, 4.14 + Math.cos(k * .6) * .12 + .18, u, .41, 1.83 + Math.sin(k + j) * 1.41, tone, 0x5a3770);
      }
      a.side(x - s * .04, 4, z, 5.88, .065, 0xffdcc7);
    }
    // Slender edge lights taper into the paving near the storefronts.
    for (let i = 0; i < 6; i++) {
      const z = -2.67 + 2.95 * i;
      const tone = i % 2 ? pink : ice;
      const x = s * 16.75;
      a.quad([x,.013,z],[x,.013,z+1.23],[x-s*4.47,.013,z+1.84],[x-s*4.52,.013,z-.2],
        [mix(0x343659,tone,.27),0x343752,0x30364f,0x30364f]);
    }
  }
  billboard(0, -49.8, 5.1, 5.9, 13.87, 0x902552, 0x55d3e4, 0);
  previewSign(ctx, "times_square_sign", "T I M E S    S Q U A R E", [0, 4.15, -16.3], 8.93, 1.09);
  a.block(0, 3.54, -16.59, 9.15, 1.23, .42, 0x50253e);
  for (const x of [-4.44,4.44]) a.block(x, 1.87, -16.57, .15, 1.76, .17, graphite);
  for (const x of [-3.89, 3.89]) a.flat(x, .012, -7.7, .037, 5.63, 0x786768, 0x483c58);
  // Markings cover the full roadway, from curb to curb.
  for (const x of [-1.1,1.1]) {
    for (let z = -1.39; z < 5.42; z += .78) {
      a.flat(x, .049, z, 2.03, .435, 0x9fa6bc, 0xc3c9d8);
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = i * .115 + 6.83;
    a.panel(x, .59, 9.265, .025, .99, 0x33495a);
    a.panel(7.2, .67 + i * .131, 9.267, .81, .024, 0x374e67);
  }
  previewSign(ctx, "times_square_coordinate", "4 2   S T", [7.2, 1.652, 9.275], .76, .185);
  a.finish(ctx, "midtown_north_plaza");
}

const graphite = 0x2a2434;
