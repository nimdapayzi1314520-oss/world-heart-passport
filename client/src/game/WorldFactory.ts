/** M2.1：WorldFactory只提供可替换DEV_PROXY原语；不再包含任何Day 1作者化场景或阶段分支。 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
// Vite 的开发按需加载不会自动注册 StandardMaterial 的默认着色器；显式注册以避免回退到 HTML 路径而出现黑屏。
import "@babylonjs/core/Shaders/default.vertex";
import "@babylonjs/core/Shaders/default.fragment";

type Point = [number, number, number];
export type DevProxyContext = {
  material(name: string, color: string, emissive?: string): StandardMaterial;
  textured(name: string, url: string, emissive?: boolean, flipVertical?: boolean): StandardMaterial;
  box(name: string, position: Point, dimensions: Point, material: StandardMaterial, parent?: TransformNode): Mesh;
  ground(name: string, width: number, height: number, material: StandardMaterial): Mesh;
  plane(name: string, position: Point, width: number, height: number, material: StandardMaterial, rotation?: Point, parent?: TransformNode): Mesh;
  sphere(name: string, position: Point, diameter: number, material: StandardMaterial, parent?: TransformNode): Mesh;
  cylinder(name: string, position: Point, height: number, diameter: number, material: StandardMaterial, parent?: TransformNode, rotation?: Point): Mesh;
  torus(name: string, position: Point, diameter: number, thickness: number, material: StandardMaterial, rotation?: Point, parent?: TransformNode): Mesh;
  node(name: string, position: Point): TransformNode;
  streetLamp(x: number, z: number): void;
  dispose(): void;
};

export const createDevProxyContext = (scene: Scene, root: TransformNode): DevProxyContext => {
  const ownedMaterials = new Set<StandardMaterial>();
  const material = (name: string, color: string, emissive?: string) => { const mat = new StandardMaterial(name, scene); ownedMaterials.add(mat); mat.diffuseColor = Color3.FromHexString(color); mat.specularColor = new Color3(.06, .06, .07); if (emissive) mat.emissiveColor = Color3.FromHexString(emissive); return mat; };
  const textured = (name: string, url: string, emissive = false, flipVertical = false) => { const mat = new StandardMaterial(name, scene); ownedMaterials.add(mat); const texture = new Texture(url, scene, true, false); if (flipVertical) { texture.vScale = -1; texture.vOffset = 1; } mat.diffuseTexture = texture; if (emissive) { mat.emissiveTexture = texture; mat.emissiveColor = Color3.White(); mat.disableLighting = true; mat.backFaceCulling = false; } mat.specularColor = new Color3(.03, .03, .03); return mat; };
  const box = (name: string, position: Point, dimensions: Point, mat: StandardMaterial, parent = root) => { const mesh = MeshBuilder.CreateBox(name, { width: dimensions[0], height: dimensions[1], depth: dimensions[2] }, scene); mesh.position.set(...position); mesh.material = mat; mesh.parent = parent; return mesh; };
  const ground = (name: string, width: number, height: number, mat: StandardMaterial) => { const mesh = MeshBuilder.CreateGround(name, { width, height, subdivisions: 2 }, scene); mesh.material = mat; mesh.parent = root; return mesh; };
  const plane = (name: string, position: Point, width: number, height: number, mat: StandardMaterial, rotation?: Point, parent = root) => { const mesh = MeshBuilder.CreatePlane(name, { width, height, sideOrientation: 2 }, scene); mesh.position.set(...position); if (rotation) mesh.rotation.set(...rotation); mesh.material = mat; mesh.parent = parent; return mesh; };
  const sphere = (name: string, position: Point, diameter: number, mat: StandardMaterial, parent = root) => { const mesh = MeshBuilder.CreateSphere(name, { diameter, segments: 12 }, scene); mesh.position.set(...position); mesh.material = mat; mesh.parent = parent; return mesh; };
  const cylinder = (name: string, position: Point, height: number, diameter: number, mat: StandardMaterial, parent = root, rotation?: Point) => { const mesh = MeshBuilder.CreateCylinder(name, { height, diameter, tessellation: 10 }, scene); mesh.position.set(...position); if (rotation) mesh.rotation.set(...rotation); mesh.material = mat; mesh.parent = parent; return mesh; };
  const torus = (name: string, position: Point, diameter: number, thickness: number, mat: StandardMaterial, rotation?: Point, parent = root) => { const mesh = MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 24 }, scene); mesh.position.set(...position); if (rotation) mesh.rotation.set(...rotation); mesh.material = mat; mesh.parent = parent; return mesh; };
  const node = (name: string, position: Point) => { const item = new TransformNode(name, scene); item.position.set(...position); item.parent = root; return item; };
  const streetLamp = (x: number, z: number) => { const metal = material(`lamp_metal_${x}_${z}`, "#23303C"); const glow = material(`lamp_glow_${x}_${z}`, "#C8A46B", "#D8B271"); cylinder(`lamp_post_${x}_${z}`, [x, 2.1, z], 4.2, .12, metal); sphere(`lamp_light_${x}_${z}`, [x, 4.1, z], .3, glow); };
  const dispose = () => { ownedMaterials.forEach((mat) => mat.dispose(true, true)); ownedMaterials.clear(); };
  return { material, textured, box, ground, plane, sphere, cylinder, torus, node, streetLamp, dispose };
};
