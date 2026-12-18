import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { getLead } from "../codex/NineLeads";

const DESIGN = {
  // height, shoulder width, coat length, skin, hair, outerwear, undershirt, trousers, silhouette, prop
  davis: [1.86,.45,.50,"#D4A580","#3C2928","#314358","#D5D3C1","#364452","choppy","camera"],
  noah: [1.91,.51,.59,"#D6A782","#AD8055","#506E51","#B09B73","#454F4B","wind","hood"],
  luca: [1.76,.40,.38,"#A56A48","#262028","#D77C35","#FAD999","#415176","curl","print"],
  minato: [1.79,.40,.56,"#CFA284","#27262B","#2C384D","#9FAFB4","#343840","sweep","wrap"],
  jaewon: [1.74,.41,.46,"#E0B89E","#87644B","#5967A0","#CAD7E1","#373E53","fringe","track"],
  elian: [1.81,.42,.56,"#D5B39B","#52515F","#344354","#485568","#303843","cropped","watch"],
  conor: [1.80,.41,.51,"#DDA887","#9F533C","#68764E","#C8A888","#4A4142","curl","cardigan"],
  mikkel: [1.93,.42,.69,"#E1BA9C","#C3A875","#67777B","#A9B3AB","#3D4550","cropped","glasses"],
  alonso: [1.84,.43,.44,"#B88563","#2D2626","#873F48","#C2A786","#393039","sweep","ring"],
} as const;
type CandidateId = keyof typeof DESIGN;
export interface NineLeadCandidateMetadata {
  leadId: CandidateId;
  name: string;
  status: "DEV_PREVIEW_NOT_FORMAL";
  heightMeters: number;
  wardrobeMarker: string;
  rig: "none";
}

export function createNineLeadCandidate(scene: Scene, leadId: string) {
  const lead = getLead(leadId);
  if (!lead || !Object.prototype.hasOwnProperty.call(DESIGN, leadId)) throw new Error("Unknown candidate lead: " + leadId);
  const id = leadId as CandidateId;
  const [h, w, coat, skinHex, hairHex, jacket, shirt, trousers, hairStyle, prop] = DESIGN[id];
  const root = new TransformNode(`DEV_NineLead_${id}`, scene);
  const metadata: NineLeadCandidateMetadata = {
    leadId: id, name: lead.localizedName, status:"DEV_PREVIEW_NOT_FORMAL", heightMeters:h, wardrobeMarker:prop, rig:"none",
  };
  root.metadata = metadata;
  const mats: StandardMaterial[] = [];
  const mat = (name: string, hex: string) => {
    const m = new StandardMaterial(`${root.name}_${name}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(.09,.09,.09);
    mats.push(m);
    return m;
  };
  const skin = mat("skin", skinHex), hair = mat("hair", hairHex), top = mat("coat", jacket);
  const lining = mat("lining", shirt), pants = mat("trousers", trousers);
  const boots = mat("shoes", "#33313B"), accent = mat("hardware", "#BCC2CD");
  const make = (name: string, m: StandardMaterial, x: number,y: number,z: number, sx: number,sy: number,sz: number, round = false) => {
    const mesh = round
      ? MeshBuilder.CreateSphere(name, { segments: 6, diameterX:sx,diameterY:sy,diameterZ:sz }, scene)
      : MeshBuilder.CreateBox(name, { width:sx,height:sy,depth:sz }, scene);
    mesh.parent = root;
    mesh.material = m;
    mesh.position.set(x,y,z);
    mesh.isPickable = false;
    return mesh;
  };
  const shoulder = h - .30, hip = shoulder - .47;
  for (const d of [-1,1]) {
    make("shoe",boots,d*w*.26,.065,.05,.126,.125,.25);
    make("leg",pants,d*w*.25,(hip+.10)*.5,0,w*.31,hip-.10,.185);
    const upper = make("upperSleeve",top,d*(w*.5+.015),shoulder-.12,0,.114,.327,.145,true);
    upper.rotation.z = d*.17;
    const cuff = make("lowerSleeve",prop==="print"?skin:top,d*(w*.62+.02),shoulder-.335,.009,.085,.28,.098,true);
    cuff.rotation.z = d*.045;
    make("hand",skin,d*(w*.64+.018),shoulder-.48,.025,.081,.12,.077,true);
  }
  make("jacketBody",top,0,shoulder-coat*.47,0,w*.88,coat,.28,true);
  make("undershirt",lining,0,shoulder-coat*.36,.115,w*.43,coat*.68,.07,true);
  make("neck",skin,0,shoulder+.045,0,.12,.16,.13,true);
  make("head",skin,0,h-.134,.015,.212,.253,.187,true);
  make("hairCap",hair,0,h-.073,-.031,.225,.145,.218,true);
  const tuftCount = hairStyle === "curl" ? 7 : hairStyle === "cropped" ? 1 : 4;
  for (let i=0;i<tuftCount;i++) {
    const x = tuftCount === 1 ? 0 : -.075 + .15*i/(tuftCount-1);
    const tuft = make("hairDetail",hair,x,h-.044-(hairStyle==="fringe"?.038:0),.052,.058,.072,.104,true);
    tuft.rotation.z = hairStyle==="sweep" ? -.65 : i%2 ? -.27 : .31;
  }
  for (const d of [-1,1]) {
    make("ear",skin,d*.105,h-.14,.004,.036,.064,.043,true);
    make("eye",hair,d*.043,h-.128,.102,.023,.013,.010,true);
  }
  make("nose",skin,0,h-.152,.11,.04,.053,.042,true);
  switch (prop) {
    case "camera": {
      const strap=make("cameraStrap",boots,-.045,shoulder-.19,.157,.025,.37,.019);
      strap.rotation.z=-.52;
      make("camera",boots,.032,shoulder-.35,.17,.13,.078,.08);
      make("lens",accent,.032,shoulder-.35,.22,.065,.053,.028,true);
      break;
    }
    case "hood": make("hood",top,0,shoulder+.027,-.071,.245,.19,.195,true); break;
    case "print":
      for (let i=0;i<6;i++) make("print",lining,(i%3-1)*.061,shoulder-.15-Math.floor(i/3)*.09,.145,.028,.035,.015,true);
      break;
    case "wrap": {
      const sash=make("lapel",lining,0,shoulder-.19,.153,.046,.34,.02);
      sash.rotation.z=-.46;
      break;
    }
    case "track":
      for (const d of [-1,1]) make("trackStripe",lining,d*.154,shoulder-.2,.101,.022,.29,.028);
      break;
    case "watch": make("watch",accent,-w*.64-.02,shoulder-.413,.072,.051,.031,.025); break;
    case "cardigan":
      for (let i=0;i<4;i++) make("button",accent,.036,shoulder-.116-i*.067,.153,.019,.023,.014,true);
      break;
    case "glasses":
      for (const d of [-1,1]) {
        for (const y of [-.020,.020]) make("lensLine",boots,d*.044,h-.124+y,.115,.065,.007,.008);
        for (const x of [-.032,.032]) make("lensRim",boots,d*.044+x,h-.124,.115,.007,.04,.008);
      }
      make("bridge",boots,0,h-.118,.12,.027,.008,.008);
      break;
    case "ring": make("ring",accent,w*.64+.013,shoulder-.492,.067,.036,.012,.015,true); break;
  }
  let disposed = false;
  return { root, metadata, dispose() {
    if (disposed) return;
    disposed = true;
    root.dispose(false, false);
    for (const m of mats) m.dispose();
  }};
}
