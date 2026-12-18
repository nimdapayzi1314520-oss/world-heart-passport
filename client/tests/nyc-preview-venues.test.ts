import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { afterEach, describe, expect, it } from "vitest";
import { createNYCPreviewVenue, type NYCPreviewVenue } from "../src/game/NYCPreviewVenues";

let engine: NullEngine | null = null;
afterEach(() => { engine?.dispose(); engine = null; });

function walkableCells(v: NYCPreviewVenue) {
  const step = .1;
  const padding = .28;
  const origin = {x:Math.round(v.spawn.x/step), z:Math.round(v.spawn.z/step)};
  const open = [[origin.x,origin.z]];
  const keys = new Set([`${origin.x}:${origin.z}`]);
  for (let i=0; i<open.length; i++) {
    const [cx,cz] = open[i];
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const ix=cx+dx, iz=cz+dz, x=ix*step, z=iz*step;
      if (x<v.bounds.minX+padding || x>v.bounds.maxX-padding || z<v.bounds.minZ+padding || z>v.bounds.maxZ-padding ||
        v.obstacles.some(b=> x>b.minX-padding && x<b.maxX+padding && z>b.minZ-padding && z<b.maxZ+padding)) continue;
      const k=`${ix}:${iz}`;
      if (!keys.has(k)) { keys.add(k); open.push([ix,iz]); }
    }
  }
  return open.map(([x,z])=>({x:x*step,z:z*step}));
}

describe("纽约两间开发灰盒", () => {
  it.each([2,3] as const)("Day %i 的三个观察点具有 Babylon 网格、可步行抵达并能完整清理", day => {
    engine = new NullEngine();
    const scene = new Scene(engine);
    const before = {meshes:scene.meshes.length, lights:scene.lights.length, materials:scene.materials.length, transforms:scene.transformNodes.length};
    const venue = createNYCPreviewVenue(scene, day);
    expect(venue.root.metadata.artStatus).toBe("GREYBOX_PREVIEW");
    expect(venue.root.getChildMeshes().length).toBeGreaterThan(30);
    expect(new Set(venue.points.map(p=>p.id)).size).toBe(3);
    expect(scene.lights.every(l => l.includedOnlyMeshes.length > 30)).toBe(true);
    const cells = walkableCells(venue);
    for (const p of venue.points) {
      expect(venue.root.getChildMeshes().some(m=>m.name.endsWith(`/${p.id}/ground-ring`))).toBe(true);
      expect(cells.some(c => Math.hypot(c.x-p.x,c.z-p.z)<.55)).toBe(true);
    }
    venue.dispose();
    venue.dispose();
    expect({meshes:scene.meshes.length, lights:scene.lights.length, materials:scene.materials.length, transforms:scene.transformNodes.length}).toEqual(before);
  });
});
