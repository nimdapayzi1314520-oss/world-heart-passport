/** 黄昏护照：玩家是可碰撞的实时三维代理，移动只发生在真实 XZ 世界平面。 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { AvatarDescriptor } from "./AvatarDescriptor";
import type { MoveVector } from "./InputManager";
import { clampWalkable, type NavigationRuntime } from "./NavigationSystem";
import type { AnimationState } from "./GameFoundation";
import type { FormalPlayerLoadResult, PlayerAssetStatus } from "./FormalPlayerAsset";
import { loadPlayerAsset } from "./R3PlayerCandidateAsset";
import { FormalPlayerAnimator } from "./FormalPlayerAnimator";
import { playerAssetTemplateKey, PlayerAssetTemplateManager, type PlayerTemplateInstance } from "./PlayerAssetTemplate";
import { AvatarAppearanceController } from "./AvatarAppearanceController";

const material = (scene: Scene, name: string, color: string): StandardMaterial => {
  const mat = new StandardMaterial(name, scene);
  mat.diffuseColor = Color3.FromHexString(color);
  mat.specularColor = new Color3(0.08, 0.08, 0.08);
  return mat;
};

export class PlayerController {
  readonly root: TransformNode;
  private readonly proxyRoot: TransformNode;
  private readonly formalRoot: TransformNode;
  private heading = 0;
  private currentSpeed = 0;
  private moveDirection = { x: 0, z: -1 };
  private walkingTime = 0;
  private currentAnimation: AnimationState = "Idle";
  private interactionRemaining = 0;
  private readonly limbs: Partial<Record<"leftArm" | "rightArm" | "leftLeg" | "rightLeg", Mesh>> = {};
  private formalAnimator: FormalPlayerAnimator | null = null;
  private formalLoadResult: FormalPlayerLoadResult | null = null;
  private playerTemplateInstance: PlayerTemplateInstance | null = null;
  private readonly appearanceController: AvatarAppearanceController;
  private disposed = false;
  private readonly formalLoadPromise: Promise<FormalPlayerLoadResult>;
  private loadedAssetStatus: PlayerAssetStatus = "DEV_PROXY_PLAYER";

  constructor(private readonly scene: Scene, private readonly avatar: AvatarDescriptor, playerLoader = loadPlayerAsset, private readonly playerTemplateManager?: PlayerAssetTemplateManager) {
    this.root = new TransformNode("traveler_root", scene);
    this.appearanceController = new AvatarAppearanceController(scene);
    this.root.metadata = { assetStatus: "DEV_PROXY_PLAYER", playerAssetReady: false, formalAssetReady: false, formalAssetSlot: "assets/3d/characters/player_rig.glb", animationSlot: "player_rig", animationState: "Idle", avatar: JSON.parse(JSON.stringify(avatar)) };
    this.proxyRoot = new TransformNode("traveler_proxy_root", scene);
    this.proxyRoot.parent = this.root;
    this.formalRoot = new TransformNode("traveler_formal_root", scene);
    this.formalRoot.parent = this.root;
    this.formalRoot.setEnabled(false);
    const trouserColor = { travel_denim: "#1D3855", smart_casual: "#39343A", street_layer: "#252E39" }[avatar.outfitId];
    const coatColor = { travel_denim: "#4F6F8D", smart_casual: "#6A5043", street_layer: "#384A52" }[avatar.outfitId];
    const skinColor = { light: "#D9A98D", medium: "#A56E57", deep: "#73483B" }[avatar.skinTone];
    const hairColor = { black: "#1C2023", brown: "#4A3025", dark_ash: "#3C4147", blonde: "#9B7B4F" }[avatar.hairColor];
    const shoeColor = { travel_boot: "#382B25", smart_loafer: "#1C2024", street_sneaker: "#D0D0C9" }[avatar.shoeId];
    const navy = material(scene, "traveler_trouser", trouserColor);
    const coat = material(scene, "traveler_outfit", coatColor);
    const skin = material(scene, "traveler_skin", skinColor);
    const hairMat = material(scene, "traveler_hair", hairColor);
    const shoe = material(scene, "traveler_shoe", shoeColor);
    const gold = material(scene, "traveler_gold", "#C8A46B");

    // 男女旅行者剪影区分（仅开发代理层；正式 GLB 按 gender 选独立模型，不缩放骨骼）：
    // 女性略矮、肩窄、腰臀曲线更明显，与候选模型预览相机高度差方向一致。
    const female = avatar.gender === "female";
    if (female) this.proxyRoot.scaling.y = 0.96;
    const torso = MeshBuilder.CreateCylinder("traveler_torso", { height: 0.75, diameterTop: female ? 0.33 : 0.38, diameterBottom: female ? 0.50 : 0.52, tessellation: 12 }, scene);
    torso.position.y = 1.22;
    torso.material = coat;
    torso.parent = this.proxyRoot;
    const head = MeshBuilder.CreateSphere("traveler_head", { diameter: 0.38, segments: 12 }, scene);
    head.position.y = 1.78;
    if (avatar.faceId.endsWith("_b")) { head.scaling.x = 1.14; head.scaling.y = 0.9; }
    if (avatar.gender === "female") head.scaling.y *= 1.06;
    head.material = skin;
    head.parent = this.proxyRoot;
    const neck = MeshBuilder.CreateCylinder("traveler_neck", { height: .18, diameter: .18, tessellation: 12 }, scene);
    neck.position.y = 1.57;
    neck.material = skin;
    neck.parent = this.proxyRoot;
    const hair = avatar.hairId === "tied_back"
      ? MeshBuilder.CreateCylinder("traveler_hair", { height: 0.25, diameter: 0.32, tessellation: 10 }, scene)
      : MeshBuilder.CreateSphere("traveler_hair", { diameter: avatar.hairId === "soft_bob" ? 0.48 : 0.4, segments: 12, slice: avatar.hairId === "side_part" ? 0.64 : 0.52 }, scene);
    hair.position.y = 1.9;
    hair.material = hairMat;
    hair.parent = this.proxyRoot;
    ["left", "right"].forEach((side, index) => {
      const sign = index === 0 ? -1 : 1;
      const arm = MeshBuilder.CreateCylinder(`traveler_arm_${side}`, { height: .68, diameter: .15, tessellation: 10 }, scene);
      arm.position.set(sign * (female ? .27 : .31), 1.23, 0);
      arm.rotation.z = sign * .11;
      arm.material = coat;
      arm.parent = this.proxyRoot;
      this.limbs[`${side}Arm` as "leftArm" | "rightArm"] = arm;
      const hand = MeshBuilder.CreateSphere(`traveler_hand_${side}`, { diameter: .16, segments: 10 }, scene);
      hand.position.set(sign * (female ? .33 : .37), .9, 0);
      hand.material = skin;
      hand.parent = this.proxyRoot;
    });
    const nose = MeshBuilder.CreateSphere("traveler_nose", { diameter: .055, segments: 8 }, scene);
    nose.position.set(0, 1.77, -.195);
    nose.material = skin;
    nose.parent = this.proxyRoot;
    ["left", "right"].forEach((side, index) => {
      const sign = index === 0 ? -1 : 1;
      const eye = MeshBuilder.CreateSphere(`traveler_eye_${side}`, { diameter: .047, segments: 8 }, scene);
      eye.position.set(sign * .075, 1.81, -.175);
      eye.material = hairMat;
      eye.parent = this.proxyRoot;
    });
    ["left", "right"].forEach((side, index) => {
      const sign = index === 0 ? -1 : 1;
      const leg = MeshBuilder.CreateCylinder(`traveler_leg_${side}`, { height: 0.76, diameter: 0.17, tessellation: 10 }, scene);
      leg.position.set(sign * (female ? 0.11 : 0.13), 0.42, 0);
      leg.material = navy;
      leg.parent = this.proxyRoot;
      this.limbs[`${side}Leg` as "leftLeg" | "rightLeg"] = leg;
      const foot = MeshBuilder.CreateBox(`traveler_foot_${side}`, { width: 0.2, height: 0.12, depth: 0.35 }, scene);
      foot.position.set(sign * (female ? 0.11 : 0.13), 0.08, 0.1);
      foot.material = shoe;
      foot.parent = this.proxyRoot;
    });
    if (avatar.accessories.includes("passport_strap")) {
      const strap = MeshBuilder.CreateBox("traveler_passport_strap", { width: 0.08, height: 0.85, depth: 0.06 }, scene);
      strap.rotation.z = -0.35;
      strap.position.set(0.19, 1.25, 0.2);
      strap.material = gold;
      strap.parent = this.proxyRoot;
    }
    // The same descriptor binding drives the creator proxy and the eventual
    // formal base; the formal GLB must not erase the selected appearance.
    this.appearanceController.apply(this.proxyRoot, avatar);
    const formalLoad = this.playerTemplateManager
      ? this.playerTemplateManager.acquire(scene, avatar, this.formalRoot, playerLoader).then((instance) => {
        this.playerTemplateInstance = instance;
        return { status: instance.status, readiness: instance.readiness, playerAssetReady: instance.playerAssetReady, assetStatus: instance.assetStatus, formalAssetReady: instance.formalAssetReady, animationGroups: instance.animationGroups, error: instance.error, dispose: instance.release } satisfies FormalPlayerLoadResult;
      })
      : playerLoader(scene, this.formalRoot, avatar);
    this.formalLoadPromise = formalLoad.then((result) => {
      if (this.disposed) { result.dispose(); return result; }
      this.formalLoadResult = result;
      if (result.status === "loaded" && result.playerAssetReady) {
        // Babylon does not advance target animations reliably while an entire
        // ancestor root is disabled. Enable the already-validated formal root
        // before starting Idle, then complete the atomic visual replacement in
        // the same microtask.
        this.appearanceController.apply(this.formalRoot, avatar);
        this.formalRoot.setEnabled(true);
        this.formalAnimator = new FormalPlayerAnimator(result.animationGroups);
        this.formalAnimator.play(this.currentAnimation);
        this.proxyRoot.setEnabled(false);
        this.proxyRoot.dispose(false, true);
        this.loadedAssetStatus = result.assetStatus;
        this.root.metadata = { ...this.root.metadata, assetStatus: result.assetStatus, playerAssetReady: true, formalAssetReady: result.formalAssetReady, playerLoadStatus: result.readiness, formalLoadStatus: result.formalAssetReady ? result.readiness : "NOT_FORMAL" };
      } else {
        this.formalRoot.setEnabled(false);
        this.proxyRoot.setEnabled(true);
        this.loadedAssetStatus = "DEV_PROXY_PLAYER";
        this.root.metadata = { ...this.root.metadata, assetStatus: "DEV_PROXY_PLAYER", playerAssetReady: false, formalAssetReady: false, playerLoadStatus: result.readiness, formalLoadStatus: result.readiness };
      }
      return result;
    });
  }

  whenFormalSettled(): Promise<FormalPlayerLoadResult> { return this.formalLoadPromise; }

  /** Changing a tint or a face morph never needs another model or skeleton. */
  updatePreviewAppearance(next: AvatarDescriptor): boolean {
    if (this.disposed || !this.formalLoadResult?.playerAssetReady ||
      playerAssetTemplateKey(next) !== playerAssetTemplateKey(this.avatar)) return false;
    this.appearanceController.apply(this.formalRoot, next);
    this.root.metadata.avatar = { ...next, accessories: [...next.accessories] };
    return true;
  }
  whenPlayerAssetSettled(): Promise<FormalPlayerLoadResult> { return this.formalLoadPromise; }
  get assetMode(): "FORMAL" | "DEV_REVIEW_CANDIDATE" | "DEV_PROXY" {
    if (!this.formalAnimator) return "DEV_PROXY";
    return this.loadedAssetStatus === "FORMAL_PLAYER" ? "FORMAL" : "DEV_REVIEW_CANDIDATE";
  }
  get formalAnimationDiagnostics(): string { return this.formalAnimator?.diagnostics ?? "DEV_PROXY"; }

  place(position: Vector3): void {
    this.root.position.copyFrom(position);
    this.currentSpeed = 0;
  }

  updateAnimation(delta: number): void { this.formalAnimator?.update(delta); }

  update(delta: number, move: MoveVector, navigation: NavigationRuntime, run = false, waypointDistance?: number): boolean {
    this.updateAnimation(delta);
    if (this.interactionRemaining > 0) {
      this.currentSpeed = Math.max(0, this.currentSpeed - 12 * delta);
      this.interactionRemaining = Math.max(0, this.interactionRemaining - delta);
      this.setAnimation("Interact");
      if (!this.formalAnimator) this.root.position.y *= Math.max(0, 1 - delta * 12);
      this.applyDevProxyPose(delta);
      return false;
    }
    const inputMagnitude = Math.hypot(move.x, move.z);
    const hasInput = inputMagnitude > .001;
    if (hasInput) {
      const inputDirection = { x: move.x / inputMagnitude, z: move.z / inputMagnitude };
      // A normalized lerp can never reverse a vector exactly opposite its input.
      // Follow collision-tested segments exactly, smoothing the visible heading below.
      const reversing = this.moveDirection.x * inputDirection.x + this.moveDirection.z * inputDirection.z < -.8;
      const directionBlend = waypointDistance !== undefined || reversing || this.currentSpeed === 0 ? 1 : Math.min(1, delta * 12);
      this.moveDirection.x += (inputDirection.x - this.moveDirection.x) * directionBlend;
      this.moveDirection.z += (inputDirection.z - this.moveDirection.z) * directionBlend;
      const directionLength = Math.hypot(this.moveDirection.x, this.moveDirection.z) || 1;
      this.moveDirection.x /= directionLength;
      this.moveDirection.z /= directionLength;
    }
    const targetSpeed = hasInput ? (run ? 5.2 : 3.25) * Math.min(1, inputMagnitude) : 0;
    const acceleration = targetSpeed > this.currentSpeed ? (run ? 9.5 : 8) : 10.5;
    const speedDelta = acceleration * delta;
    this.currentSpeed += Math.max(-speedDelta, Math.min(speedDelta, targetSpeed - this.currentSpeed));
    if (this.currentSpeed < .025) this.currentSpeed = 0;

    const previousX = this.root.position.x;
    const previousZ = this.root.position.z;
    const step = Math.min(this.currentSpeed * delta, waypointDistance ?? Infinity);
    const next = clampWalkable(navigation, this.root.position, { x: previousX + this.moveDirection.x * step, z: previousZ + this.moveDirection.z * step });
    this.root.position.x = next.x;
    this.root.position.z = next.z;
    const actualSpeed = delta > 0 ? Math.hypot(next.x - previousX, next.z - previousZ) / delta : 0;
    if (this.currentSpeed > 0 && actualSpeed < this.currentSpeed * .15) this.currentSpeed = actualSpeed;
    // The formal contract defines character forward as -Z.
    const targetHeading = Math.atan2(-this.moveDirection.x, -this.moveDirection.z);
    let difference = targetHeading - this.heading;
    difference = Math.atan2(Math.sin(difference), Math.cos(difference));
    this.heading += difference * Math.min(1, delta * 8);
    this.root.rotation.y = this.heading;
    this.walkingTime += delta * (6.5 + this.currentSpeed * 1.25);
    const bob = Math.sin(this.walkingTime) * 0.025;
    const locomotionState = this.currentSpeed >= 4 ? "Run" : this.currentSpeed >= .12 ? "Walk" : "Idle";
    if (!this.formalAnimator) this.root.position.y = locomotionState === "Idle" ? this.root.position.y * Math.max(0, 1 - delta * 12) : bob;
    this.setAnimation(locomotionState);
    if (locomotionState !== "Idle") this.formalAnimator?.setLocomotionSpeed(this.currentSpeed, locomotionState);
    this.applyDevProxyPose(delta);
    return locomotionState !== "Idle";
  }

  /** Procedural motion improves the temporary proxy's readability; it never substitutes for a formal animation clip. */
  playInteraction(): void {
    this.interactionRemaining = .58;
    this.setAnimation("Interact");
    this.applyDevProxyPose(1);
  }

  setAnimation(state: AnimationState): void {
    if (this.formalAnimator && !this.formalAnimator.play(state)) return;
    this.currentAnimation = state;
    if (this.root.metadata) this.root.metadata.animationState = state;
    if (!this.formalAnimator && state === "Dialogue") this.applyDevProxyPose(1);
  }
  get animationState(): AnimationState { return this.currentAnimation; }
  get locomotionSpeed(): number { return this.currentSpeed; }
  stopWalking(): void { this.currentSpeed = 0; this.setAnimation("Idle"); }

  private applyDevProxyPose(delta: number): void {
    if (this.formalAnimator) return;
    const blend = Math.min(1, Math.max(.12, delta * 14));
    const moving = this.currentAnimation === "Walk" || this.currentAnimation === "Run";
    const amplitude = this.currentAnimation === "Run" ? .72 : .42;
    const swing = moving ? Math.sin(this.walkingTime) * amplitude : 0;
    const target = this.currentAnimation === "Interact"
      ? { leftArm: .18, rightArm: -.82, leftLeg: 0, rightLeg: 0 }
      : this.currentAnimation === "Dialogue"
        ? { leftArm: -.2, rightArm: .28, leftLeg: 0, rightLeg: 0 }
        : { leftArm: -swing, rightArm: swing, leftLeg: swing, rightLeg: -swing };
    (Object.keys(target) as Array<keyof typeof target>).forEach((key) => {
      const limb = this.limbs[key];
      if (limb) limb.rotation.x += (target[key] - limb.rotation.x) * blend;
    });
  }

  dispose(): void {
    this.disposed = true;
    this.formalAnimator?.dispose();
    this.formalLoadResult?.dispose();
    this.playerTemplateInstance = null;
    this.appearanceController.dispose();
    // The proxy owns its temporary materials. The formal Player template is
    // detached by its instance release before the player shell is disposed.
    this.proxyRoot.dispose(false, true);
    this.root.dispose(false, false);
  }
}
