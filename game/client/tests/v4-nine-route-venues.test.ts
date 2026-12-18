import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { afterEach, describe, expect, it } from "vitest";
import { NINE_LEADS } from "../src/v3/codex/NineLeads";
import { EXPLORE_DATA } from "../src/v3/codex/WorldAtlas";
import { createNineRouteVenue, nineRouteVenueDefinition, type NineRouteVenue } from "../src/v4/NineRouteVenue";

let engine: NullEngine | null = null;
afterEach(() => { engine?.dispose();engine=null; });
function walk(v:NineRouteVenue) {
  const scale=10,r=.31;
  const initial=[Math.round(v.spawn.x*scale),Math.round(v.spawn.z*scale)];
  const q=[initial], visited=new Set([initial.join(",")]);
  for(let i=0;i<q.length;i++)for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]) {
    const ix=q[i][0]+dx,iz=q[i][1]+dz,x=ix/scale,z=iz/scale,k=`${ix},${iz}`;
    if(visited.has(k)||x<v.bounds.minX+r||x>v.bounds.maxX-r||z<v.bounds.minZ+r||z>v.bounds.maxZ-r ||
       v.obstacles.some(b=>x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r))continue;
    visited.add(k);q.push([ix,iz]);
  }
  return v.points.filter(a=>q.some(([x,z])=>Math.hypot(a.x-x/scale,a.z-z/scale)<.4));
}

describe("九人城市场景",()=>{
  it.each(NINE_LEADS)("为 $id 构建走得通的三站、匹配旧版地点且释放 Babylon 资源",lead=>{
    const scene=new Scene(engine=new NullEngine());
    const v=createNineRouteVenue(scene,lead.id);
    expect(v).toMatchObject({leadId:lead.id,city:lead.city,cityId:lead.cityId});
    expect(v.root.metadata.artStatus).toBe("GREYBOX_PREVIEW");
    expect(v.obstacles.length).toBeGreaterThanOrEqual(2);
    expect(v.root.getChildMeshes().length).toBeGreaterThan(26);
    expect(v.points.map(p=>p.title)).toEqual(EXPLORE_DATA[lead.id].places.map(p=>p.name));
    expect(v.points.map(p=>p.id)).toEqual([1,2,3].map(n=>`route_${lead.id}_${n}`));
    expect(walk(v).map(p=>p.id)).toEqual(v.points.map(p=>p.id));
    expect(scene.lights.every(l=>l.includedOnlyMeshes.length>26)).toBe(true);
    v.dispose();v.dispose();
    expect([scene.meshes.length,scene.lights.length,scene.materials.length,scene.transformNodes.length]).toEqual([0,0,0,0]);
  });
  it("九位套景都各有独立的命名几何；未知路线上不制造资料",()=>{
    expect(nineRouteVenueDefinition("solo")).toBeUndefined();
    const scene=new Scene(engine=new NullEngine());
    expect(()=>createNineRouteVenue(scene,"not-a-lead")).toThrow();
    const signatures=new Set(NINE_LEADS.map(l=>{
      const v=createNineRouteVenue(scene,l.id);
      const signature=v.root.getChildMeshes().map(m=>m.name.replace(`nine-route-${l.id}/`,"").replaceAll(l.id,"LEAD")).join("|");
      v.dispose();return signature;
    }));
    expect(signatures.size).toBe(9);
  });
});
