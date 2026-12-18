import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

type ChapterDecor = "wharf" | "lakeside" | "diner" | "apartment" | "highline" | "boardwalk" | "square" |
  "laundry" | "screening" | "subway" | "lawn" | "rooftop" | "studio" | "festival" | "corridor";
const DECORATION: Readonly<Record<number, ChapterDecor>> = {
  4:"wharf",5:"lakeside",6:"diner",7:"apartment",8:"highline",9:"boardwalk",10:"square",
  11:"laundry",12:"screening",13:"subway",14:"lawn",15:"rooftop",16:"studio",17:"square",18:"apartment",
  19:"studio",20:"wharf",21:"studio",22:"diner",23:"laundry",24:"screening",
  25:"wharf",26:"festival",27:"corridor",28:"studio",29:"wharf",30:"wharf",
};

/** Original developer set pieces. They sit beyond the navigable line and never alter collision or formal acceptance. */
export function dressNYCChapter(scene: Scene, root: TransformNode, day: number): () => void {
  const kind = DECORATION[day];
  if (!kind) return () => undefined;
  const key = `nyc-decor-${day}`;
  const material = (name: string, hex: string, light=.04) => {
    const m = new StandardMaterial(`${key}:${name}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(light);
    m.specularColor = new Color3(.08,.08,.08);
    return m;
  };
  const iron = material("iron","#33384B");
  const brass = material("brass",day >= 22 ? "#E3AC71" : "#D8B087",.35);
  const blue = material("blue",day === 30 ? "#83BAC1" : "#376982",.24);
  const cream = material("cream","#D8CFB6",.11);
  const berry = material("berry",day === 10 ? "#D4608E" : "#8C3E56",.28);

  const box = (name: string,x: number,y: number,z: number,w: number,h: number,d: number,m: StandardMaterial) => {
    const mesh = MeshBuilder.CreateBox(`${key}:${name}`,{width:w,height:h,depth:d},scene);
    mesh.position.set(x,y,z); mesh.material=m;mesh.parent=root;mesh.isPickable=false;
    return mesh;
  };
  const ring = (name: string,x:number,y:number,z:number,w:number,m:StandardMaterial) => {
    const mesh=MeshBuilder.CreateTorus(`${key}:${name}`,{diameter:w,thickness:w*.08,tessellation:16},scene);
    mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);mesh.material=m;mesh.parent=root;mesh.isPickable=false;
  };

  if (kind === "wharf") {
    const z = day >= 29 ? 8.8 : 10;
    box("ferry hull",1.9,.02,z,6.3,.55,1.15,iron);box("ferry deck",1.7,.67,z,4.45,.78,.89,cream);
    box("ferry stack",3.1,1.43,z,.31,.78,.33,blue);
    for(let n=0;n<5;n++) box("deck windows",-0.1+n*.78,.74,z-.46,.38,.25,.028,blue);
    for (const side of [-1,1]) {box("channel lantern",side*4.8,1.35,5.2,.18,.20,.18,brass);box("lantern stake",side*4.8,.58,5.26,.11,1.2,.11,iron);}
  } else if (kind === "lakeside" || kind === "lawn" || kind === "highline") {
    for(let n=0;n<4;n++) box("green terraced railing",-4.4+n*2.9,1.30,6.75,.1,1.3,.1,iron);
    box("ridge handrail",0,1.9,6.75,9.4,.10,.1,iron);
    if(kind === "highline") for(const x of [-.65,.65]) box("restored rail",x,.04,6.9,.11,.11,5,iron);
    if(kind === "lakeside") box("lake landing",0,.02,7.4,2.9,.08,2.4,blue);
    if(kind === "lawn") for(const x of [-2.4,1.5]) box("folded picnic mat",x,.42,5.5,1.26,.12,.49,berry);
  } else if (kind === "boardwalk") {
    ring("boardwalk wheel",0,4.45,9.2,6.9,brass);
    for(let n=0;n<8;n++) {const a=n*Math.PI/4;box(`cabin-${n}`,3.4*Math.sin(a),4.45+3.4*Math.cos(a),9.1,.6,.58,.32,n%2?berry:blue);}
    for (const dir of [-1,1]) box("wheel legs",dir*1.2,2.3,9.22,.25,4.5,.38,iron).rotation.z=-dir*.38;
  } else if (kind === "square" || kind === "rooftop") {
    for (let n=0;n<6;n++) {
      const x=-7.1+n*2.85, h=2.5+(n*37+day)%6*.64;
      box("midtown tower",x,h*.5,9+n%2,2.1,h,1.4,iron);
      for(let y=1.1;y<h-.2;y+=.58) box("tower windows",x,y,8.26+n%2,1.6,.17,.04,n%2?blue:brass);
      if(kind==="square") box("marquee",x,h-.8,8.18+n%2,1.31,.48,.07,n%2?berry:blue);
    }
  } else if(kind === "laundry") {
    for(let n=0;n<4;n++) {const x=-3.62+n*2.32;box("back-wall washer",x,.78,4.98,1.77,1.5,.43,cream);
      ring("drum bezel",x,.87,4.74,.88,iron);const drum=MeshBuilder.CreateDisc(`${key}:drum`,{radius:.37,tessellation:18,sideOrientation:2},scene);
      drum.position.set(x,.87,4.736);drum.material=blue;drum.parent=root;drum.isPickable=false;
      box("washer display",x+.40,1.34,4.74,.45,.13,.03,blue);}
  } else if(kind === "subway" || kind === "corridor") {
    for(const x of [-3.8,0,3.8]) {box("door casing",x,1.32,5.14,1.78,2.61,.21,iron);
      box("glass inset",x,1.5,5,1.44,1.48,.05,kind==="subway"?blue:cream);
      box("indicator",x,2.92,5.05,.98,.12,.15,brass);}
  } else if(kind === "screening" || kind === "festival") {
    box("screen frame",0,2.32,5.17,6.8,2.34,.20,iron);box("screen",0,2.34,4.993,6.35,2.01,.045,cream);
    for(const x of [-3.60,3.6]) box("theater curtain",x,2.13,5.07,.51,3.25,.31,berry);
  } else {
    const materialByRoom = kind==="diner"?berry:kind==="apartment"?cream:blue;
    for(const x of [-3.6,0,3.6]) {box("interior framed glass",x,1.94,5.06,1.97,1.32,.15,iron);
      box("interior tint",x,1.96,4.96,1.72,1.10,.05,materialByRoom);}
  }
  // Unused archetype palette entries are not seen by the renderer and otherwise have no mesh owner.
  return () => [iron,brass,blue,cream,berry].forEach(material => material.dispose());
}
