/** Stage 3 Davis actor: one story entity with development proxy and atomic formal replacement roots. */
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { createDevProxyContext } from "./WorldFactory";
import { FormalDavisInteraction, type DavisInteractionPhase } from "./FormalDavisInteraction";
import { FormalNpcAnimator, type FormalNpcAnimationState } from "./FormalNpcAnimator";
import { loadFormalDavisAsset, type FormalDavisLoadResult } from "./FormalDavisAsset";

export type FormalDavisLoader = (scene: Scene, parent: TransformNode) => Promise<FormalDavisLoadResult>;

const buildUnchangedDavisProxy = (scene: Scene, parent: TransformNode): ReturnType<typeof createDevProxyContext> => {
  const ctx = createDevProxyContext(scene, parent);
  const graphite = ctx.material("square_graphite", "#111A25");
  const rubber = ctx.material("taxi_rubber", "#111419");
  const davis = ctx.node("davis_proxy_visual", [0, 0, 0]);
  davis.metadata = { assetStatus: "DEV_PROXY_DAVIS", formalAssetSlot: "assets/3d/characters/davis_rig.glb", animationSlot: "davis_rig" };
  const davisCoat = ctx.material("davis_coat", "#2B3B45");
  const davisShirt = ctx.material("davis_shirt", "#5B2832");
  const davisSkin = ctx.material("davis_skin", "#AD7D68");
  const davisHair = ctx.material("davis_hair", "#33261F");
  [-.16, .16].forEach((legX) => { ctx.cylinder(`davis_leg_${legX}`, [legX, .46, 0], .86, .16, graphite, davis); ctx.box(`davis_shoe_${legX}`, [legX, .08, -.08], [.22, .14, .4], rubber, davis); });
  ctx.cylinder("davis_body", [0, 1.15, 0], .9, .5, davisCoat, davis);
  ctx.box("davis_shirt_panel", [0, 1.25, -.25], [.22, .62, .04], davisShirt, davis);
  [-.34, .34].forEach((armX) => ctx.cylinder(`davis_arm_${armX}`, [armX, 1.18, -.06], .72, .14, davisCoat, davis, [0, 0, armX > 0 ? -.25 : .25]));
  ctx.cylinder("davis_neck", [0, 1.61, 0], .16, .16, davisSkin, davis);
  ctx.sphere("davis_head", [0, 1.82, 0], .4, davisSkin, davis);
  ctx.sphere("davis_hair", [0, 1.96, .025], .39, davisHair, davis);
  ctx.box("davis_camera", [.48, 1.42, -.25], [.62, .34, .36], graphite, davis);
  ctx.cylinder("davis_lens", [.48, 1.42, -.49], .3, .22, rubber, davis, [Math.PI / 2, 0, 0]);
  [-.28, 0, .28].forEach((offset, index) => ctx.cylinder(`tripod_leg_${index}`, [.72 + offset, .45, -.48], .95, .035, graphite, davis, [0, 0, offset * .65]));
  return ctx;
};

export class DavisActor {
  readonly root: TransformNode;
  private readonly proxyRoot: TransformNode;
  private readonly formalRoot: TransformNode;
  private readonly interaction = new FormalDavisInteraction();
  private readonly proxyContext: ReturnType<typeof createDevProxyContext>;
  private formalAnimator: FormalNpcAnimator | null = null;
  private formalLoadResult: FormalDavisLoadResult | null = null;
  private readonly formalLoadPromise: Promise<FormalDavisLoadResult>;
  private currentAnimation: FormalNpcAnimationState = "Idle";
  private disposed = false;

