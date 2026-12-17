/** 黄昏护照：Day 1 只由真实移动、显式触发体与锁定CG推进，城市生活优先于关系路线。 */
import { dayOnePreview, hostedPlaytest } from "./DayOnePreview";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Scene } from "@babylonjs/core/scene";
import type { Engine } from "@babylonjs/core/Engines/engine";
import type { PointerInfoPre } from "@babylonjs/core/Events/pointerEvents";
import { CinematicController } from "./CinematicController";
import { GameStateStore, type GameStage, type GameProgress } from "./GameState";
import type { AvatarDescriptor } from "./AvatarDescriptor";
import { InputManager } from "./InputManager";
import { PlayerController } from "./PlayerController";
import { UiLayer } from "./UiLayer";
import { DAVIS_CANONICAL_OPENING, hasExperiencedTimesSquare, shouldOfferDavisFirstEncounter } from "./DavisEncounter";
import { followRoute, walkingRoute } from "./DayOneWalk";
import { availableMemory, dayOneDestination, type TravelChoice } from "./DayOnePassport";
import { DayOneTrail } from "./DayOneTrail";
import { SceneLoader, type WorldLayout } from "./SceneLoader";
import { PerformanceSampler } from "./PerformanceSampler";
import { ScenePreloader } from "./ScenePreloader";
import { isExistingJourney, isLegalOpeningTransition, isLockedOpeningStage, shouldResumeOpening } from "./OpeningFlowContract";
import { AudioDirector } from "./AudioDirector";
import type { GameSettings } from "./SaveContract";
import { createTravelerShadow } from "./TravelerShadow";
import { approachRouteHeading, bearingTo, cameraRelativeMove, formatDayOneGuidance, viewHeading } from "./DayOneGuidance";
import { formalAssetReadiness } from "./assets/formalAssetReadiness";
import { stage5ReviewRequested } from "./Stage5TimesSquareReview";
import { stage4DHarborReviewRequested, stage4DHarborReviewScenario, type Stage4DHarborReviewScenario } from "./Stage4DHarborReview";
import { stage4EStudyReviewRequested, stage4EStudyReviewScenario, type Stage4EStudyReviewScenario } from "./Stage4EStudyReview";
import { cameraProfileForStage } from "./CameraProfile";
import { stage4FLobbyReviewRequested, stage4FLobbyReviewScenario, type Stage4FLobbyReviewScenario } from "./Stage4FLobbyReview";
import { PlayerAssetTemplateManager } from "./PlayerAssetTemplate";
import { NYCChapterWorld } from "./NYCChapterWorld";
import { isNYCPreviewDay } from "./NYCPreviewProgress";
import { NYC_ENDINGS, NYC_VENUE_VARIANTS, nycEntryLabel } from "./NYCChapterMap";
import { getCampaignChoice, getCampaignDay } from "./CampaignScript";
import { CampaignBridge } from "./CampaignBridge";
import { resolveDay1ArtifactPolicy } from "./Day1ArtifactPolicy";
import { StageLightingController } from "./StageLighting";
import { CameraObstructionController, followCameraTarget } from "./CameraObstruction";

type Prompt = { title: string; detail: string; action: () => void };

export class GameWorld {
  private readonly state: GameStateStore;
  private readonly input = new InputManager();
  private readonly cinematic = new CinematicController();
  private readonly ui: UiLayer;
  private readonly sceneLoader = new SceneLoader();
  private readonly performance = new PerformanceSampler();
  private readonly preloader = new ScenePreloader();
  private readonly audio = new AudioDirector();
  private readonly playerAssetTemplates = new PlayerAssetTemplateManager();
  private readonly camera: ArcRotateCamera;
  private readonly cameraObstruction = new CameraObstructionController();
  private readonly stageLighting: StageLightingController;
  private player: PlayerController | null = null;
  private layout: WorldLayout | null = null;
  private activePrompt: Prompt | undefined;
  private inDialogue = false;
  private paused = false;
  private disposed = false;
  private demoElapsed = 0;
  private lastFrame = performance.now();
  private readonly demo: boolean;
  private readonly developmentRuntime: boolean;
  private readonly packagedDay1Artifact: boolean;
  private readonly formalInspector: boolean;
  private readonly stage5Review: boolean;
  private readonly stage4DHarborReview: boolean;
  private readonly stage4DScenario: Stage4DHarborReviewScenario;
  private readonly stage4EStudyReview: boolean;
  private readonly stage4EScenario: Stage4EStudyReviewScenario;
  private readonly stage4FLobbyReview: boolean;
  private readonly stage4FScenario: Stage4FLobbyReviewScenario;
  private readonly stage5Scenario: "spawn" | "davis";
  private readonly demoAutoDavis: boolean;
  private hasResume = false;
  private dialogueCameraTargetAlpha: number | null = null;
  private dialogueCameraTargetRadius: number | null = null;
  private timesSquareElapsed = 0;
  private timesSquareSpawn: Vector3 | null = null;
  private timesSquareExperienced = false;
  private route: {x:number;z:number}[] = [];
  private trail?: DayOneTrail;
  private travelChoice: TravelChoice = "main";
  private followDestination = false;
  private readonly controlEvents = new AbortController();
  private readonly takeCameraControl = () => {
    if (this.paused || this.inDialogue) return;
    this.followDestination = false;
    this.dialogueCameraTargetAlpha = null;
  };
  private readonly filterCanvasTouch = (info: PointerInfoPre) => {
    if ("pointerType" in info.event && info.event.pointerType === "touch") info.skipOnPointerObservable = true;
  };
  private readonly resetControls = () => {
    this.ui.resetTouchControls();
    this.input.clearInput();
    // Detaching also drops Babylon's captured drag and pending mouse inertia.
    this.camera.detachControl();
    if (this.layout && !this.paused && !this.inDialogue &&
        this.layout.environmentMode !== "LOADING" && this.layout.environmentMode !== "FORMAL_REQUIRED_BLOCKED") {
      this.camera.attachControl(this.canvas, true);
    }
  };
  private readonly campaign: CampaignBridge;
  private nycPreview: NYCChapterWorld | null = null;
  private nycHud: HTMLElement | null = null;

