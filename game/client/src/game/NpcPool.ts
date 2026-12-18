/** M3.0：Times Square开发NPC采用固定对象池与距离裁剪；正式NPC GLB替换后仍复用同一生命周期。 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { NpcSpawnDefinition } from "./scenes/SceneManifest";

type PooledNpc = { root: TransformNode; origin: Vector3; cullDistance: number };
export class NpcPool {
  private readonly entries: PooledNpc[] = [];
  private readonly materials: StandardMaterial[] = [];
  constructor(private readonly scene: Scene, parent: TransformNode, spawns: NpcSpawnDefinition[]) {
    const makeMaterial = (name: string, color: string) => { const item = new StandardMaterial(name, scene); item.diffuseColor = Color3.FromHexString(color); item.specularColor = new Color3(0.04, 0.04, 0.04); this.materials.push(item); return item; };
    const coats = [makeMaterial("dev_proxy_npc_navy", "#334856"), makeMaterial("dev_proxy_npc_burgundy", "#5A333A"), makeMaterial("dev_proxy_npc_graphite", "#444A50")];
    const skin = makeMaterial("dev_proxy_npc_skin", "#A87864");
    const trousers = makeMaterial("dev_proxy_npc_trousers", "#242C35");
    spawns.filter((spawn) => spawn.id !== "davis").forEach((spawn, index) => {
      const root = new TransformNode(`npc_pool_${spawn.id}_${index}`, scene);
      root.parent = parent;
      root.position.set(spawn.position.x, spawn.position.y, spawn.position.z);
      root.metadata = { assetStatus: "DEV_PROXY_NPC", pool: true, formalSlot: "assets/3d/characters/npc_archetypes.glb" };
      const body = MeshBuilder.CreateCylinder(`npc_body_${spawn.id}_${index}`, { height: .78, diameterTop: .32, diameterBottom: .44, tessellation: 10 }, scene);
      body.position.y = 1.12;
      body.material = coats[index % coats.length];
      body.parent = root;
      const head = MeshBuilder.CreateSphere(`npc_head_${spawn.id}_${index}`, { diameter: .34, segments: 10 }, scene);
      head.position.y = 1.7;
      head.material = skin;
      head.parent = root;
      [-.12, .12].forEach((x, legIndex) => {
        const leg = MeshBuilder.CreateCylinder(`npc_leg_${spawn.id}_${index}_${legIndex}`, { height: .72, diameter: .14, tessellation: 8 }, scene);
        leg.position.set(x, .4, 0);
        leg.material = trousers;
        leg.parent = root;
      });
      this.entries.push({ root, origin: root.position.clone(), cullDistance: spawn.cullDistance ?? 18 });
    });
  }
  update(playerPosition: Vector3): void { this.entries.forEach((entry) => { const distance = Vector3.Distance(entry.origin, playerPosition); entry.root.setEnabled(distance <= entry.cullDistance); }); }
  dispose(): void { this.entries.forEach((entry) => entry.root.dispose(false, true)); this.entries.length = 0; this.materials.forEach((material) => material.dispose(true, true)); this.materials.length = 0; }
  get activeCount(): number { return this.entries.filter((entry) => entry.root.isEnabled()).length; }
}