  constructor(scene: Scene, parent: TransformNode, position: Vector3, formalLoader: FormalDavisLoader = loadFormalDavisAsset) {
    this.root = new TransformNode("davis_filming", scene);
    this.root.parent = parent;
    this.root.position.copyFrom(position);
    this.root.metadata = { assetStatus: "DEV_PROXY_DAVIS", formalAssetReady: false, formalAssetSlot: "assets/3d/characters/davis_rig.glb", animationSlot: "davis_rig", animationState: "Idle", interactionState: "IDLE" };
    this.proxyRoot = new TransformNode("davis_proxy_root", scene);
    this.proxyRoot.parent = this.root;
    this.formalRoot = new TransformNode("davis_formal_root", scene);
    this.formalRoot.parent = this.root;
    this.formalRoot.setEnabled(false);
    this.proxyContext = buildUnchangedDavisProxy(scene, this.proxyRoot);

    this.formalLoadPromise = formalLoader(scene, this.formalRoot).then((result) => {
      if (this.disposed) { result.dispose(); return result; }
      this.formalLoadResult = result;
      if (result.status === "loaded" && result.formalAssetReady) {
        // Start the accepted Idle clip only after the validated root is active;
        // otherwise Babylon can leave the rig visually frozen in its bind pose.
        this.formalRoot.setEnabled(true);
        this.formalAnimator = new FormalNpcAnimator(result.animationGroups);
        this.formalAnimator.play(this.currentAnimation);
        this.proxyRoot.setEnabled(false);
        this.proxyRoot.dispose(false, true);
        this.proxyContext.dispose();
        this.root.metadata = { ...this.root.metadata, assetStatus: "FORMAL_DAVIS", formalAssetReady: true, formalLoadStatus: "READY" };
      } else {
        this.formalRoot.setEnabled(false);
        this.proxyRoot.setEnabled(true);
        this.root.metadata = { ...this.root.metadata, assetStatus: "DEV_PROXY_DAVIS", formalAssetReady: false, formalLoadStatus: result.readiness };
      }
      return result;
    });
  }

  get assetMode(): "FORMAL" | "DEV_PROXY" { return this.formalAnimator ? "FORMAL" : "DEV_PROXY"; }
  get animationState(): FormalNpcAnimationState { return this.currentAnimation; }
  get interactionState(): DavisInteractionPhase { return this.interaction.state; }
  whenFormalSettled(): Promise<FormalDavisLoadResult> { return this.formalLoadPromise; }

  update(deltaSeconds: number): void { this.formalAnimator?.update(deltaSeconds); }

  updatePlayerRange(isInsideRadius: boolean, metDavis: boolean): DavisInteractionPhase {
    const phase = this.interaction.updatePlayerRange(isInsideRadius, metDavis);
    if (this.root.metadata) this.root.metadata.interactionState = phase;
    return phase;
  }

  beginDialogue(playerPosition: Vector3): boolean {
    if (!this.interaction.begin()) return false;
    this.faceToward(playerPosition);
    this.setAnimation("Dialogue");
    if (this.root.metadata) this.root.metadata.interactionState = this.interaction.state;
    return true;
  }

  concludeDialogue(): boolean {
    if (!this.interaction.conclude()) return false;
    this.setAnimation("Idle");
    if (this.root.metadata) this.root.metadata.interactionState = this.interaction.state;
    return true;
  }

  private faceToward(target: Vector3): void {
    const origin = this.root.getAbsolutePosition();
    const deltaX = target.x - origin.x;
    const deltaZ = target.z - origin.z;
    if (Math.hypot(deltaX, deltaZ) < 1e-5) return;
    this.root.rotationQuaternion = null;
    this.root.rotation.y = Math.atan2(-deltaX, -deltaZ);
  }

  private setAnimation(state: FormalNpcAnimationState): void {
    if (this.formalAnimator && !this.formalAnimator.play(state)) return;
    this.currentAnimation = state;
    if (this.root.metadata) this.root.metadata.animationState = state;
  }

  dispose(): void {
    this.disposed = true;
    this.formalAnimator?.dispose();
    this.formalLoadResult?.dispose();
    this.proxyContext.dispose();
    this.root.dispose(false, true);
  }
}