  constructor(private readonly scene: Scene, private readonly engine: Engine, private readonly canvas: HTMLCanvasElement) {
    try {
      const query = new URLSearchParams(window.location.search);
      this.demo = !hostedPlaytest() && query.has("demo");
      this.state = new GameStateStore({ persist: !this.demo });
      this.campaign = new CampaignBridge(this.demo ? null : undefined);
      this.developmentRuntime = import.meta.env.DEV;
      this.packagedDay1Artifact = ["1", "true"].includes(import.meta.env.VITE_DAY1_DEV_ARTIFACT);
      this.formalInspector = import.meta.env.DEV && query.get("formalInspector") === "1";
      this.stage5Review = stage5ReviewRequested(window.location.search, import.meta.env.DEV);
      this.stage4DHarborReview = stage4DHarborReviewRequested(window.location.search, import.meta.env.DEV);
      this.stage4DScenario = stage4DHarborReviewScenario(window.location.search, import.meta.env.DEV);
      this.stage4EStudyReview = stage4EStudyReviewRequested(window.location.search, import.meta.env.DEV);
      this.stage4EScenario = stage4EStudyReviewScenario(window.location.search, import.meta.env.DEV);
      this.stage4FLobbyReview = stage4FLobbyReviewRequested(window.location.search, import.meta.env.DEV);
      this.stage4FScenario = stage4FLobbyReviewScenario(window.location.search, import.meta.env.DEV);
      this.stage5Scenario = query.get("stage5Scenario") === "davis" ? "davis" : "spawn";
      this.demoAutoDavis = this.demo && query.get("stage5Scenario") !== "spawn";
      scene.fogMode = Scene.FOGMODE_EXP2;
      this.stageLighting = new StageLightingController(scene);

      // A shoulder-height default preserves the playable third-person view and
      // keeps the harbor horizon visible instead of presenting the map as a plan.
      this.camera = new ArcRotateCamera("traveler_camera", Math.PI / 2, 1.45, 10.5, Vector3.Zero(), scene);
      this.camera.lowerRadiusLimit = 7;
      this.camera.upperRadiusLimit = 14;
      this.camera.lowerBetaLimit = 0.92;
      this.camera.upperBetaLimit = 1.52;
      this.camera.wheelPrecision = 65;
      // Arrow keys move the traveler. Dragging orbits the camera independently.
      this.camera.keysUp = [];
      this.camera.keysDown = [];
      this.camera.keysLeft = [];
      this.camera.keysRight = [];
      this.camera.panningSensibility = 0;
      // Only the pad owns touch. A mouse on a touchscreen device still gets
      // Babylon's normal orbit and wheel controls during gameplay.
      scene.onPrePointerObservable.add(this.filterCanvasTouch);
      const { signal } = this.controlEvents;
      canvas.addEventListener("pointerdown", event => {
        if (event.pointerType !== "touch") this.takeCameraControl();
      }, { signal });
      canvas.addEventListener("wheel", () => {
        if (!this.paused && !this.inDialogue) this.dialogueCameraTargetRadius = null;
      }, { signal });
      canvas.addEventListener("pointercancel", this.resetControls, { signal });
      window.addEventListener("blur", this.resetControls, { signal });
      window.addEventListener("orientationchange", this.resetControls, { signal });
      window.screen?.orientation?.addEventListener("change", this.resetControls, { signal });
      document.addEventListener("visibilitychange", this.resetControls, { signal });
      if (dayOnePreview()) {
        this.camera.minZ = .12;
        this.camera.maxZ = 250;
      }

      this.ui = new UiLayer({
        onNewGame: () => this.startNewGame(),
        onBeginJourney: () => this.beginJourney(),
        onContinue: () => this.resume(),
        previewInfo: dayOnePreview() && !this.demo ? () => this.nycPreviewInfo() : undefined,
        onNYCPreview: () => this.openNYCPreview(),
        onCreate: (name, avatar) => this.createTraveler(name, avatar),
        onDraft: (name, avatar) => {
          if (this.state.progress.stage === "creator") this.state.setPlayer(name, avatar);
        },
        onInteract: () => this.performInteraction(),
        onWalk: dayOnePreview() ? () => this.toggleWalk() : undefined,
        onPassport: dayOnePreview() ? () => this.openPassport() : undefined,
        touchInput: this.input,
        onReset: () => this.returnToTitle(),
        onReturnToTitle: () => this.showResumableTitle(),
        onPause: () => this.pauseGame(),
        onResume: () => this.resumeGame(),
        onSettingsChange: (patch) => this.updateSettings(patch),
      });

      if (this.demo) {
        this.state.reset();
        this.state.setTraveler("Demo Traveler");
        const requested = query.get("demo");
        const target: "study" | "harbor" | "times_square" | "hotel_lobby" | "hotel_room" | "complete" = (() => {
          if (requested === "study" || requested === "harbor" || requested === "hotel_lobby" || requested === "hotel_room") return requested;
          if (this.developmentRuntime && requested === "complete") return requested;
          return "times_square";
        })();
        if (target === "study") {
          if (this.stage4EScenario === "globe") this.state.receivePassport();
          this.state.setStage("study");
        } else {
          this.state.receivePassport();
          this.state.activateGlobe();
          this.state.completeArrival();
        }
        if (target === "harbor") {
          this.state.setStage("harbor");
          if (this.stage4DScenario === "midtown") this.state.recordHarborMoment();
        }
        else if (target !== "study") {
          this.state.setStage("harbor");
          this.state.recordHarborMoment();
          this.state.setStage("times_square");
          this.state.collectCityCoordinate();
          if (target === "hotel_lobby" || target === "hotel_room" || target === "complete") {
            this.state.meetDavis();
            this.state.setStage("hotel_lobby");
            if (target === "hotel_lobby" && this.stage4FScenario === "elevator") this.state.checkIn();
          }
          if (target === "hotel_room" || target === "complete") {
            this.state.checkIn();
            this.state.enterHotelRoom();
            this.state.setStage("hotel_room");
          }
          if (target === "complete") {
            this.state.settleRoom();
            this.state.seeWindowMoment();
            this.state.completeDayOne();
          }
        }
      } else {
        const existing = this.state.snapshot.stage;
        this.hasResume = isExistingJourney(existing) || shouldResumeOpening(existing);
      }
      if (this.hasResume) this.ui.showTitle(this.state.snapshot, true);
      else this.applyStage(this.state.snapshot.stage);
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  update(): void {
    if (this.disposed) return;
    const now = performance.now();
    const delta = Math.max(0, Math.min(0.05, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (this.nycPreview) { this.nycPreview.update(delta); return; }
    const progress = this.state.progress;
    const stage = progress.stage;
    if (this.input.consumePause() && this.isPlayableStage(stage) && !this.inDialogue) {
      if (this.paused) this.resumeGame();
      else this.pauseGame();
    }
    if (this.paused || !this.player || !this.layout || !this.isPlayableStage(stage)) return;
    if (this.dialogueCameraTargetAlpha !== null) {
      this.camera.alpha += (this.dialogueCameraTargetAlpha - this.camera.alpha) * (1 - Math.exp(-6 * delta));
      if (Math.abs(this.dialogueCameraTargetAlpha - this.camera.alpha) < 0.002) {
        this.camera.alpha = this.dialogueCameraTargetAlpha;
        this.dialogueCameraTargetAlpha = null;
      }
    }
    if (this.dialogueCameraTargetRadius !== null && this.cameraObstruction.approachRadius(this.dialogueCameraTargetRadius, delta)) {
      this.dialogueCameraTargetRadius = null;
    }
    this.layout.davisActor?.update(delta);
    if (this.inDialogue) {
      this.player.updateAnimation(delta);
      this.updateCameraObstruction(this.camera.target.clone(), delta);
      this.input.consumeInteract();
      this.updateFormalInspector();
      return;
    }
    if (this.layout.environmentMode === "LOADING" || this.layout.environmentMode === "FORMAL_REQUIRED_BLOCKED") {
      this.input.consumeInteract();
      this.player.updateAnimation(delta);
      this.updateFormalInspector();
      return;
    }
    const oldX = this.player.root.position.x, oldZ = this.player.root.position.z;
    if (this.demo && this.demoAutoDavis && stage === "times_square" && !progress.day1.met_davis_day1) {
      this.demoElapsed += delta;
      if (this.demoElapsed < 4.1) this.player.update(delta, { x: -0.15, z: -1 }, this.layout.navigation);
    } else {
      const move = cameraRelativeMove(this.input.movement(), this.camera.alpha);
      if (move.x || move.z) this.route = [];
      if (this.route.length) followRoute(this.player, this.layout.navigation, this.route, delta);
      else this.player.update(delta, move, this.layout.navigation, this.input.isRunning);
    }
    if (this.state.progress.stage === "times_square" && !this.state.progress.day1.met_davis_day1 && this.timesSquareSpawn) {
      this.timesSquareElapsed += delta;
      this.timesSquareExperienced ||= hasExperiencedTimesSquare({
        elapsedSeconds: this.timesSquareElapsed,
        distanceFromSpawn: Vector3.Distance(this.player.root.position, this.timesSquareSpawn),
      });
    }
    const position = this.player.root.position;
    this.audio.updateFootsteps(Math.hypot(position.x - oldX, position.z - oldZ), delta);
    const groundY = this.player.assetMode === "DEV_PROXY" ? this.layout.spawn.y : position.y;
    const virtualCamera = this.input.consumeVirtualCamera();
    if (virtualCamera.yaw || virtualCamera.pitch) {
      this.takeCameraControl();
      this.camera.alpha += virtualCamera.yaw * 0.012;
      this.camera.beta = Math.max(this.camera.lowerBetaLimit ?? .92, Math.min(this.camera.upperBetaLimit ?? 1.35, this.camera.beta + virtualCamera.pitch * .008));
    }
    if (this.route.length && this.followDestination) {
      const destination = dayOneDestination(this.state.progress, this.travelChoice);
      const point = destination && this.layout.anchors[destination.anchorId];
      if (point) this.camera.alpha = approachRouteHeading(this.camera.alpha, this.player.root.position, point, delta);
    }
    this.updateCameraObstruction(followCameraTarget(this.camera.target, position, groundY, delta), delta);
    this.layout.npcPool.update(this.player.root.position);
    this.performance.update(delta, this.engine, this.scene);
    this.checkTriggers(progress);
    this.updateGuidance(progress);
    this.updateFormalInspector();
    if (this.input.consumeInteract()) this.performInteraction();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const cleanups = [
      () => this.closeNYCPreview(false),
      () => this.controlEvents.abort(),
      () => this.scene.onPrePointerObservable.removeCallback(this.filterCanvasTouch),
      () => this.input.dispose(),
      () => this.cinematic.dispose(),
      () => this.ui?.dispose(),
      () => this.player?.dispose(),
      () => this.playerAssetTemplates.dispose(),
      () => this.sceneLoader.unload(this.layout),
      () => this.audio.dispose(),
      () => this.performance.dispose(),
      () => this.preloader.clear(),
      () => this.stageLighting?.dispose(),
      () => this.camera?.dispose(),
    ];
    for (const cleanup of cleanups) {
      try { cleanup(); } catch (error) { console.error("WORLD HEART PASSPORT cleanup failed:", error); }
    }
  }

  private async startNewGame(): Promise<void> {
    this.state.reset();
    this.campaign.progress.reset();
    await this.audio.unlock(this.state.snapshot.settings);
    this.audio.play("passport");
    this.transition("travel_departure");
  }

  private resume(): void {
    this.hasResume = false;
    void this.audio.unlock(this.state.snapshot.settings).catch(() => undefined);
    const stage = this.state.progress.stage;
    if (stage === "complete") this.campaign.onDayOneCompleted();
    if (stage === "butler_cg") { void this.playButlerIntro(); return; }
    if (stage === "arrival_cg") { void this.playNewYorkArrival(); return; }
    this.ui.beginTransition(stage);
    this.applyStage(stage);
  }

  private returnToTitle(): void {
    this.state.reset();
    this.transition("start");
  }

  private async beginJourney(): Promise<void> {
    if (this.state.progress.stage !== "travel_departure") return;
    await this.audio.unlock(this.state.snapshot.settings);
    this.audio.play("confirm");
    this.transition("creator");
  }

  private async playButlerIntro(): Promise<void> {
    try {
      if (this.state.snapshot.passportReceived && this.state.snapshot.globeActivated) {
        this.transition("arrival_cg");
        await this.playNewYorkArrival();
        return;
      }
      await this.cinematic.play("BUTLER_INTRO_FINAL");
      if (this.disposed) return;
      // 护照交接和地球仪启动均由同一支管家CG完成，避免书房内出现重复的地球仪交互。
      this.state.receivePassport();
      this.state.activateGlobe();
      this.transition("arrival_cg");
      await this.playNewYorkArrival();
    } catch {
      if (!this.disposed) this.showResumableTitle();
    }
  }

  private async playNewYorkArrival(): Promise<void> {
    try {
      await this.cinematic.play("NEW_YORK_DAY1_ARRIVAL_FINAL");
      if (this.disposed) return;
      this.state.completeArrival();
      this.transition("harbor");
    } catch {
      if (!this.disposed) this.showResumableTitle();
    }
  }

  private showResumableTitle(): void {
    this.route = [];
    this.paused = false;
    this.inDialogue = false;
    this.activePrompt = undefined;
    this.timesSquareElapsed = 0;
    this.timesSquareSpawn = null;
    this.timesSquareExperienced = false;
    this.player?.dispose();
    this.player = null;
    this.sceneLoader.unload(this.layout);
    this.layout = null;
    this.resetControls();
    this.stageLighting.apply("start");
    this.ui.showTitle(this.state.snapshot, true);
  }

  private createTraveler(name: string, avatar: AvatarDescriptor): void {
    this.state.setPlayer(name, avatar);
    this.audio.play("confirm");
    // R2: the Butler cinematic is the authored handover moment. There is no
    // playable Study/passport hunt between avatar confirmation and New York.
    this.transition("butler_cg");
    void this.playButlerIntro();
  }

  private transition(stage: GameStage): void {
    const current = this.state.progress.stage;
    if (current !== stage && isLockedOpeningStage(current) && isLockedOpeningStage(stage) && !isLegalOpeningTransition(current, stage)) {
      throw new Error(`Locked opening transition rejected: ${current} -> ${stage}`);
    }
    this.ui.beginTransition(stage);
    this.state.setStage(stage);
    this.applyStage(stage);
  }

  private applyStage(stage: GameStage): void {
    this.travelChoice = "main";
    this.dialogueCameraTargetAlpha = this.dialogueCameraTargetRadius = null;
    this.route = [];
    this.paused = false;
    this.inDialogue = false;
    this.activePrompt = undefined;
    this.timesSquareElapsed = 0;
    this.timesSquareSpawn = null;
    this.timesSquareExperienced = false;
    this.player?.dispose();
    this.player = null;
    this.sceneLoader.unload(this.layout);
    this.layout = null;
    this.resetControls();
    this.stageLighting.apply(stage);
    this.audio.setStage(stage, this.state.snapshot.settings);
    const cameraProfile = cameraProfileForStage(stage);
    if (!this.isPlayableStage(stage)) {
      this.ui.render(this.state.snapshot);
      this.ui.endTransition();
      return;
    }
    this.performance.clear();
    const artifactPolicy = resolveDay1ArtifactPolicy({
      development: this.developmentRuntime,
      packagedArtifact: this.packagedDay1Artifact,
      demo: this.demo,
      stage,
      lobbyReview: this.stage4FLobbyReview,
    });
    const layout = this.sceneLoader.load(this.scene, stage, {
      stage5TimesSquareReview: this.stage5Review && stage === "times_square",
      stage4DHarborReview: this.stage4DHarborReview && stage === "harbor",
      stage4EStudyReview: this.stage4EStudyReview && stage === "study",
      stage4FLobbyReview: this.stage4FLobbyReview && stage === "hotel_lobby",
      hotelLobbyDevCandidate: artifactPolicy.useLobbyDevCandidate,
      requiredFormalEnvironment: artifactPolicy.requireFormalEnvironment,
    });
    this.layout = layout;
    const nextStage = this.nextPlayableStage(stage);
    if (nextStage && !hostedPlaytest()) void this.preloader.verify(nextStage);
    this.player = new PlayerController(this.scene, this.state.snapshot.avatar, undefined, this.playerAssetTemplates);
    this.player.place(layout.spawn);
    if (stage === "times_square") this.timesSquareSpawn = layout.spawn.clone();
    if (this.demo && stage === "times_square" && !this.stage5Review) {
      this.player.place(new Vector3(-1.5, 0, -4.8));
    }
    this.camera.setTarget(this.player.root.position.add(new Vector3(0, 1.2, 0)));
    // ArcRotateCamera.setTarget rebuilds its spherical angles from the
    // current position. Apply the room framing after that call so the
    // interior profile is not silently replaced by the old outdoor orbit.
    this.camera.alpha = stage === "hotel_room" ? 0 : Math.PI / 2;
    this.camera.beta = Math.max(cameraProfile.lowerBetaLimit, Math.min(cameraProfile.upperBetaLimit, this.camera.beta));
    if (dayOnePreview()) {
      this.camera.inertialAlphaOffset = this.camera.inertialBetaOffset = this.camera.inertialRadiusOffset = 0;
      if (stage === "harbor") {
        this.camera.alpha = Math.PI / 2 + .026;
        this.camera.radius = 8.9;
        this.camera.beta = 1.439;
      }
      if (stage === "hotel_lobby") this.camera.beta = 1.38;
      if (stage === "hotel_room") {
        this.camera.alpha = Math.PI - .21;
        this.camera.beta = 1.31;
      }
    }
    this.camera.radius = cameraProfile.radius;
    this.cameraObstruction.reset(this.camera, cameraProfile);
    void layout.environmentSettled.then((settled) => {
      if (this.disposed || this.layout !== layout || !this.player) return;
      if (dayOnePreview() && settled.mode === "DEV_PROXY") {
        const floor = stage === "times_square" ? .057 : .033;
        layout.levelAssetLease.acquire("traveler-shadow", createTravelerShadow(this.scene, this.player.root, floor));
        this.trail = layout.levelAssetLease.acquire("day1-guidance", new DayOneTrail(this.scene, layout.navigation));
        layout.levelAssetLease.addCleanup("day1-guidance-reference", () => { this.trail = undefined; });
      }
      if (settled.mode === "FORMAL_REQUIRED_BLOCKED") {
        this.ui.setGuidance("正式场景资产未通过门禁，当前场景已暂停。请查看资源诊断。");
        this.ui.toast("正式场景资源未通过门禁，未启用代理场景。 ");
        this.updateFormalInspector();
        return;
      }
      if (stage !== "times_square") {
        if (settled.mode === "FORMAL" || settled.mode === "STAGE4D_REVIEW" || settled.mode === "STAGE4E_REVIEW" || settled.mode === "STAGE4F_REVIEW") {
          const reviewOrFormalQa = settled.mode === "STAGE4D_REVIEW" || settled.mode === "STAGE4E_REVIEW" || settled.mode === "STAGE4F_REVIEW" || (settled.mode === "FORMAL" && this.formalInspector);
          const qaAnchorId = !reviewOrFormalQa
            ? null
            : stage === "study"
              ? this.stage4EScenario === "passport" ? "passport" : this.stage4EScenario === "globe" ? "globe" : null
              : stage === "harbor"
                ? this.stage4DScenario === "harbor" ? "harbor_imprint" : this.stage4DScenario === "midtown" ? "manhattan" : null
                : stage === "hotel_lobby"
                  ? this.stage4FScenario === "checkin" ? "checkin" : this.stage4FScenario === "elevator" ? "elevator" : null
                  : null;
          this.player.place(qaAnchorId && layout.anchors[qaAnchorId] ? layout.anchors[qaAnchorId] : layout.spawn);
          this.updateCameraObstruction(this.player.root.position.add(new Vector3(0, 1.2, 0)), 1 / 60);
          this.updateGuidance();
          this.updateFormalInspector();
        }
        return;
      }
      if (settled.mode !== "STAGE5_REVIEW" && settled.mode !== "FORMAL") return;
      const placeAtDavis = this.stage5Scenario === "davis" || (this.demo && !this.stage5Review && this.demoAutoDavis);
      const destination = placeAtDavis
        ? layout.anchors.davis_day1_first_encounter_trigger
        : layout.spawn;
      this.player.place(new Vector3(destination.x, destination.y, destination.z));
      this.demoElapsed = 0;
      this.updateCameraObstruction(this.player.root.position.add(new Vector3(0, 1.2, 0)), 1 / 60);
      this.updateGuidance();
      this.updateFormalInspector();
    }).finally(() => {
      if (!this.disposed && this.layout === layout) {
        this.resetControls();
        this.ui.endTransition();
      }
    });
    this.ui.render(this.state.snapshot);
    this.updateGuidance();
    this.updateFormalInspector();
  }

  private toggleWalk(): void {
    const target = dayOneDestination(this.state.progress, this.travelChoice);
    if (!target || !this.layout || !this.player || this.inDialogue || this.paused ||
      this.layout.environmentMode === "LOADING" || this.layout.environmentMode === "FORMAL_REQUIRED_BLOCKED") return;
    if (this.route.length) {
      this.route = [];
      this.player.stopWalking();
      this.updateGuidance();
      return;
    }
    const anchor = this.layout.anchors[target.anchorId];
    if (!anchor) return;
    const radius = this.layout.interactionRadii[target.anchorId] ?? 2.4;
    this.route = walkingRoute(this.layout.navigation, this.player.root.position, anchor, radius);
    this.followDestination = this.route.length > 0;
    if (this.followDestination) this.dialogueCameraTargetAlpha = null;
    if (!this.route.length && !this.activePrompt && Math.hypot(this.player.root.position.x - anchor.x, this.player.root.position.z - anchor.z) >= radius) this.ui.toast("这里暂时走不通，请换个位置再试。");
    this.updateGuidance();
  }

  private openPassport(): void {
    if (this.paused || this.inDialogue || !this.player || !this.layout ||
      this.layout.environmentMode === "LOADING" || this.layout.environmentMode === "FORMAL_REQUIRED_BLOCKED") return;
    this.paused = true;
    this.route = [];
    this.player.stopWalking();
    this.resetControls();
    this.ui.showPassport(this.state.snapshot, (choice) => {
      if (!this.paused || this.disposed || !this.player || !this.layout) return;
      this.travelChoice = choice;
      this.resumeGame();
      this.checkTriggers(this.state.progress);
      this.toggleWalk();
    });
  }

  private pauseGame(): void {
    this.route = [];
    if (this.paused || this.inDialogue || !this.isPlayableStage(this.state.progress.stage)) return;
    this.paused = true;
    this.resetControls();
    this.player?.stopWalking();
    this.ui.showPause(this.state.snapshot, this.preloader.snapshot());
  }

  private resumeGame(): void {
    if (!this.paused) return;
    this.paused = false;
    this.resetControls();
    this.ui.render(this.state.snapshot, this.activePrompt);
    this.updateGuidance();
  }

  private updateSettings(patch: Partial<GameSettings>): void {
    this.state.updateSettings(patch);
    this.audio.updateSettings(this.state.snapshot.settings);
  }

  private checkTriggers(save: GameProgress): void {
    if (!this.player || !this.layout) return;
    const stage = save.stage;
    const position = this.player.root.position;
    const near = (key: string, distance: number) => {
      const anchor = this.layout?.anchors[key];
      const runtimeDistance = this.layout?.interactionRadii[key] ?? distance;
      return Boolean(anchor && Math.hypot(position.x - anchor.x, position.z - anchor.z) < runtimeDistance);
    };
    let nextPrompt: Prompt | undefined;
    if (stage === "harbor") {
      if (near("manhattan", 2.7) && !(this.travelChoice === "memory" && !save.day1.harborMomentSeen && near("harbor_imprint", 2.6))) nextPrompt = { title: "前往曼哈顿", detail: "离开码头，走入城市。", action: () => this.transition("times_square") };
      else if (!save.day1.harborMomentSeen && near("harbor_imprint", 2.6)) nextPrompt = { title: "记录港口印记（可选）", detail: "在信息架前收下第一次望见曼哈顿的记忆。", action: () => { this.state.recordHarborMoment(); this.audio.play("passport"); this.refresh(); this.ui.toast("纽约港印记已收录。"); } };
    }
    if (stage === "times_square") {
      const inDavisRange = near("davis_day1_first_encounter_trigger", this.layout.davisInteractionRadius);
      this.layout.davisActor?.updatePlayerRange(inDavisRange, save.day1.met_davis_day1);
      if (!save.day1.cityCoordinateCollected && near("city_coordinate", 2.6)) nextPrompt = { title: "收下城市坐标", detail: "可选：把第一张纽约便签收进护照。", action: () => { this.state.collectCityCoordinate(); this.audio.play("passport"); this.refresh(); this.ui.toast("纽约坐标已收录。 "); } };
      else if (shouldOfferDavisFirstEncounter({ stage, isInsideTrigger: inDavisRange, metDavis: save.day1.met_davis_day1, experiencedTimesSquare: this.timesSquareExperienced })) {
        if (this.demo && this.demoAutoDavis) { this.startDavisEncounter(); return; }
        nextPrompt = { title: "与 Davis 交谈", detail: "你停在了他的镜头边缘，和他打个招呼吧。", action: () => this.startDavisEncounter() };
      }
      else if (save.day1.met_davis_day1 && near("hotel", 2.8)) nextPrompt = { title: "前往 Heartline Hotel", detail: "今晚的房间已经准备好了。", action: () => this.transition("hotel_lobby") };
    }
    if (stage === "hotel_lobby") {
      if (!save.day1.hotelCheckInComplete && near("checkin", 2.8)) nextPrompt = { title: "办理入住", detail: "领取房卡，结束第一段街头行程。", action: () => { this.state.checkIn(); this.audio.play("checkin"); this.refresh(); this.ui.toast("已领取房卡，前往电梯上楼。"); } };
      else if (save.day1.hotelCheckInComplete && near("elevator", 2.4)) nextPrompt = { title: "乘电梯上楼", detail: "前往你的房间。", action: () => { this.state.enterHotelRoom(); this.audio.play("elevator"); this.transition("hotel_room"); } };
    }
    if (stage === "hotel_room") {
      if (!save.day1.roomSettled && near("settle", 2.4)) nextPrompt = { title: "安顿旅行桌", detail: "收好护照和行李，为第一晚留出片刻安静。", action: () => { this.state.settleRoom(); this.audio.play("checkin"); this.refresh(); this.ui.toast("房间已安顿。 "); } };
      else if (save.day1.roomSettled && !save.day1.windowMomentSeen && near("window", 2.4)) nextPrompt = { title: "查看窗外（可选）", detail: "把纽约的第一晚留在护照里。", action: () => { this.state.seeWindowMoment(); this.refresh(); this.ui.toast("夜间记忆已记录。 "); } };
      else if (save.day1.roomSettled && near("exit", 2.4)) nextPrompt = { title: "结束 Day 1", detail: save.day1.windowMomentSeen ? "结束纽约的第一天。" : "想留下夜景记忆，可以先去窗边。", action: () => this.completeDayOne() };
    }
    // Never offer an unrelated action while walking through another trigger.
    if (this.route.length) {
      const goal = dayOneDestination(save, this.travelChoice);
      if (!goal || !near(goal.anchorId, 2.4)) nextPrompt = undefined;
    }
    if (nextPrompt?.title !== this.activePrompt?.title) {
      this.activePrompt = nextPrompt;
      this.ui.setPrompt(nextPrompt);
    }
  }

  private performInteraction(): void {
    const prompt = this.activePrompt;
    if (!prompt || this.paused || this.inDialogue) return;
    this.resetControls();
    this.route = [];
    this.player?.stopWalking();
    this.player?.playInteraction();
    prompt.action();
  }

  private refresh(): void {
    if (!availableMemory(this.state.progress)) this.travelChoice = "main";
    this.activePrompt = undefined;
    this.ui.render(this.state.snapshot);
    this.updateGuidance();
  }

  private updateGuidance(save: GameProgress = this.state.progress): void {
    if (!this.player || !this.layout) return;
    const target = dayOneDestination(save, this.travelChoice);
    const anchor = target && this.layout.anchors[target.anchorId];
    if (!target || !anchor) {
      this.ui.setGuidance(null);
      return;
    }
    if (this.layout.environmentMode === "FORMAL_REQUIRED_BLOCKED") {
      this.ui.setGuidance("正式场景资产未通过门禁，当前场景已暂停。请查看资源诊断。");
      return;
    }
    const { x, z } = this.player.root.position;
    const from = { x, z, heading: viewHeading(this.camera.alpha) };
    const radius = this.layout.interactionRadii[target.anchorId] ?? 2.4;
    this.trail?.update(from, anchor, radius, !!this.route.length, !this.route.length && this.player.locomotionSpeed > 0, this.route);
    this.ui.setGuidance(formatDayOneGuidance(from, anchor, target.label, radius), {
      bearing: bearingTo(from, anchor),
      arrived: Math.hypot(x - anchor.x, z - anchor.z) < radius,
      walking: this.route.length > 0,
      memory: this.travelChoice === "memory" ? availableMemory(this.state.progress)?.detail : undefined,
    });
  }

  private updateCameraObstruction(target: Vector3, delta: number): void {
    const layout = this.layout;
    if (!layout) return;
    this.cameraObstruction.update(this.scene, this.camera, target, [layout.proxyRoot, layout.formalRoot, layout.reviewRoot], delta);
  }

  private updateFormalInspector(): void {
    if (this.formalInspector) {
      const layout = this.layout;
      const runtimeRenderError = (this.scene.metadata as { runtimeRenderError?: string } | null)?.runtimeRenderError;
      const pendingAnimationBlockers = this.scene._pendingData.map((item) => {
        const candidate = item as { name?: string; url?: string; constructor?: { name?: string } };
        return candidate.name ?? candidate.url ?? candidate.constructor?.name ?? typeof item;
      });
      const animationRuntimeReady = this.scene.isReady() && this.scene.getWaitingItemsCount() === 0 && this.scene._animationTime > 0;
      this.ui.setFormalAssetInspector(formalAssetReadiness.snapshot(), formalAssetReadiness.formal3DReady, layout ? [
        `Environment: ${layout.environmentMode}`,
        `Roots: formal=${layout.formalRoot.isEnabled() ? "ON" : "OFF"} | review=${layout.reviewRoot.isEnabled() ? "ON" : "OFF"} | proxy=${layout.proxyRoot.isEnabled() ? "ON" : "OFF"}`,
        `Scene slot: ${layout.formalSlotId} -> ${layout.formalAssetResult?.readiness ?? "LOADING"}`,
        `Lighting: ${this.stageLighting.currentPreset} | active lights=${this.stageLighting.activeLightCount}`,
        `Runtime: spawn=(${layout.spawn.x.toFixed(1)}, ${layout.spawn.y.toFixed(1)}, ${layout.spawn.z.toFixed(1)})${layout.manifestId === "times_square_day1" ? ` | Davis trigger=${layout.davisInteractionRadius.toFixed(1)}m` : ""}`,
        `Player animation: ${this.player?.animationState ?? "MISSING"} | ${this.player?.formalAnimationDiagnostics ?? "MISSING"}`,
        `Animation runtime: ${animationRuntimeReady ? "PASS" : "WAITING"} | sceneReady=${String(this.scene.isReady())} | pending=${this.scene.getWaitingItemsCount()} | time=${this.scene._animationTime.toFixed(1)}ms | active=${this.scene._activeAnimatables.length}`,
        ...(pendingAnimationBlockers.length ? [`Animation pending: ${pendingAnimationBlockers.join(", ")}`] : []),
        `Render loop: ${runtimeRenderError ? `FAIL ${runtimeRenderError}` : "PASS"}`,
      ] : []);
    }
    if (this.stage4FLobbyReview) {
      const layout = this.layout;
      if (this.state.progress.stage !== "hotel_lobby" || layout?.formalSlotId !== "heartline_lobby") {
        this.ui.clearStage5ReviewInspector();
        return;
      }
      const report = layout.stage4FLobbyReviewReport;
      const summary = this.performance.summary();
      const playerPosition = this.player?.root.getAbsolutePosition();
      const cameraPosition = this.camera.position;
      const nav = layout.navigation.bounds;
      const camera = report?.camera;
      const playerInNavigation = Boolean(playerPosition && playerPosition.x >= nav.minX && playerPosition.x <= nav.maxX && playerPosition.z >= nav.minZ && playerPosition.z <= nav.maxZ);
      const cameraInside = Boolean(camera && cameraPosition.x >= camera.minX && cameraPosition.x <= camera.maxX && cameraPosition.y >= camera.minY && cameraPosition.y <= camera.maxY && cameraPosition.z >= camera.minZ && cameraPosition.z <= camera.maxZ);
      const environmentRoot = layout.environmentMode === "FORMAL" ? layout.formalRoot : layout.reviewRoot;
      const environmentMeshes = environmentRoot.getChildMeshes(false);
      const enabledMeshes = environmentMeshes.filter((mesh) => mesh.isEnabled() && mesh.isVisible && mesh.visibility > 0 && mesh.getTotalVertices() > 0);
      const readyMeshes = enabledMeshes.filter((mesh) => mesh.isReady(true));
      const activeMeshes = this.scene.getActiveMeshes();
      const activeMeshSet = new Set(activeMeshes.data.slice(0, activeMeshes.length));
      const activeEnvironmentMeshes = enabledMeshes.filter((mesh) => activeMeshSet.has(mesh));
      const runtimeRenderError = (this.scene.metadata as { runtimeRenderError?: string } | null)?.runtimeRenderError;
      const drawBudgetPass = summary.maximumDrawCalls > 0 && summary.maximumDrawCalls <= 100;
      const triangleBudgetPass = Boolean(report?.metrics && report.metrics.triangles <= 80000);
      const renderReady = enabledMeshes.length > 0
        && readyMeshes.length === enabledMeshes.length
        && activeEnvironmentMeshes.length > 0
        && this.scene.isReady()
        && !runtimeRenderError
        && drawBudgetPass;
      const anchorErrors = report?.anchors ? Object.entries(report.anchors).map(([id, expected]) => {
        const actual = layout.anchors[id];
        return actual ? Vector3.Distance(actual, new Vector3(expected.x, expected.y, expected.z)) : Number.POSITIVE_INFINITY;
      }) : [];
      const anchorsPass = Boolean(anchorErrors.length) && anchorErrors.every((error) => error <= .02);
      const identityNames = new Set(environmentMeshes.map((mesh) => mesh.name));
      const identityPass = [
        "HEARTLINE_RECEPTION_DESK_BODY",
        "HEARTLINE_RECEPTION_DESK_STONE_TOP",
        "HEARTLINE_RECEPTION_ART_PANEL",
        "HEARTLINE_ELEVATOR_CORE",
        "HEARTLINE_MAIN_CEILING",
        "HEARTLINE_ATRIUM_MEDALLION",
        "HEARTLINE_WINDOW_GLASS_0",
      ].every((name) => identityNames.has(name));
      const metrics = report?.metrics;
      const formalActive = layout.environmentMode === "FORMAL";
      this.ui.setStage5ReviewInspector([
        `STAGE 4F HEARTLINE LOBBY REVIEW: ${report?.state ?? "LOADING"}`,
        `Asset: ${formalActive ? "FORMAL" : "FORMAL_CANDIDATE"} | formalAssetReady: ${formalActive ? "TRUE" : "FALSE"}`,
        `Roots: review=${layout.reviewRoot.isEnabled() ? "ON" : "OFF"} | formal=${layout.formalRoot.isEnabled() ? "ON" : "OFF"} | proxy=${layout.proxyRoot.isEnabled() ? "ON" : "OFF"}`,
        `Import: ${metrics ? `${metrics.loadTimeMs}ms | ${metrics.visibleMeshes} visible | ${metrics.triangles} tris | ${metrics.materials} mats | ${metrics.textures} tex | ${metrics.collisionMeshes} collision` : "pending"}`,
        `Heartline identity: ${identityPass ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"} | locked reference hash: ${report?.lockedVisualReferenceSha256 === "2a21ee6cbdcc7e90e0b99a2bf341e9bba3df306b1f81545e9fc3905a23ecbe32" ? "PASS" : "PENDING"}`,
        `Spawn/Ground: ${report?.spawn?.grounded ? "PASS" : "PENDING"} | Navigation: ${playerInNavigation ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
        `Check-in/Elevator anchors: ${anchorsPass ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"} | Camera bounds: ${cameraInside ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
        `Runtime render: ${renderReady ? "PASS" : "PENDING"} | ready ${readyMeshes.length}/${enabledMeshes.length} | active environment ${activeEnvironmentMeshes.length}`,
        `Desktop performance: ${drawBudgetPass && triangleBudgetPass && summary.minimumFps >= 45 ? "PASS" : "PENDING"} | samples ${summary.samples} | avg ${summary.averageFps} fps | min ${summary.minimumFps} fps | draw max ${summary.maximumDrawCalls}/100 | tris ${metrics?.triangles ?? 0}/80000`,
        `Story/save: stage=${this.state.progress.stage} | check-in=${this.state.progress.day1.hotelCheckInComplete ? "YES" : "NO"} | room-entered=${this.state.progress.day1.hotelRoomEntered ? "YES" : "NO"}`,
        `Player animation: ${this.player?.animationState ?? "MISSING"} | ${this.player?.formalAnimationDiagnostics ?? "MISSING"}`,
        ...(runtimeRenderError ? [`Render error: ${runtimeRenderError}`] : []),
        `Formal Lobby slot: ${layout.formalAssetResult?.readiness ?? "LOADING"}`,
        `Production Visual PASS: BLOCKED (Room/NPC/audio/downstream evidence remain)`,
        ...(report?.errors.length ? report.errors.map((error) => `ERROR: ${error}`) : []),
      ].join("\n"));
      return;
    }
    if (this.stage4EStudyReview) {
      const layout = this.layout;
      if (this.state.progress.stage !== "study" || layout?.formalSlotId !== "butler_study") {
        this.ui.clearStage5ReviewInspector();
        return;
      }
      const report = layout.stage4EStudyReviewReport;
      const summary = this.performance.summary();
      const playerPosition = this.player?.root.getAbsolutePosition();
      const cameraPosition = this.camera.position;
      const nav = layout.navigation.bounds;
      const camera = report?.camera;
      const playerInNavigation = Boolean(playerPosition && playerPosition.x >= nav.minX && playerPosition.x <= nav.maxX && playerPosition.z >= nav.minZ && playerPosition.z <= nav.maxZ);
      const cameraInside = Boolean(camera && cameraPosition.x >= camera.minX && cameraPosition.x <= camera.maxX && cameraPosition.y >= camera.minY && cameraPosition.y <= camera.maxY && cameraPosition.z >= camera.minZ && cameraPosition.z <= camera.maxZ);
      const reviewMeshes = layout.reviewRoot.getChildMeshes(false);
      const enabledReviewMeshes = reviewMeshes.filter((mesh) => mesh.isEnabled() && mesh.isVisible && mesh.visibility > 0 && mesh.getTotalVertices() > 0);
      const readyReviewMeshes = enabledReviewMeshes.filter((mesh) => mesh.isReady(true));
      const activeMeshes = this.scene.getActiveMeshes();
      const activeMeshSet = new Set(activeMeshes.data.slice(0, activeMeshes.length));
      const activeReviewMeshes = enabledReviewMeshes.filter((mesh) => activeMeshSet.has(mesh));
      const runtimeRenderError = (this.scene.metadata as { runtimeRenderError?: string } | null)?.runtimeRenderError;
      const drawBudgetPass = summary.maximumDrawCalls > 0 && summary.maximumDrawCalls <= 120;
      const renderReady = enabledReviewMeshes.length > 0
        && readyReviewMeshes.length === enabledReviewMeshes.length
        && activeReviewMeshes.length > 0
        && !runtimeRenderError
        && drawBudgetPass;
      const anchorErrors = report?.anchors ? Object.entries(report.anchors).map(([id, expected]) => {
        const actual = layout.anchors[id];
        return actual ? Vector3.Distance(actual, new Vector3(expected.x, expected.y, expected.z)) : Number.POSITIVE_INFINITY;
      }) : [];
      const anchorsPass = Boolean(anchorErrors.length) && anchorErrors.every((error) => error <= .02);
      const earthCount = reviewMeshes.filter((mesh) => mesh.name === "STUDY_CANONICAL_GLOBE").length;
      const emblemCount = reviewMeshes.filter((mesh) => mesh.name === "STUDY_CANONICAL_PASSPORT_EMBLEM").length;
      const metrics = report?.metrics;
      this.ui.setStage5ReviewInspector([
        `STAGE 4E BUTLER STUDY REVIEW: ${report?.state ?? "LOADING"}`,
        `Asset: FORMAL_CANDIDATE | formalAssetReady: FALSE`,
        `Roots: review=${layout.reviewRoot.isEnabled() ? "ON" : "OFF"} | formal=${layout.formalRoot.isEnabled() ? "ON" : "OFF"} | proxy=${layout.proxyRoot.isEnabled() ? "ON" : "OFF"}`,
        `Import: ${metrics ? `${metrics.loadTimeMs}ms | ${metrics.visibleMeshes} visible | ${metrics.triangles} tris | ${metrics.materials} mats | ${metrics.textures} tex | ${metrics.collisionMeshes} collision` : "pending"}`,
        `Canonical identity: Earth ${earthCount === 1 ? "PASS" : `FAIL ${earthCount}`} | Passport emblem ${emblemCount === 1 ? "PASS" : `FAIL ${emblemCount}`}`,
        `Spawn/Ground: ${report?.spawn?.grounded ? "PASS" : "PENDING"} | Navigation: ${playerInNavigation ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
        `Passport/Globe anchors: ${anchorsPass ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"} | Camera bounds: ${cameraInside ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
        `Indoor camera: radius ${this.camera.radius.toFixed(1)}m | limits ${this.camera.lowerRadiusLimit?.toFixed(1)}-${this.camera.upperRadiusLimit?.toFixed(1)}m`,
        `Runtime render: ${renderReady ? "PASS" : "PENDING"} | ready ${readyReviewMeshes.length}/${enabledReviewMeshes.length} | active review ${activeReviewMeshes.length}`,
        `Story flags: passport=${this.state.snapshot.passportReceived ? "YES" : "NO"} | globe=${this.state.snapshot.globeActivated ? "YES" : "NO"}`,
        `Desktop performance: ${drawBudgetPass && summary.minimumFps >= 45 ? "PASS" : "PENDING"} | samples ${summary.samples} | avg ${summary.averageFps} fps | min ${summary.minimumFps} fps | draw max ${summary.maximumDrawCalls}/120 | active max ${summary.maximumActiveMeshes}`,
        ...(runtimeRenderError ? [`Render error: ${runtimeRenderError}`] : []),
        `Formal Study slot: ${layout.formalAssetResult?.readiness ?? "LOADING"}`,
        `Production Visual PASS: BLOCKED`,
        ...(report?.errors.length ? report.errors.map((error) => `ERROR: ${error}`) : []),
      ].join("\n"));
      return;
    }
    if (this.stage4DHarborReview) {
      const layout = this.layout;
      if (this.state.progress.stage !== "harbor" || layout?.manifestId !== "new_york_harbor_day1") {
        this.ui.clearStage5ReviewInspector();
        return;
      }
      const report = layout?.stage4DHarborReviewReport;
      const summary = this.performance.summary();
      const playerPosition = this.player?.root.getAbsolutePosition();
      const cameraPosition = this.camera.position;
      const nav = layout?.navigation.bounds;
      const camera = report?.camera;
      const playerInNavigation = Boolean(playerPosition && nav && playerPosition.x >= nav.minX && playerPosition.x <= nav.maxX && playerPosition.z >= nav.minZ && playerPosition.z <= nav.maxZ);
      const cameraInside = Boolean(camera && cameraPosition.x >= camera.minX && cameraPosition.x <= camera.maxX && cameraPosition.y >= camera.minY && cameraPosition.y <= camera.maxY && cameraPosition.z >= camera.minZ && cameraPosition.z <= camera.maxZ);
      const reviewMeshes = layout?.reviewRoot.getChildMeshes(false) ?? [];
      const enabledReviewMeshes = reviewMeshes.filter((mesh) => mesh.isEnabled() && mesh.isVisible && mesh.visibility > 0 && mesh.getTotalVertices() > 0);
      const readyReviewMeshes = enabledReviewMeshes.filter((mesh) => mesh.isReady(true));
      const activeMeshes = this.scene.getActiveMeshes();
      const activeMeshCount = activeMeshes.length;
      const activeMeshSet = new Set(activeMeshes.data.slice(0, activeMeshes.length));
      const activeReviewMeshes = enabledReviewMeshes.filter((mesh) => activeMeshSet.has(mesh));
      const sceneCamera = this.scene.activeCamera;
      const runtimeRenderError = (this.scene.metadata as { runtimeRenderError?: string } | null)?.runtimeRenderError;
      const renderReady = enabledReviewMeshes.length > 0
        && readyReviewMeshes.length === enabledReviewMeshes.length
        && activeReviewMeshes.length > 0
        && this.scene.isReady()
        && summary.maximumDrawCalls > 0;
      const anchorErrors = report?.anchors && layout ? Object.entries(report.anchors).map(([id, expected]) => {
        const actual = layout.anchors[id];
        return actual ? Vector3.Distance(actual, new Vector3(expected.x, expected.y, expected.z)) : Number.POSITIVE_INFINITY;
      }) : [];
      const anchorsPass = Boolean(anchorErrors.length) && anchorErrors.every((error) => error <= .02);
      const metrics = report?.metrics;
      this.ui.setStage5ReviewInspector([
        `STAGE 4D HARBOR REVIEW: ${report?.state ?? "LOADING"}`,
        `Asset: FORMAL_CANDIDATE | formalAssetReady: FALSE`,
        `Roots: review=${layout?.reviewRoot.isEnabled() ? "ON" : "OFF"} | formal=${layout?.formalRoot.isEnabled() ? "ON" : "OFF"} | proxy=${layout?.proxyRoot.isEnabled() ? "ON" : "OFF"}`,
        `Import: ${metrics ? `${metrics.loadTimeMs}ms | ${metrics.visibleMeshes} visible | ${metrics.triangles} tris | ${metrics.materials} mats | ${metrics.textures} tex | ${metrics.collisionMeshes} collision` : "pending"}`,
        `Spawn/Ground: ${report?.spawn?.grounded ? "PASS" : "PENDING"} | Navigation: ${playerInNavigation ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
        `Harbor/Midtown anchors: ${anchorsPass ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"} | Camera bounds: ${cameraInside ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
        `Player: ${playerPosition ? `(${playerPosition.x.toFixed(2)}, ${playerPosition.y.toFixed(2)}, ${playerPosition.z.toFixed(2)})` : "MISSING"} | Camera: (${cameraPosition.x.toFixed(2)}, ${cameraPosition.y.toFixed(2)}, ${cameraPosition.z.toFixed(2)})`,
        `Camera target: (${this.camera.target.x.toFixed(2)}, ${this.camera.target.y.toFixed(2)}, ${this.camera.target.z.toFixed(2)}) | Active camera: ${sceneCamera?.name ?? "NONE"}${sceneCamera === this.camera ? " (GAME)" : " (FOREIGN)"}`,
        `Runtime render: ${renderReady ? "PASS" : "PENDING"} | ready ${readyReviewMeshes.length}/${enabledReviewMeshes.length} | active review ${activeReviewMeshes.length} | scene active ${activeMeshCount}`,
        ...(runtimeRenderError ? [`Render error: ${runtimeRenderError}`] : []),
        `Desktop samples: ${summary.samples} | avg ${summary.averageFps} fps | min ${summary.minimumFps} fps | draw max ${summary.maximumDrawCalls} | active max ${summary.maximumActiveMeshes}`,
        `Formal Harbor slot: ${layout?.formalAssetResult?.readiness ?? "LOADING"}`,
        `Production Visual PASS: BLOCKED`,
        ...(report?.errors.length ? report.errors.map((error) => `ERROR: ${error}`) : []),
      ].join("\n"));
      return;
    }
    if (!this.stage5Review) return;
    const layout = this.layout;
    const report = layout?.stage5ReviewReport;
    const summary = this.performance.summary();
    const playerPosition = this.player?.root.getAbsolutePosition();
    const cameraPosition = this.camera.position;
    const nav = layout?.navigation.bounds;
    const camera = report?.camera;
    const playerInNavigation = Boolean(playerPosition && nav && playerPosition.x >= nav.minX && playerPosition.x <= nav.maxX && playerPosition.z >= nav.minZ && playerPosition.z <= nav.maxZ);
    const cameraInside = Boolean(camera && cameraPosition.x >= camera.minX && cameraPosition.x <= camera.maxX && cameraPosition.y >= camera.minY && cameraPosition.y <= camera.maxY && cameraPosition.z >= camera.minZ && cameraPosition.z <= camera.maxZ);
    const davisPosition = layout?.davisActor?.root.getAbsolutePosition();
    const davisAnchorError = davisPosition && report?.davis ? Vector3.Distance(davisPosition, new Vector3(report.davis.x, report.davis.y, report.davis.z)) : null;
    const metrics = report?.metrics;
    this.ui.setStage5ReviewInspector([
      `STAGE 5 TIMES SQUARE REVIEW: ${report?.state ?? "LOADING"}`,
      `Asset: FORMAL_CANDIDATE | formalAssetReady: FALSE`,
      `Roots: review=${layout?.reviewRoot.isEnabled() ? "ON" : "OFF"} | formal=${layout?.formalRoot.isEnabled() ? "ON" : "OFF"} | proxy=${layout?.proxyRoot.isEnabled() ? "ON" : "OFF"}`,
      `Import: ${metrics ? `${metrics.loadTimeMs}ms | ${metrics.visibleMeshes} visible | ${metrics.triangles} tris | ${metrics.materials} mats | ${metrics.textures} tex` : "pending"}`,
      `Spawn/Ground: ${report?.spawn?.grounded ? "PASS" : "PENDING"} | Navigation: ${playerInNavigation ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
      `Davis anchor: ${davisAnchorError === null ? "PENDING" : davisAnchorError <= .02 ? "PASS" : `FAIL ${davisAnchorError.toFixed(2)}m`} | Ground: ${report?.davis?.grounded ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"} | Trigger: ${report?.davis?.interactionRadius ?? "—"}m`,
      `Camera bounds: ${cameraInside ? "PASS" : report?.state === "READY" ? "FAIL" : "PENDING"}`,
      `Desktop samples: ${summary.samples} | avg ${summary.averageFps} fps | min ${summary.minimumFps} fps | draw max ${summary.maximumDrawCalls} | active max ${summary.maximumActiveMeshes}`,
      `Formal Times Square slot: ${formalAssetReadiness.get("times_square_day1").state}`,
      `Production Visual PASS: BLOCKED`,
      ...(report?.errors.length ? report.errors.map((error) => `ERROR: ${error}`) : []),
    ].join("\n"));
  }

  private startDavisEncounter(): void {
    if (this.state.progress.day1.met_davis_day1) return;
    const davis = this.layout?.davisActor;
    if (!davis || !this.player || !davis.beginDialogue(this.player.root.getAbsolutePosition())) return;
    this.activePrompt = undefined;
    this.inDialogue = true;
    this.resetControls();
    this.player.setAnimation("Dialogue");
    const returnAlpha = this.camera.alpha;
    const returnRadius = this.cameraObstruction.requestedRadius;
    this.dialogueCameraTargetAlpha = returnAlpha - 0.28;
    this.dialogueCameraTargetRadius = Math.max(cameraProfileForStage("times_square").lowerRadiusLimit, returnRadius - 2.8);
    const target = Vector3.Lerp(this.player.root.position, davis.root.getAbsolutePosition(), .45).add(new Vector3(0, 1.2, 0));
    this.updateCameraObstruction(target, 0);
    this.ui.render(this.state.snapshot);
    this.ui.say("Davis", DAVIS_CANONICAL_OPENING, () => {
      this.layout?.davisActor?.concludeDialogue();
      this.state.meetDavis();
      this.inDialogue = false;
      this.resetControls();
      this.player?.setAnimation("Idle");
      this.dialogueCameraTargetAlpha = returnAlpha;
      this.dialogueCameraTargetRadius = returnRadius;
      this.ui.toast("Davis 的首次相遇已记录。 ");
      this.refresh();
    });
  }

  private nycPreviewInfo() {
    const { day, state } = this.campaign.progress;
    const ending = state.endingId ? NYC_ENDINGS[state.endingId] : null;
    const review = state.completedDays.map((d) => {
      const chapter = getCampaignDay(d);
      const decision = chapter.choiceIds.map((id) => {
        if (state.flags.includes("choose_solo_day21") && id === "day27_exclusivity") return "保留独行";
        const choice = getCampaignChoice(id);
        return choice.options.find(option => option.id === state.choices[id])?.label;
      }).filter(Boolean).join(" / ");
      return `Day ${d} · ${chapter.location}${decision ? ` · ${decision}` : ""}`;
    });
    return {
      next: day <= 30 && !ending ? nycEntryLabel(day) : null,
      recap: state.stamps.length > 1 ? `纽约旅行护照：${state.stamps.length} / 30 枚印章。` : "",
      ending,
      review,
    };
  }

  private openNYCPreview(): void {
    if (this.disposed || this.nycPreview || this.demo || !dayOnePreview() || this.state.progress.stage !== "complete") return;
    this.campaign.onDayOneCompleted();
    const progress = this.campaign.progress;
    if (!isNYCPreviewDay(progress.day)) { this.ui.render(this.state.snapshot); return; }
    const { settings, avatar } = this.state.snapshot;
    void this.audio.unlock(settings);
    this.audio.setNYCVenue(NYC_VENUE_VARIANTS[progress.day], settings);
    const host = document.createElement("div");
    host.className = "whp-ui";
    document.body.append(host);
    this.nycHud = host;
    this.ui.setHidden(true);
    this.player = new PlayerController(this.scene, avatar, undefined, this.playerAssetTemplates);
    try { this.nycPreview = new NYCChapterWorld({
      scene: this.scene, camera: this.camera, player: this.player, input: this.input, progress, hudHost: host,
      onExit: () => this.closeNYCPreview(),
      onComplete: next => {
        this.audio.play("completion");
        this.closeNYCPreview();
        if (isNYCPreviewDay(next)) this.openNYCPreview();
      },
      onFootsteps: (distance, seconds) => this.audio.updateFootsteps(distance, seconds),
    }); } catch (error) {
      this.closeNYCPreview();
      this.ui.toast("当前章节暂时无法载入，已保留现有存档。");
      console.error("NYC chapter startup failed", error);
    }
  }

  private closeNYCPreview(render = true): void {
    if (!this.nycHud) return;
    this.nycPreview?.dispose();
    this.nycPreview = null;
    this.nycHud.remove();
    this.nycHud = null;
    this.player?.dispose();
    this.player = null;
    this.input.clearInput();
    if (render) {
      this.ui.setHidden(false);
      this.audio.setStage("complete", this.state.snapshot.settings);
      this.ui.render(this.state.snapshot);
    }
  }

  private completeDayOne(): void {
    if (!this.state.completeDayOne()) {
      this.ui.toast("Day 1 仍缺少关键经历，无法写入护照。 ");
      return;
    }
    this.audio.play("completion");
    // 把既有 Day 1 通关事件同步到 30 天剧情进度（盖第一枚护照印章、解锁 Day 2 数据槽）。
    this.campaign.onDayOneCompleted();
    this.ui.beginTransition("complete");
    this.applyStage("complete");
  }

  private isPlayableStage(stage: GameStage): stage is "study" | "harbor" | "times_square" | "hotel_lobby" | "hotel_room" {
    return ["study", "harbor", "times_square", "hotel_lobby", "hotel_room"].includes(stage);
  }

  private nextPlayableStage(stage: "study" | "harbor" | "times_square" | "hotel_lobby" | "hotel_room"): "study" | "harbor" | "times_square" | "hotel_lobby" | "hotel_room" | null {
    return ({ study: "harbor", harbor: "times_square", times_square: "hotel_lobby", hotel_lobby: "hotel_room", hotel_room: null } as const)[stage];
  }
}
