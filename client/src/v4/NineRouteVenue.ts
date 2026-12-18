import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { getLead } from "../v3/codex/NineLeads";
import { EXPLORE_DATA } from "../v3/codex/WorldAtlas";
import { createLeadFigure } from "./LeadFigure";

export type RoutePosition = Readonly<{ x:number; z:number }>;
export type RouteBounds = Readonly<{ minX:number; maxX:number; minZ:number; maxZ:number }>;
export type RoutePoint = RoutePosition & Readonly<{id:string; title:string; detail:string}>;
type RouteDefinition = Readonly<{
  leadId:string; city:string; cityId:string; title:string; subtitle:string;
  spawn:RoutePosition; bounds:RouteBounds; points:readonly RoutePoint[];
}>;
export type NineRouteVenue = RouteDefinition & Readonly<{root:TransformNode; obstacles:readonly RouteBounds[]; dispose():void}>;

type Palette = readonly [floor:string, wall:string, surface:string, foliage:string, accent:string, light:string];
const PALETTES = {
  davis:["#535164","#784b51","#a87b58","#678074","#ead48d","#dbc3b3"],
  noah:["#597276","#38555a","#866b51","#49644e","#a2dfc1","#c4e7ea"],
  luca:["#a17f6d","#b16765","#ba905f","#6d7f60","#ffd57f","#ffe9b0"],
  minato:["#646276","#413c4e","#917659","#566b62","#ffa78d","#ffd8b1"],
  jaewon:["#474a64","#393c53","#4d5577","#41646a","#a9e9e3","#adb4ef"],
  elian:["#8a9191","#5a696e","#9b8569","#728a77","#f6c382","#ece2c4"],
  conor:["#747480","#524952","#9b725b","#557772","#f7bb82","#d0b0a4"],
  mikkel:["#889b9f","#607f84","#aa9278","#6f9b95","#faaf93","#d7f2ef"],
  alonso:["#987873","#6b4c56","#90664f","#496459","#ffd49b","#ffcaae"],
  singapore:["#43576a","#425571","#8a766b","#477b6c","#ffcc91","#cadce2"],
} satisfies Record<string,Palette>;
type LeadId = keyof typeof PALETTES;
const isLeadId = (id:string):id is LeadId => Object.hasOwn(PALETTES,id);
const zPoints = [
  {x:-3.05,z:-1.6}, {x:.1,z:2.0}, {x:3.06,z:-.3},
] as const;
const BOUNDS:RouteBounds={minX:-5.8,maxX:5.8,minZ:-5.1,maxZ:4.75};
const SPAWN:RoutePosition={x:0,z:-4.65};

export function nineRouteVenueDefinition(leadId:string): RouteDefinition | undefined {
  if(!isLeadId(leadId)) return;
  const lead=getLead(leadId);
  const city=EXPLORE_DATA[leadId];
  if(!city || (!lead && leadId!=="singapore") || city.places.length!==3) return;
  const points=city.places.map((place,i)=>({
    ...zPoints[i],id:`route_${leadId}_${i+1}`,title:place.name,detail:place.opening,
  }));
  return {leadId,city:city.city,cityId:lead?.cityId ?? "singapore_city",title:`${city.city} · ${lead?.localizedName ?? "汇合节点"}`,
    subtitle:"3D 开发灰盒 · 城市场景为可步行缩景、人物为开发代理，非正式美术",spawn:SPAWN,bounds:BOUNDS,points};
}

