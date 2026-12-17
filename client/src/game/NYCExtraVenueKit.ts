import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { nycPreviewPoints } from "./NYCPreviewProgress";
import type { NYCPreviewBounds, NYCPreviewPoint, NYCPreviewVenue } from "./NYCPreviewVenues";

export type NYCExtraVenueVariant = "waterfront" | "park" | "diner" | "studio" | "transit";
type Three<T> = readonly [T,T,T];
export type NYCExtraVenueConfig = Readonly<{
  variant?: NYCExtraVenueVariant;
  title?: string;
  subtitle?: string;
  points?: Three<Readonly<{ id: string; title: string; detail: string }>>;
  accent?: string;
}>;

const DATA = {
  waterfront: { title: "哈德逊河岸 · 旧码头", subtitle: "开发灰盒 · 冲突后的余波", points: [
    { x:-2.7,z:1.0,title:"退到栏杆以内",detail:"风把今天最后几张传单往河里推。你们把器材包放在栏杆内侧，谁也没去摸拉链。" },
    { x:2.55,z:-0.9,title:"长椅上的空位",detail:"湿漉漉的长椅另一端还空着。话题并没有过去，但现在没人需要替谁把沉默剪掉。" },
    { x:0,z:3.25,title:"褪色渡轮牌",detail:"渡轮还有一班。排程上写着每一站的时间，没写两个人必须同时离开。" },
  ]},
  park: { title: "中央公园 · 湖边步道", subtitle: "开发灰盒 · 没有镜头的一小时", points: [
    { x:-2.35,z:-1.45,title:"分岔路口",detail:"两条路都通向水边。取景框放久了，总以为只能留一个角度；今天绕远一点也没人计时。" },
    { x:0.05,z:3.15,title:"湖边缺口",detail:"水里的树影被风打散。没有谁喊重来，也没什么非得留在相册里。" },
    { x:2.35,z:0.8,title:"树荫长椅",detail:"这里刚好坐得下两个人和一只合着的相机包。你们没有讨论下一条素材。" },
  ]},
  diner: { title: "切尔西 · 24小时餐馆", subtitle: "开发灰盒 · 截止日期和坏脾气", points: [
    { x:-3.15,z:1.15,title:"暖灯下的吧台",detail:"咖啡上面的白汽还没散。一张写着交片时间的便签被压在杯底，墨水开始糊开。" },
    { x:2.25,z:0.1,title:"两人卡座",detail:"餐具摆好了，手机还亮着。你先把它移到空椅那边，给两个人留出说话的桌面。" },
    { x:0,z:3.2,title:"停在深夜的时钟",detail:"秒针一格一格往前走。可以把工作带到餐桌上，也可以承认它已经占掉一个晚上。" },
  ]},
  studio: { title: "纽约 · 制作工作间", subtitle: "开发灰盒 · 工作间布局", points: [
    { x:-2.7,z:1.20,title:"剪辑机位",detail:"一张暂停的未署名画面还留在屏上。" },
    { x:2.9,z:3.06,title:"工作墙前",detail:"工作流在白板上列成两栏，决定并不是在同一时间做出的。" },
    { x:2.3,z:-1.4,title:"资料归档桌",detail:"资料夹并排放着，还可以分清哪些是记录、哪些是草稿。" },
  ]},
  transit: { title: "纽约 · 候车通道", subtitle: "开发灰盒 · 公共通道布局", points: [
    { x:-2.3,z:1.3,title:"信息牌",detail:"通道上有一面高高的牌子，把下一步留给还在等待的人。" },
    { x:2.6,z:-1.05,title:"候车区边缘",detail:"穿行的人暂时散开，给别人留出一块站着的地方。" },
    { x:0,z:3.24,title:"通向下一段的入口",detail:"通道尽头的灯还亮着。" },
  ]},
} satisfies Record<NYCExtraVenueVariant,{title:string;subtitle:string;points:Three<Omit<NYCPreviewPoint,"id">>}>;
const DEFAULT_VARIANT: Record<number, NYCExtraVenueVariant> = {4:"waterfront",5:"park",6:"diner"};
const colors = {
  waterfront: { floor:"#715c50", base:"#3a3d51", rail:"#414750", scene:"#3b6480", light:"#ffcd91", accent:"#ffd292", note:"#cabd9a" },
  park: { floor:"#b3a885", base:"#687e53", rail:"#6a543d", scene:"#536c69", light:"#fff2c7", accent:"#dcebb0", note:"#8b5e45" },
  diner: { floor:"#715e5f", base:"#754457", rail:"#3e3b44", scene:"#50637d", light:"#ffc38f", accent:"#ffce9b", note:"#e3cfac" },
  studio: { floor:"#5a594e", base:"#746a5b", rail:"#55483c", scene:"#39576a", light:"#ffdfad", accent:"#f6d69c", note:"#917354" },
  transit: { floor:"#5d6970", base:"#444552", rail:"#343b47", scene:"#55788a", light:"#b5d8fb", accent:"#aaf2d5", note:"#8b7664" },
} satisfies Record<NYCExtraVenueVariant,Record<string,string>>;
const BOUNDS: NYCPreviewBounds = {minX:-5.7,maxX:5.7,minZ:-4.65,maxZ:4.65};

