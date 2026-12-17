import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { afterEach, describe, expect, it } from "vitest";
import { createNYCExtraVenue, type NYCExtraVenueConfig } from "../src/game/NYCExtraVenueKit";
import { nycPreviewPoints } from "../src/game/NYCPreviewProgress";
import type { NYCPreviewVenue } from "../src/game/NYCPreviewVenues";

let engine: NullEngine | null = null;
afterEach(() => { engine?.dispose(); engine = null; });
const scene = () => new Scene(engine = new NullEngine());

function reachableAnchors(v: NYCPreviewVenue) {
  const step = .1, padding = .32;
  const origin = [Math.round(v.spawn.x/step), Math.round(v.spawn.z/step)];
  const open = [origin];
  const keys = new Set([origin.join(":")]);
  for (let i=0;i<open.length;i++) for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const ix=open[i][0]+dx, iz=open[i][1]+dz, x=ix*step, z=iz*step;
    if (x<v.bounds.minX+padding || x>v.bounds.maxX-padding || z<v.bounds.minZ+padding || z>v.bounds.maxZ-padding ||
        v.obstacles.some(b=>x>b.minX-padding && x<b.maxX+padding && z>b.minZ-padding && z<b.maxZ+padding)) continue;
    const k=`${ix}:${iz}`;
    if (!keys.has(k)) {keys.add(k);open.push([ix,iz]);}
  }
  return v.points.filter(p=>open.some(([x,z])=>Math.hypot(x*step-p.x,z*step-p.z)<.4)).map(p=>p.id);
}

type MatrixCase = { day: number; config?: NYCExtraVenueConfig; part: string };
describe("纽约开发场景组件", () => {
  it.each<MatrixCase>([
    {day:4,part:"pier-post"}, {day:5,part:"canopy"}, {day:6,part:"booth-table"},
    {day:16,config:{variant:"studio"},part:"studio-display-body"},
    {day:13,config:{variant:"transit"},part:"tunnel-jamb"},
  ])("Day $day 投入真实场景几何，调查点可达，卸载没有漏光漏网格", ({day,config,part}) => {
    const s = scene();
    const v = createNYCExtraVenue(s,day,config);
    expect(v.root.metadata.artStatus).toBe("GREYBOX_PREVIEW");
    expect(v.root.getChildMeshes().some(m=>m.name.includes(part))).toBe(true);
    expect(v.points.map(p=>p.id)).toEqual(nycPreviewPoints(day));
    expect(reachableAnchors(v)).toEqual(nycPreviewPoints(day));
    expect(s.lights.every(l=>l.includedOnlyMeshes.length===v.root.getChildMeshes().length)).toBe(true);
    for (const {id} of v.points) {
      expect(v.root.getChildMeshes().some(m=>m.name.endsWith(`/${id}/ground-ring`))).toBe(true);
    }
    v.dispose();v.dispose();
    expect([s.meshes.length,s.lights.length,s.materials.length,s.transformNodes.length]).toEqual([0,0,0,0]);
  });
  it("允许重用原型但是使用当日真实标题、调查记录和点位标识", () => {
    const v = createNYCExtraVenue(scene(),8,{
      variant:"park",title:"高线公园 · 西侧步道",subtitle:"开发灰盒 · 高线公园的空白",
      points:[{id:"nyc_8_1",title:"旧铁轨",detail:"轨道仍在脚下。"}, {id:"nyc_8_2",title:"河面",detail:"从这里看得见河面。"}, {id:"nyc_8_3",title:"等一个人",detail:"暂时没人打断。"}],
    });
    expect(v.title).toBe("高线公园 · 西侧步道");
    expect(v.points[0]).toMatchObject({ id:"nyc_8_1",title:"旧铁轨",detail:"轨道仍在脚下。",x:-2.35});
    v.dispose();
  });
  it("拒绝跨日调查标识和未指定布局的章节", () => {
    const s = scene();
    expect(()=>createNYCExtraVenue(s,7)).toThrow(/requires a venue variant/);
    expect(()=>createNYCExtraVenue(s,4,{points:[{id:"nyc_5_1",title:"错",detail:"错"},{id:"nyc_4_2",title:"甲",detail:"甲"},{id:"nyc_4_3",title:"乙",detail:"乙"}]})).toThrow(/stable investigation IDs/);
    expect(s.meshes).toHaveLength(0);
  });
});