export function createNineRouteVenue(scene:Scene,leadId:string): NineRouteVenue {
  const definition=nineRouteVenueDefinition(leadId);
  if(!definition || !isLeadId(leadId)) throw new RangeError("此角色没有独立路线场景");
  const key=`nine-route-${leadId}`;
  const [floor,wall,surface,foliage,accent,lightHue]=PALETTES[leadId];
  const root=new TransformNode(key,scene);
  root.metadata={artStatus:"GREYBOX_PREVIEW",leadId,cityId:definition.cityId};
  const obstacles:RouteBounds[]=[];
  const materials:StandardMaterial[]=[];
  const lights:(HemisphericLight|PointLight)[]=[];
  const mat=(id:string,hex:string,glow=0)=>{
    const m=new StandardMaterial(`${key}/${id}`,scene);
    m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.06,.06,.06);
    if(glow)m.emissiveColor=m.diffuseColor.scale(glow);
    materials.push(m);return m;
  };
  const m={floor:mat("ground",floor),wall:mat("built-surface",wall),wood:mat("wood",surface),leaf:mat("leaf",foliage),
    accent:mat("marker-glow",accent,.43),paper:mat("paper","#dbc7ab"),iron:mat("hardware","#323345"),
    water:mat("water","#547881",.09),screen:mat("backlight","#526e96",.27),paint:mat("paint","#b16874"),tin:mat("tin","#9a999d")};
  const box=(id:string,x:number,y:number,z:number,w:number,h:number,d:number,style:StandardMaterial)=>{
    const o=MeshBuilder.CreateBox(`${key}/${id}`,{width:w,height:h,depth:d},scene);
    o.position.set(x,y+h/2,z);o.material=style;o.parent=root;o.isPickable=false;return o;
  };
  const cylinder=(id:string,x:number,y:number,z:number,w:number,h:number,style:StandardMaterial)=>{
    const o=MeshBuilder.CreateCylinder(`${key}/${id}`,{diameter:w,height:h,tessellation:10},scene);
    o.position.set(x,y+h/2,z);o.material=style;o.parent=root;o.isPickable=false;return o;
  };
  const block=(x:number,z:number,w:number,d:number)=>obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  const lamp=(id:string,x:number,y:number,z:number,range:number,intensity:number)=>{
    const p=new PointLight(`${key}/${id}`,new Vector3(x,y,z),scene);
    p.parent=root;p.diffuse=Color3.FromHexString(lightHue);p.specular=Color3.Black();p.range=range;p.intensity=intensity;lights.push(p);
  };
  const fill=new HemisphericLight(`${key}/fill`,new Vector3(-.18,1,-.25),scene);
  fill.parent=root;fill.diffuse=Color3.FromHexString(lightHue);fill.groundColor=Color3.FromHexString(wall);
  fill.specular=Color3.Black();fill.intensity=.72;lights.push(fill);
  box("walkable-plaza",0,-.16,-.17,12,.16,10.3,m.floor);
  // The three stops are route vignettes. The paths are not a geographic claim.
  for(let i=0;i<12;i++) box(`paving-seam-${i}`,0,.004,-4.64+i*.77,11.9,.012,.025,m.wood);
  const board=(id:string,x:number,z:number,w=1.2)=>{
    for(const dx of [-w*.42,w*.42]) box(`${id}-post-${dx}`,x+dx,0,z,.09,1.15,.10,m.iron);
    box(`${id}-frame`,x,1.08,z,w,.67,.12,m.wood);
    box(`${id}-paper`,x,1.16,z-.07,w*.81,.49,.028,m.paper);
    for(let i=0;i<3;i++)box(`${id}-line-${i}`,x-.06,1.24+i*.11,z-.091,w*.52-i*.083,.019,.010,m.wall);
    block(x,z,w,.26);
  };
  const bench=(id:string,x:number,z:number)=>{
    box(`${id}-seat`,x,.40,z,1.63,.1,.53,m.wood);
    for(const dx of [-.62,.62]) box(`${id}-leg-${dx}`,x+dx,0,z,.12,.40,.38,m.iron);
    box(`${id}-back`,x,.64,z+.24,1.63,.23,.10,m.wood);block(x,z,1.63,.58);
  };
  const table=(id:string,x:number,z:number,w:number,d:number,h=.84)=>{
    box(`${id}-top`,x,h,z,w,.10,d,m.wood);
    for(const dx of [-.42,.42]) for(const dz of [-.38,.38]) box(`${id}-leg-${dx}-${dz}`,x+w*dx,0,z+d*dz,.09,h,.09,m.iron);
    block(x,z,w,d);
  };
  const tree=(id:string,x:number,z:number,scale=1)=>{
    cylinder(`${id}-trunk`,x,0,z,.26*scale,2.12*scale,m.wood);block(x,z,.3*scale,.3*scale);
    for(let i=0;i<3;i++){
      const o=MeshBuilder.CreateSphere(`${key}/${id}-crown-${i}`,{diameter:(1.28+i*.15)*scale,segments:5},scene);
      o.position.set(x+(i-1)*.37, (1.92+i*.34)*scale,z+((i%2)-.5)*.38);
      o.material=m.leaf;o.parent=root;o.isPickable=false;
    }
  };
  const canopy=(id:string,x:number,z:number,w=2.9)=>{
    for(const dx of [-.46,.46])for(const dz of [-.36,.36]) box(`${id}-post-${dx}-${dz}`,x+w*dx,0,z+dz,.14,2.04,.13,m.wood);
    box(`${id}-roof`,x,2.03,z,w,.18,1.26,m.wall);
    for(let i=0;i<5;i++) box(`${id}-edge-${i}`,x+(.2*i-.4)*w,2.02,z-.67,.26,.075,.09,m.accent);
    block(x,z,w,.96);
  };
  const rangeline=(id:string,fromX:number,toX:number,z:number)=>{
    for(let i=0;i<=6;i++)box(`${id}-post-${i}`,fromX+(toX-fromX)*i/6,0,z,.095,.87,.11,m.iron);
    box(`${id}-bar`,(fromX+toX)/2,.8,z,toX-fromX,.075,.10,m.iron);
    block((fromX+toX)/2,z,toX-fromX,.18);
  };
  const ripples=(id:string,z:number)=>{
    box(`${id}-canal`,0,-.31,z,26,.09,7.2,m.water);
    for(let i=0;i<14;i++)box(`${id}-ripple-${i}`,-11+(i*3.1)%22,-.214,z-3.1+i*.47,.74+(i%4)*.44,.013,.056,m.tin);
  };
  const showcase=(id:string,x:number,z:number,w:number)=>{
    box(`${id}-plinth`,x,0,z,w,.84,.89,m.wall);
    box(`${id}-case`,x,.85,z,w,.14,.90,m.tin);
    block(x,z,w,.90);
  };
  const facade=(id:string,x:number,z:number,w:number)=>{
    box(`${id}-wall`,x,0,z,w,3.24,.16,m.wall);block(x,z,w,.34);
    for(let i=0;i<3;i++) {
      const wx=x-w/3+i*w/3;
      box(`${id}-window-${i}`,wx,1.45,z-.09,.54,1.10,.042,m.screen);
      box(`${id}-window-sill-${i}`,wx,1.38,z-.12,.63,.09,.13,m.wood);
    }
  };

  switch(leadId){
    case "singapore": {
      // A development blockout for the restored Singapore locations.
      // The canopy, market and waterfront each have a separate walking approach.
      cylinder("garden-tree-trunk",-4.8,0,-1.85,.45,2.45,m.wood);
      block(-4.8,-1.85,.48,.48);
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;
        const x=-4.8+Math.cos(angle)*.68,z=-1.85+Math.sin(angle)*.68;
        const branch=box(`garden-canopy-${i}`,x,2.36,z,.95,.08,.12,m.leaf);
        branch.rotation.y=-angle;
        cylinder(`garden-light-${i}`,x,2.38,z,.12,.16,m.accent);
      }
      box("garden-overhead-walk",-4.35,2.54,-1.85,2.5,.12,.85,m.wood);
      for(const x of [-.95,0,.95]) {
        box(`food-stall-counter-${x}`,x,0,3.60,.76,.84,.70,m.wood);
        box(`food-stall-sign-${x}`,x,1.9,3.92,.76,.30,.11,m.accent);
        for(let i=0;i<2;i++)cylinder(`food-bowl-${x}-${i}`,x-.19+i*.35,.85,3.55,.20,.10,m.paper);
      }
      box("food-stall-roof",0,2.25,3.75,3.3,.16,1.25,m.wall);
      block(0,3.65,3.35,.85);
      ripples("singapore-water",8.20);
      rangeline("waterfront-safety-rail",-5.70,5.70,4.62);
      for(let i=0;i<4;i++)box(`boardwalk-plank-${i}`,4.6,.015,-1.11+i*.52,1.65,.07,.49,m.wood);
      bench("waterfront-bench",4.63,1.0);
      lamp("garden-evening",-4.8,2.2,-1.85,7,.58);
      lamp("market-evening",0,2.4,3.0,8,.70);
      break;
    }
    case "davis": {
      for(const x of [-3.89,-4.43])box(`highline-railline-${x}`,x,.015,-1.66,.065,.085,3.9,m.iron);
      for(let i=0;i<9;i++)box(`highline-sleeper-${i}`,-4.18,.009,-3.38+i*.41,1.15,.075,.14,m.wood);
      tree("highline-leaves",-5.08,-2.76,.90);
      facade("dumbo-brick",0,4.54,7.1);
      table("bookstore-stories",0,3.15,2.5,1.05);
      for(let i=0;i<8;i++)box(`bookstore-volume-${i}`,-.92+i*.251,.94,3.23,.14,.16+(i%3)*.08,.42,i%2?m.paper:m.paint);
      box("foodcart-chassis",4.62,0,-.3,1.43,1.08,1.93,m.tin);
      box("foodcart-window",3.887,1.08,-.30,.08,.80,1.52,m.screen);
      box("foodcart-awning",4.25,1.91,-.3,2.07,.17,2.05,m.wall);
      block(4.62,-.3,1.43,1.93);lamp("bookstore-warmth",0,2.45,2.6,8,.60);
      break;
    }
    case "noah": {
      canopy("seawall-rain-shelter",-4.63,-1.63,1.73);
      ripples("rainwater",8.18);rangeline("forest-walk-rail",-5.8,5.8,4.52);
      for(let i=0;i<8;i++)box(`wet-boardwalk-board-${i}`,0,.012,1.10+i*.33,2.7,.045,.3,m.wood);
      for(const [i,x,z] of [[0,-2.14,3.38],[1,2.14,3.60],[2,-4.23,3.46],[3,4.72,2.88]])tree(`cedar-${i}`,x,z,1.06);
      table("granville-produce",4.60,-.29,1.52,1.85);
      for(let i=0;i<7;i++)cylinder(`granville-fruit-${i}`,4.46+(i%2)*.24,.94,-.95+i*.21,.18,.16,i%3?m.leaf:m.accent);
      lamp("market-light",4.32,2.0,-.14,7,.57);
      break;
    }
    case "luca": {
      for(let i=0;i<6;i++)box(`santa-teresa-painted-step-${i}`,-4.54,i*.15,-2.92+i*.52,1.61,.16,.55,[m.paint,m.wood,m.accent,m.leaf][i%4]);
      block(-4.54,-1.62,1.65,3.18);
      facade("courtyard-home",0,4.56,7.5);
      for(let i=0;i<7;i++) {
        box(`courtyard-laundry-${i}`,-2.10+i*.69,2.18,4.41,.42,.56,.045,i%3?m.paper:m.paint);
        cylinder(`rehearsal-drum-${i}`,-1.2+(i%4)*.8,0,3.17+Math.floor(i/4)*.53,.44,.40+i%3*.10,i%2?m.wood:m.paint);
      }
      block(0,3.55,2.9,1.15);
      canopy("dawn-coconut-awning",4.44,-.30,1.91);
      for(let i=0;i<4;i++)cylinder(`dawn-coconut-${i}`,3.93+i*.29,.83,-.34,.22,.24,m.leaf);
      box("coconut-stall-counter",4.42,0,-.31,1.38,.84,.70,m.wood);
      lamp("courtyard-warm",.12,3.0,2.89,8,.59);
      break;
    }
    case "minato": {
      box("kissaten-counter",-4.57,0,-1.64,1.4,.91,2.2,m.wood);block(-4.57,-1.64,1.42,2.2);
      for(let i=0;i<4;i++)cylinder(`kissaten-cup-${i}`,-4.58,.91,-2.28+i*.44,.22,.16,m.paper);
      ripples("sumida-evening",8.13);rangeline("sumida-rail",-5.78,5.78,4.62);
      box("sumida-bridge-beam",0,1.2,6.04,12,.22,.46,m.iron);
      for(let i=0;i<7;i++)box(`sumida-lantern-${i}`,-4.8+i*1.6,1.46,5.78,.18,.24,.16,m.accent);
      showcase("mask-repair-case",4.54,-.27,1.58);
      for(let i=0;i<3;i++){
        const o=MeshBuilder.CreateSphere(`${key}/paper-mask-${i}`,{diameter:.43,segments:8},scene);
        o.scaling.set(.67,.93,.39);o.position.set(4.0+i*.55,1.20,-.28);o.material=m.paper;o.parent=root;o.isPickable=false;
      }
      lamp("repair-shop-glow",4.14,2.05,-.41,7,.75);
      break;
    }
    case "jaewon": {
      table("hangang-convenience-terrace",-4.56,-1.64,1.4,1.73);
      for(let i=0;i<4;i++)cylinder(`hangang-noodle-cup-${i}`,-4.77+i*.15,.94,-2.19+i*.35,.19,.23,m.paper);
      facade("basement-arcade",0,4.51,8.2);
      for(let i=0;i<4;i++){
        const x=-1.8+i*1.24;
        box(`arcade-cabinet-${i}`,x,0,3.4,.9,1.70,.86,m.iron);
        box(`arcade-panel-${i}`,x,.80,2.939,.71,.61,.052,i%2?m.screen:m.paint);
        box(`arcade-controls-${i}`,x,.70,2.87,.78,.10,.23,m.wood);
        cylinder(`arcade-control-button-${i}`,x+.23,.806,2.83,.09,.053,m.accent);
      }
      block(0,3.35,4.67,1.17);
      showcase("book-alley-folding-rack",4.63,-.31,1.46);
      for(let i=0;i<8;i++)box(`book-alley-books-${i}`,4.08+i*.156,.99,-.32,.115,.28+(i%3)*.10,.37,i%3?m.paper:m.paint);
      lamp("arcade-sign-glow",.1,2.48,3,8,.77);
      break;
    }
    case "elian": {
      ripples("geneva-lake",8.11);rangeline("lake-rim",-5.78,5.78,4.57);
      for(let i=0;i<7;i++)cylinder(`old-dock-piling-${i}`,-5.0+i*.37,0,-2.46+i*.18,.17,.62,m.wood);
      block(-4.62,-1.65,1.72,2.12);
      for(const x of [-1.35,1.35])box(`tram-rail-${x}`,x,.01,3.52,.067,.085,2.1,m.iron);
      box("yellow-tram-body",0,.39,4.18,2.55,1.64,.77,m.accent);
      for(let i=0;i<4;i++)box(`tram-window-${i}`,-.87+i*.57,1.08,3.76,.43,.63,.04,m.screen);
      block(0,4.15,2.6,.89);
      table("parts-market",4.55,-.30,1.46,1.72);
      for(let i=0;i<9;i++)cylinder(`brass-rings-${i}`,4.11+(i%3)*.34,.95,-.91+Math.floor(i/3)*.56,.15+i*.018,.045,m.accent);
      lamp("parts-soft-light",4.08,2.1,-.24,7,.58);
      break;
    }
    case "conor": {
      ripples("dublin-canal",8.2);rangeline("dublin-canal-rim",-5.7,5.7,4.58);
      bench("grand-canal-bench",-4.5,-1.62);
      facade("record-shop",0,4.55,4.65);
      table("used-records-bin",0,3.11,2.84,1.10);
      for(let i=0;i<10;i++){
        const x=-1.164+i*.254;
        const disc=cylinder(`record-sleeve-${i}`,x,1.01,3.12,.28,.037,i%2?m.iron:m.paint);disc.rotation.z=.5*Math.PI;
      }
      canopy("bread-market-tent",4.48,-.32,1.9);
      box("bread-counter",4.5,0,-.31,1.31,.92,.68,m.wood);
      for(let i=0;i<4;i++)cylinder(`soda-bread-${i}`,4.03+i*.31,.91,-.31,.26,.18,m.accent);
      lamp("record-shop-warmth",0,2.38,2.81,7,.64);
      break;
    }
    case "mikkel": {
      for(let i=0;i<4;i++)box(`harbour-public-step-${i}`,-4.64,i*.125,-2.55+i*.54,1.63,.13,.56,m.wood);
      block(-4.64,-1.66,1.63,2.6);
      facade("design-library",0,4.54,6.94);
      showcase("failed-plans-display",0,3.28,2.96);
      for(let i=0;i<6;i++){
        box(`library-plan-${i}`,-1.06+i*.41,1.0,3.22,.29,.017,.51,m.paper);
        box(`library-redline-${i}`,-1.06+i*.41,1.018,3.16,.23,.008,.035,m.paint);
      }
      table("bakery-rack",4.60,-.31,1.52,1.74);
      for(let i=0;i<7;i++) {
        const x=4.25+(i%2)*.49,z=-.93+i*.2;
        cylinder(`cinnamon-bun-${i}`,x,.94,z,.29+(i%3)*.022,.14,m.wood);
        cylinder(`cinnamon-bun-icing-${i}`,x,1.071,z,.14,.018,m.paper);
      }
      lamp("library-paper-light",0,2.48,2.81,8,.60);
      break;
    }
    case "alonso": {
      facade("gothic-quarter-wall",-4.76,-1.56,1.72);
      block(-4.76,-1.56,1.72,.33);
      for(let i=0;i<4;i++)box(`gothic-laundry-${i}`,-5.4+i*.40,2.66,-1.48,.28,.38,.04,i%2?m.paper:m.paint);
      facade("montjuic-theatre-back",0,4.54,6.72);
      for(let i=0;i<5;i++)box(`theatre-service-step-${i}`,0,i*.10,3.0+i*.31,2.82,.11,.35,m.wood);
      block(0,3.63,2.85,1.70);
      box("theatre-side-programme",-.74,.34,3.96,.31,.022,.41,m.paper);
      canopy("street-flower-shade",4.48,-.3,1.90);
      box("flower-stall",4.47,0,-.29,1.43,.88,.72,m.wood);
      for(let i=0;i<6;i++){
        const x=4.02+(i%3)*.42,z=-.52+Math.floor(i/3)*.45;
        cylinder(`flower-vase-${i}`,x,.88,z,.18,.28,m.tin);
        cylinder(`flower-stem-${i}`,x,1.13,z,.043,.37+(i%3)*.07,m.leaf);
        cylinder(`flower-petal-${i}`,x,1.46+(i%3)*.07,z,.18,.094,i%2?m.paint:m.accent);
      }
      lamp("backstage-door-glow",.10,2.49,2.74,8,.60);
      break;
    }
  }
  // 本城男主开发代理站在偶遇地点旁（新加坡汇合城放 Davis 汇合场位置）；
  // 程序化几何、DEV_PROXY_LEAD 标记，非正式蒙皮。碰撞块防穿人。
  {
    const cityData = EXPLORE_DATA[leadId];
    const encounterIndex = cityData.places.findIndex(place => place.encounterId);
    const anchor = definition.points[encounterIndex >= 0 ? encounterIndex : 2];
    const figureLeadId = leadId === "singapore" ? "davis" : leadId;
    const fx = anchor.x + (anchor.x > 0 ? -0.95 : 0.95);
    const fz = anchor.z + 0.55;
    if (createLeadFigure(scene, root, figureLeadId, fx, fz)) block(fx, fz, 0.55, 0.55);
  }
  for(const anchor of definition.points){
    const ring=MeshBuilder.CreateTorus(`${key}/${anchor.id}/ring`,{diameter:.58,thickness:.055,tessellation:24},scene);
    ring.position.set(anchor.x,.077,anchor.z);ring.material=m.accent;ring.isPickable=false;ring.parent=root;
    cylinder(`${anchor.id}/dot`,anchor.x,.051,anchor.z,.12,.028,m.accent);
  }
  const meshes=root.getChildMeshes();
  for(const l of lights)l.includedOnlyMeshes=meshes;
  let disposed=false;
  return {...definition,root,obstacles,dispose(){
    if(disposed)return;disposed=true;
    lights.forEach(l=>l.dispose());root.dispose();materials.forEach(x=>x.dispose());
  }};
}
