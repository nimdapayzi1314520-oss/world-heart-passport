/** Serializes our own nine venue meshes for Blender. No formal or external assets. */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Scene } from "@babylonjs/core/scene";
import { NINE_LEADS } from "../../client/src/v3/codex/NineLeads";
import { createNineRouteVenue } from "../../client/src/v4/NineRouteVenue";

const [, , output] = process.argv;
if (!output) throw new Error("Usage: node --import tsx scripts/route-models/export-greybox-source.ts <output JSON>");
const engine = new NullEngine();
try {
  const venues = NINE_LEADS.map(lead => {
    const scene = new Scene(engine);
    try {
      const v = createNineRouteVenue(scene,lead.id);
      const meshes = v.root.getChildMeshes().map(mesh => {
        const world=mesh.computeWorldMatrix(true);
        const p=mesh.getVerticesData(VertexBuffer.PositionKind);
        const normals=mesh.getVerticesData(VertexBuffer.NormalKind);
        const rawFaces=mesh.getIndices();
        if (!p || !normals || !rawFaces || !mesh.material) throw new Error(`Missing mesh data: ${mesh.name}`);
        const loc=(i:number)=>Vector3.FromArray(p,i*3);
        const vertices=Array.from({ length:p.length/3 },(_,i) => {
          const w=Vector3.TransformCoordinates(loc(i),world);
          return [w.x,-w.z,w.y].map(n=>Number(n.toFixed(5)));
        });
        const faces=[];
        for (let i=0; i<rawFaces.length; i+=3) {
          const [a,b,c]=[rawFaces[i],rawFaces[i+1],rawFaces[i+2]];
          const normal=Vector3.FromArray(normals,a*3).add(Vector3.FromArray(normals,b*3)).add(Vector3.FromArray(normals,c*3));
          const cross=Vector3.Cross(loc(b).subtract(loc(a)),loc(c).subtract(loc(a)));
          faces.push(Vector3.Dot(normal,cross)<0?[a,c,b]:[a,b,c]);
        }
        const material=mesh.material as StandardMaterial;
        return { name:mesh.name.split("/").slice(1).join("_"), vertices, faces, material:{id:material.name,color:material.diffuseColor.asArray(),emission:material.emissiveColor.asArray()} };
      });
      const result={ leadId:lead.id,city:v.city,title:v.title,subtitle:v.subtitle,spawn:v.spawn,bounds:v.bounds,checkpoints:v.points,obstacles:v.obstacles,meshes };
      v.dispose();return result;
    } finally { scene.dispose(); }
  });
  writeFileSync(resolve(output),JSON.stringify({ schema:"whp.greybox-models.v1", units:"meter", axes:"Blender Z up, -Y forward", venues }));
} finally { engine.dispose(); }
