/** 创角页独立实时预览：与实际进入纽约后使用的同一 AvatarDescriptor / PlayerController 保持一致。 */
import { dayOnePreview } from "./DayOnePreview";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Scene } from "@babylonjs/core/scene";
import type { AvatarDescriptor } from "./AvatarDescriptor";
import { createBabylonCanvasResizeCoordinator, type BabylonCanvasResizeCoordinator } from "./BabylonCanvasResize";
import { PlayerController } from "./PlayerController";
import { PlayerAssetTemplateManager } from "./PlayerAssetTemplate";
import { createTravelerShadow } from "./TravelerShadow";

export class AvatarPreview {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly studio = dayOnePreview();
  private portrait = false;
  private female = false;
  private readonly canvasResize: BabylonCanvasResizeCoordinator;
  private readonly playerTemplates = new PlayerAssetTemplateManager();
  private traveler: PlayerController | null = null;
  private readonly onAssetState?: (state: "loading" | "ready" | "fallback") => void;

  constructor(canvas: HTMLCanvasElement, avatar: AvatarDescriptor, onAssetState?: (state: "loading" | "ready" | "fallback") => void) {
    this.onAssetState = onAssetState;
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, antialias: true });
    this.canvasResize = createBabylonCanvasResizeCoordinator(canvas, this.engine);
    this.scene = new Scene(this.engine);
    this.scene.clearColor = Color4.FromHexString("#07121DDD");
    const camera = new ArcRotateCamera("creator_preview_camera", -Math.PI / 2.65, 1.25, 2.55, new Vector3(0, 1.04, 0), this.scene);
    this.camera = camera;
    camera.lowerRadiusLimit = camera.upperRadiusLimit = 2.55;
    camera.lowerBetaLimit = 0.95;
    camera.upperBetaLimit = 1.4;
    camera.attachControl(canvas, true);
    const ambient = new HemisphericLight("creator_preview_ambient", new Vector3(.2, 1, -.2), this.scene);
    ambient.intensity = 1.15;
    ambient.diffuse = Color3.FromHexString("#D8E6ED");
    ambient.groundColor = Color3.FromHexString("#152230");
    const key = new DirectionalLight("creator_preview_key", new Vector3(-.35, -1, .3), this.scene);
    key.position = new Vector3(3, 5, -4);
    key.intensity = 1.6;
    key.diffuse = Color3.FromHexString("#F3CB8E");
    const floor = MeshBuilder.CreateDisc("creator_preview_floor", { radius: 1.35, tessellation: 48 }, this.scene);
    floor.rotation.x = Math.PI / 2;
    floor.position.y = -.02;
    const floorMat = new StandardMaterial("creator_preview_floor_mat", this.scene);
    floorMat.diffuseColor = Color3.FromHexString("#102738");
    floorMat.emissiveColor = Color3.FromHexString("#071019");
    floor.material = floorMat;
    if (this.studio) {
      // A transparent portrait over the same departure sky, keyed like the two CGs.
      this.scene.clearColor = new Color4(0, 0, 0, 0);
      camera.minZ = .045;
      camera.maxZ = 28;
      camera.fov = .54;
      camera.alpha = -Math.PI / 2 + .13;
      camera.lowerBetaLimit = 1.29;
      camera.upperBetaLimit = 1.69;
      camera.panningSensibility = 0;
      camera.keysLeft = camera.keysRight = camera.keysUp = camera.keysDown = [];
      ambient.intensity = 1.25;
      ambient.diffuse = Color3.FromHexString("#F4F5FF");
      ambient.groundColor = Color3.FromHexString("#887883");
      key.position.set(3, 5, -5);
      key.direction.set(-.51, -.55, .83);
      key.diffuse = Color3.FromHexString("#FFE3C2");
      key.intensity = 2.18;
      const rim = new DirectionalLight("portrait_contour", new Vector3(.62, -.3, -.86), this.scene);
      rim.diffuse = Color3.FromHexString("#FAD19C");
      rim.intensity = 2.48;
      floorMat.disableLighting = true;
      floorMat.emissiveColor = Color3.FromHexString("#2E3543");
      floor.scaling.setAll(.64);
      floor.position.y = -.008;
      this.female = avatar.gender === "female";
      this.frame(false);
    }
    this.setAvatar(avatar);
    this.engine.runRenderLoop(() => {
      if (document.hidden) return;
      this.scene.render();
    });
  }

  frame(portrait: boolean): void {
    if (!this.studio) return;
    this.portrait = portrait;
    const cam = this.camera;
    cam.inertialBetaOffset = cam.inertialAlphaOffset = cam.inertialRadiusOffset = 0;
    const height = portrait ? (this.female ? 1.536 : 1.618) : (this.female ? .874 : .916);
    cam.setTarget(new Vector3(0, height, 0), false, false, true);
    cam.radius = cam.lowerRadiusLimit = cam.upperRadiusLimit = portrait ? 1.01 : this.female ? 3.79 : 3.98;
    cam.beta = portrait ? 1.63 : 1.535;
    if (portrait) cam.alpha = -Math.PI / 2 + .04;
  }

  setAvatar(avatar: AvatarDescriptor): void {
    if (this.traveler?.updatePreviewAppearance(avatar)) return;
    if ((avatar.gender === "female") !== this.female) {
      this.female = avatar.gender === "female";
      this.frame(this.portrait);
    }
    this.traveler?.dispose();
    this.onAssetState?.("loading");
    const traveler = new PlayerController(this.scene, avatar, undefined, this.playerTemplates);
    this.traveler = traveler;
    if (this.studio) {
      createTravelerShadow(this.scene, traveler.root, .001);
      traveler.root.setEnabled(false);
    }
    void traveler.whenPlayerAssetSettled().then((result) => {
      if (this.traveler !== traveler) return;
      const ready = result.status === "loaded" && result.playerAssetReady;
      traveler.root.setEnabled(!this.studio || ready);
      if (this.studio && !ready) this.playerTemplates.invalidate();
      this.onAssetState?.(ready ? "ready" : "fallback");
    }, () => {
      if (this.traveler !== traveler) return;
      if (this.studio) this.playerTemplates.invalidate();
      this.onAssetState?.("fallback");
    });
    // The accepted formal rig contract faces -Z. The creator camera already
    // looks toward the traveler from -Z, so rotating the root by PI showed the
    // character's back and made face/hair acceptance impossible.
    this.traveler.root.rotation.y = 0;
  }

  dispose(): void {
    this.canvasResize.dispose();
    this.traveler?.dispose();
    this.traveler = null;
    this.playerTemplates.dispose();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}