export function createNYCExtraVenue(scene: Scene, day: number, config: NYCExtraVenueConfig = {}): NYCPreviewVenue {
  if (!Number.isInteger(day) || day < 4 || day > 30) throw new RangeError("NYC extra venue day outside 4–30");
  const variant = config.variant ?? DEFAULT_VARIANT[day];
  if (!variant) throw new RangeError(`Day ${day} requires a venue variant`);
  const permittedIds = nycPreviewPoints(day);
  const pointIds = config.points?.map(point=>point.id) ?? permittedIds;
  if (!pointIds || new Set(pointIds).size !== 3 || pointIds.some(id=>!permittedIds.includes(id))) throw new Error("A venue requires three unique stable investigation IDs");
  const d = DATA[variant];
  const p = colors[variant];
  const key = `nyc-extra-${day}-${variant}`;
  const root = new TransformNode(key, scene);
  root.metadata = { artStatus:"GREYBOX_PREVIEW", day, variant };
  const materials: StandardMaterial[] = [];
  const obstacles: NYCPreviewBounds[] = [];
  const lights: (HemisphericLight|PointLight)[] = [];
  const mat = (id:string,hex:string,glow=0) => {
    const m=new StandardMaterial(`${key}/${id}`,scene);
    m.diffuseColor=Color3.FromHexString(hex);
    m.specularColor=new Color3(.07,.07,.07);
    if (glow) m.emissiveColor=m.diffuseColor.scale(glow);
    materials.push(m);
    return m;
  };
  const M={floor:mat("floor",p.floor),base:mat("base",p.base),rail:mat("rail",p.rail),scene:mat("scenery",p.scene,.05),
    accent:mat("accent",config.accent ?? p.accent,.44),note:mat("note",p.note),iron:mat("iron","#34343c"),water:mat("water","#416f8a",.10),
    highlight:mat("water-reflect","#698f9e",.13),green:mat("foliage","#678a51"),lightGreen:mat("foliage-light","#93a05e"),
    paper:mat("paper","#e5d8b9"),floorAlt:mat("floor-alt",variant==="diner"?"#8e7672":"#846953"),glass:mat("window","#4c6689",.27)};
  const box=(id:string,x:number,y:number,z:number,w:number,h:number,depth:number,m:StandardMaterial) => {
    const mesh=MeshBuilder.CreateBox(`${key}/${id}`,{width:w,height:h,depth},scene);
    mesh.position.set(x,y+h/2,z);mesh.parent=root;mesh.material=m;mesh.isPickable=false;return mesh;
  };
  const cyl=(id:string,x:number,y:number,z:number,diameter:number,h:number,m:StandardMaterial) => {
    const mesh=MeshBuilder.CreateCylinder(`${key}/${id}`,{diameter,height:h,tessellation:10},scene);
    mesh.position.set(x,y+h/2,z);mesh.parent=root;mesh.material=m;mesh.isPickable=false;return mesh;
  };
  const block=(x:number,z:number,w:number,depth:number)=>obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-depth/2,maxZ:z+depth/2});
  const lamp=(id:string,x:number,y:number,z:number,range:number,intensity:number)=>{
    const light=new PointLight(`${key}/${id}`,new Vector3(x,y,z),scene);
    light.parent=root;light.diffuse=Color3.FromHexString(p.light);light.specular=Color3.Black();light.range=range;light.intensity=intensity;lights.push(light);
  };
  const fill=new HemisphericLight(`${key}/fill`,new Vector3(0,1,-.3),scene);
  fill.parent=root;fill.diffuse=Color3.FromHexString(variant==="waterfront"?"#bac8de":variant==="park"?"#fff5d8":"#ded3c8");
  fill.groundColor=Color3.FromHexString(p.rail);fill.specular=Color3.Black();fill.intensity=variant==="park"?.72:.50;
  lights.push(fill);
  box("walkable-base",0,-.16,0,12,.16,10,M.floor);

  const bench=(id:string,x:number,z:number)=>{
    box(`${id}-seat`,x,.40,z,1.75,.11,.58,M.floorAlt);
    for(const dx of [-.65,.65]) box(`${id}-leg-${dx}`,x+dx,.01,z,.13,.39,.46,M.iron);
    for(let i=0;i<2;i++) box(`${id}-back-${i}`,x,.65+i*.16,z+.28,1.75,.10,.09,M.floorAlt);
    block(x,z,1.78,.65);
  };

  if (variant === "waterfront") {
    for(let i=0;i<22;i++) box(`deck-plank-${i}`,0,-.004,-4.84+i*.45,11.94,.014,.425,i%5===2?M.floorAlt:M.floor);
    box("river",0,-.39,15,36,.11,21,M.water);
    for(let i=0;i<19;i++) box(`tide-reflection-${i}`,-13.5+(i*7.3)%27,-.275,5.44+i*.73,1.38+(i%4)*.68,.013,.052,M.highlight);
    for(let i=0;i<17;i++) {
      const x=-20+i*2.4;
      box(`opposite-bank-${i}`,x,-.27,22.2+i%4,.88+i%3*.39,.62+(i*5%9)*.43,.8,M.scene);
      if(i%3===0) box(`opposite-window-${i}`,x,.45+(i*5%9)*.23,21.74+i%4,.56,.08,.02,M.accent);
    }
    for(const x of [-5.5,-3.9,-1.65,1.65,3.9,5.5]) {
      cyl(`pier-post-${x}`,x,-.1,4.7,.28,1.27,M.rail);
      box(`pier-cap-${x}`,x,1.17,4.7,.33,.035,.33,M.note);
    }
    box("pier-rail-left",-3.56,.87,4.7,3.87,.11,.14,M.rail);
    box("pier-rail-right",3.56,.87,4.7,3.87,.11,.14,M.rail);
    box("ferry-caution-bar",0,.68,4.83,3.06,.16,.11,M.accent);
    box("landing-rail",-5.64,.88,2.35,.12,.13,4.8,M.iron);
    for(const z of [.25,2.33,4.47]) cyl(`side-post-${z}`,-5.64,0,z,.16,1.12,M.iron);
    bench("river-bench",3.95,-.9);
    box("ferry-noticeframe",0,1.15,4.62,1.20,.68,.15,M.rail);
    box("ferry-noticepaper",0,1.21,4.52,1.05,.54,.04,M.paper);
    for(let i=0;i<4;i++) box(`ferry-line-${i}`,-.06,1.31+i*.09,4.49,.76-i*.072,.021,.01,M.iron);
    for(const [x,z] of [[-4.62,2.93],[4.64,3.64],[-4.63,-2.8]]) {
      cyl(`pier-lightpole-${x}-${z}`,x,0,z,.12,2.84,M.iron);
      box(`pier-lightshade-${x}-${z}`,x,2.76,z,.28,.15,.28,M.accent);
      block(x,z,.24,.24);lamp(`pier-warm-${x}-${z}`,x,2.72,z,6,.52);
    }
  } else if (variant === "park") {
    for(const [x,z] of [[-4.2,-2.3],[-4.3,1.7],[4.2,-2.6],[4.66,1.4],[-3.55,4.11],[3.45,4.17]]) {
      box(`grass-bed-${x}-${z}`,x,0,z,2.25,.07,2.35,M.base);
      cyl(`tree-trunk-${x}-${z}`,x,.07,z,.31,2.16,M.rail);
      block(x,z,.48,.48);
      for(let i=0;i<3;i++){
        const leaf=MeshBuilder.CreateSphere(`${key}/canopy-${x}-${z}-${i}`,{diameter:1.65+i*.18,segments:5},scene);
        leaf.position.set(x+(i-1)*.45,2.10+i*.28,z+((i%2)-.5)*.6);
        leaf.parent=root;leaf.material=i%2?M.lightGreen:M.green;leaf.isPickable=false;
      }
    }
    box("lake",0,-.3,14,30,.07,19,M.water);
    for(let i=0;i<18;i++) box(`lake-drift-${i}`,-12+(i*3.3)%24,-.224,5.63+i*.51,1+(i%5)*.57,.01,.038,M.highlight);
    for(let i=0;i<7;i++) box(`path-edge-stone-${i}`,-4.2+i*1.4,.01,4.55,.92,.20,.38,M.rail);
    box("lakeside-stop",.1,0,4.12,3.3,.034,1.17,M.floorAlt);
    bench("shade-bench",3.46,.8);
    for(let i=0;i<7;i++) {
      const b=box(`path-stone-${i}`,-2.5+i*.16,0,-3.2+i*.43,1.1,.02,.14,M.floorAlt);
      b.rotation.y=.47;
    }
    for(const [x,z] of [[-2.86,-.94],[4.96,-.4]]) {
      cyl(`path-signpost-${x}`,x,0,z,.10,1.58,M.rail);block(x,z,.24,.24);
      box(`path-signboard-${x}`,x,1.24,z,.57,.29,.11,M.rail);
      box(`path-signmark-${x}`,x,1.34,z-.066,.37,.045,.022,M.accent);
    }
  } else if (variant === "diner") {
    box("rear-wall",0,0,4.92,11.98,3.0,.16,M.base);
    for(const x of [-5.93,5.93]){
      box(`side-wall-${x}`,x,0,1.92,.14,2.63,5.97,M.base);
      box(`side-skirt-${x}`,x,0,-2.9,.14,.22,3.96,M.rail);
    }
    for(let i=0;i<12;i++) for(let j=0;j<10;j++) if ((i+j)%2===0) box(`checker-${i}-${j}`,-5.5+i,.001,-4.5+j,.98,.012,.98,M.floorAlt);
    for(let i=0;i<4;i++) {
      box(`rear-window-${i}`,-4.0+i*2.7,1.13,4.811,2.1,1.46,.05,M.glass);
      box(`rear-windowbar-${i}`,-4.0+i*2.7,1.13,4.76,.075,1.46,.08,M.iron);
    }
    box("counter-block",-4.55,0,1.09,1.22,.91,4.12,M.base);
    box("counter-top",-4.55,.91,1.09,1.35,.10,4.28,M.note);
    block(-4.55,1.09,1.35,4.28);
    for(let i=0;i<3;i++){
      const x=-4.70+i*.13,z=0.75+i*.85;
      cyl(`counter-cup-${i}`,x,1.01,z,.16,.16,M.paper);
      cyl(`counter-coffee-${i}`,x,1.16,z,.12,.014,M.rail);
      box(`counter-saucer-${i}`,x,1.012,z,.28,.017,.24,M.paper);
    }
    for(const z of [0.05,2.72]){
      box(`booth-table-${z}`,4.19,.68,z,1.21,.10,.83,M.note);
      box(`booth-leg-${z}`,4.19,0,z,.14,.68,.19,M.iron);
      for(const dz of [-.69,.69]){
        box(`booth-seat-${z}-${dz}`,4.19,0,z+dz,1.63,.41,.45,M.base);
        box(`booth-back-${z}-${dz}`,4.19,.41,z+dz*1.15,1.63,.56,.11,M.base);
      }
      block(4.19,z,1.65,1.8);
    }
    const clock=cyl("late-clock",0,2.24,4.754,.48,.09,M.paper);clock.rotation.x=Math.PI*.5;
    box("clock-hand-hour",-.055,2.275,4.69,.11,.026,.025,M.iron);
    box("clock-hand-min",0,2.28,4.69,.026,.17,.025,M.iron);
    for(const [i,z] of [[0,-1.05],[1,.98],[2,3.64]]){
      box(`diner-pendant-${i}`,.8,2.4,z,.48,.17,.48,M.accent);
      lamp(`diner-warm-${i}`,.8,2.30,z,5,.59);
    }
  }
  if (variant === "studio") {
    box("edit-back-wall",0,0,4.91,11.9,3.2,.17,M.base);
    box("worktable",-3.38,.79,2.76,2.98,.14,1.20,M.note);block(-3.38,2.76,2.98,1.20);
    for(const x of [-4.66,-2.17]) for(const z of [2.26,3.25]) box(`worktable-leg-${x}-${z}`,x,0,z,.08,.79,.09,M.iron);
    for(const x of [-4.10,-2.64]) {
      box(`studio-display-body-${x}`,x,1.13,2.98,1.17,.81,.12,M.iron);
      box(`studio-display-face-${x}`,x,1.22,2.909,1.01,.62,.023,M.glass);
      box(`studio-display-wave-${x}`,x,1.41,2.884,.72,.035,.022,M.accent);
      box(`studio-display-stand-${x}`,x,.93,3.0,.14,.26,.13,M.iron);
    }
    box("tool-drawer",-4.69,0,4.25,2.0,.64,1.02,M.rail);block(-4.69,4.25,2.0,1.02);
    box("studio-plan-board",2.86,1.17,4.75,3.24,1.74,.12,M.rail);
    box("studio-plan-paper",2.86,1.24,4.66,3.09,1.60,.034,M.paper);
    for(let i=0;i<3;i++) for(let j=0;j<4;j++) {
      if(j===3&&i===2) continue;
      box(`studio-plan-card-${i}-${j}`,1.76+j*.72,1.48+i*.38,4.627,.55,.24,.025,(i+j)%3===0?M.accent:M.note);
    }
    box("studio-archive-shelf",4.03,0,-1.39,1.84,1.06,1.26,M.rail);block(4.03,-1.39,1.84,1.26);
    for(let i=0;i<5;i++) box(`studio-archive-folder-${i}`,3.45+i*.29,1.06,-1.46,.18,.31,.69,i%2?M.note:M.paper);
    box("studio-floor-tape",.73,.007,-.49,.057,.022,7.1,M.accent);
    lamp("key-light",1.31,2.87,3.24,8,.81);
    lamp("archive-light",3.83,2.57,-1.02,6,.60);
  } else if (variant === "transit") {
    box("tunnel-back",0,0,4.94,12,3.32,.11,M.base);
    box("tunnel-infill",0,.04,4.84,3.49,2.66,.03,M.iron);
    for(const x of [-2.02,2.02]){
      box(`tunnel-jamb-${x}`,x,0,4.82,.48,2.98,.13,M.scene);
      box(`tunnel-light-${x}`,x,1.65,4.736,.26,.73,.027,M.accent);
    }
    box("tunnel-lintel",0,2.7,4.78,4.49,.34,.23,M.scene);
    box("wayfinding-frame",-3.35,1.23,2.57,2.31,.95,.19,M.iron);
    box("wayfinding-display",-3.35,1.33,2.457,2.10,.72,.045,M.glass);
    for(let i=0;i<4;i++) box(`wayfinding-row-${i}`,-3.38,1.42+i*.147,2.417,1.62-i*.14,.032,.022,i===1?M.accent:M.paper);
    for(const x of [-4.29,-2.39]) box(`wayfinding-post-${x}`,x,0,2.61,.13,1.23,.12,M.iron);
    block(-3.35,2.57,2.35,.32);
    bench("transit-bench",3.91,-1.05);
    for(const x of [-5.12,5.12]) for(const z of [-1.0,2.92]){
      box(`concourse-column-${x}-${z}`,x,0,z,.48,2.98,.47,M.scene);
      box(`concourse-band-${x}-${z}`,x,1.03,z,.50,.18,.49,M.accent);
      block(x,z,.5,.49);
    }
    for(const x of [-1.25,1.25]) for(let i=0;i<8;i++) box(`floor-guide-${x}-${i}`,x,.01,-3.94+i*.79,.08,.027,.48,M.accent);
    lamp("cool-wayfinding",-3.31,2.79,1.0,8,.67);
    lamp("tunnel-end",0,2.78,3.76,8,.73);
  }
  const points = d.points.map((point,i)=>({...point,...config.points?.[i],id:pointIds[i]}));
  for(const point of points){
    const ring=MeshBuilder.CreateTorus(`${key}/${point.id}/ground-ring`,{diameter:.54,thickness:.056,tessellation:24},scene);
    ring.position.set(point.x,.065,point.z);ring.parent=root;ring.material=M.accent;ring.isPickable=false;
    cyl(`${point.id}/ground-dot`,point.x,.035,point.z,.11,.025,M.accent);
  }
  const meshes=root.getChildMeshes();
  lights.forEach(light=>{light.includedOnlyMeshes=meshes;});
  let disposed=false;
  return {root,bounds:BOUNDS,spawn:{x:0,z:-4.1},obstacles,points,title:config.title??d.title,subtitle:config.subtitle??d.subtitle,
    dispose:()=>{
      if(disposed)return;disposed=true;
      lights.forEach(light=>light.dispose());root.dispose();materials.forEach(m=>m.dispose());
    }};
}
