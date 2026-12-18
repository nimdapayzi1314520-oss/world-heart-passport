import { NullEngine, Scene, SceneLoader, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import fs from "fs";
const base = process.env.HOME + "/workspace/world-heart-passport/day2-day3-optimized/pkg/scenes/";
const origBase = process.env.HOME + "/workspace/world-heart-passport/day2-day3-candidate/pkg/scenes/";
const EXPECT = {
  day2: { file:"nyc_day2_brooklyn_studio", anchors:{ANCHOR_spawn:[0,-4.1],ANCHOR_studio_editing_desk:[-2.7,1.9],ANCHOR_studio_schedule:[1.7,3.6],ANCHOR_studio_release_folder:[3.35,-0.5],ANCHOR_davis_workstation:[-2.0,2.25]} },
  day3: { file:"nyc_day3_screening_room", anchors:{ANCHOR_spawn:[0,-4.1],ANCHOR_screening_projection:[0,3.35],ANCHOR_screening_notes:[0,0.15],ANCHOR_screening_consent_file:[3.95,-2.2]} },
};
async function load(path, rh){
  const engine=new NullEngine(); const scene=new Scene(engine);
  scene.useRightHandedSystem=rh;
  const data="data:base64,"+fs.readFileSync(path).toString("base64");
  const res=await SceneLoader.ImportMeshAsync("", "", data, scene, null, ".glb");
  scene.createDefaultCameraOrLight?.(true,true,true);
  const nodes={}; for(const n of [...scene.transformNodes,...scene.meshes]) nodes[n.name]=n;
  const anchors={};
  for(const name of Object.keys(EXPECT.day2.anchors).concat(Object.keys(EXPECT.day3.anchors))){
    const n=nodes[name]; if(n){ const p=n.getAbsolutePosition(); anchors[name]=[+p.x.toFixed(3),+p.z.toFixed(3)]; }
  }
  const colliders=[];
  for(const n of scene.transformNodes){ if(n.name.startsWith("COLLIDER_")){ const ex=n.metadata?.gltf?.extras||{}; colliders.push({name:n.name,...ex}); } }
  let min=new Vector3(1e9,1e9,1e9),max=new Vector3(-1e9,-1e9,-1e9),tris=0;
  for(const m of scene.meshes){ m.computeWorldMatrix(true); const bb=m.getBoundingInfo().boundingBox;
    min=Vector3.Minimize(min,bb.minimumWorld); max=Vector3.Maximize(max,bb.maximumWorld);
    tris+=(m.getTotalIndices()/3)|0; }
  const out={meshes:scene.meshes.length,materials:scene.materials.length,triangles:tris,anchors,colliders,
    bbox:{min:[min.x,min.y,min.z].map(v=>+v.toFixed(2)),max:[max.x,max.y,max.z].map(v=>+v.toFixed(2))},
    rootExtras:nodes[Object.keys(nodes).find(k=>k.startsWith("NYC_Day"))]?.metadata?.gltf?.extras};
  engine.dispose(); return out;
}
function routeTest(colliders, from, targets){
  // grid A* 0.1m, bounds x[-5.7,5.7] z[-4.7,4.7], player radius 0.25
  const R=0.25, step=0.1, X0=-5.7,X1=5.7,Z0=-4.7,Z1=4.7;
  const W=Math.round((X1-X0)/step)+1,H=Math.round((Z1-Z0)/step)+1;
  const blocked=(x,z)=>colliders.some(c=>x>c.minX-R&&x<c.maxX+R&&z>c.minZ-R&&z<c.maxZ+R);
  const results={};
  for(const [name,t] of Object.entries(targets)){
    const si=Math.round((from[0]-X0)/step),sj=Math.round((from[1]-Z0)/step);
    const ti=Math.round((t[0]-X0)/step),tj=Math.round((t[1]-Z0)/step);
    const seen=new Set([si+","+sj]); const q=[[si,sj,0]]; let found=-1;
    while(q.length){ const [i,j,d]=q.shift(); if(i===ti&&j===tj){found=d;break;}
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){ const ni=i+di,nj=j+dj,k=ni+","+nj;
        if(ni<0||nj<0||ni>=W||nj>=H||seen.has(k))continue;
        const x=X0+ni*step,z=Z0+nj*step; if(blocked(x,z)&&!(ni===ti&&nj===tj))continue;
        seen.add(k); q.push([ni,nj,d+1]); } }
    results[name]={reachable:found>=0,path_m:found>=0?+(found*step).toFixed(1):null,anchor_inside_collider:blocked(t[0],t[1])&&colliders.some(c=>t[0]>c.minX&&t[0]<c.maxX&&t[1]>c.minZ&&t[1]<c.maxZ)};
  }
  return results;
}
const report={babylon:"9.22.2",engine:"NullEngine",tests:{}};
for(const [day,cfg] of Object.entries(EXPECT)){
  report.tests[day]={};
  const lh=await load(base+cfg.file+"_lh.glb",false);
  const rh=await load(base+cfg.file+"_rh.glb",true);
  const origLH=await load(origBase+cfg.file+".glb",false);
  for(const [label,r] of [["lh_in_left_handed",lh],["rh_in_right_handed",rh],["original_in_left_handed",origLH]]){
    const anchorCheck={};
    for(const [n,exp] of Object.entries(cfg.anchors)){
      const got=r.anchors[n]; anchorCheck[n]={expected:exp,got,match:!!got&&Math.abs(got[0]-exp[0])<0.01&&Math.abs(got[1]-exp[1])<0.01};
    }
    report.tests[day][label]={meshes:r.meshes,materials:r.materials,triangles:r.triangles,bbox:r.bbox,anchorCheck,
      allAnchorsMatch:Object.values(anchorCheck).every(a=>a.match),colliders:r.colliders};
  }
  // route test using LH colliders as runtime sees them (extras in authored space = greybox after loader? check)
  report.tests[day].route_from_spawn_lh=routeTest(lh.colliders,[0,-4.1],cfg.anchors);
  report.tests[day].collider_extras_lh=lh.colliders;
}
console.log(JSON.stringify(report,null,2));
fs.writeFileSync(process.env.HOME+"/workspace/world-heart-passport/day2-day3-optimized/pkg/babylon-9.22.2-lh-validation.json",JSON.stringify(report,null,2));
