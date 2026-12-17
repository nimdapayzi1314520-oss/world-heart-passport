import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { bindTouchControls } from "./CameraInput";
import type { CampaignProgress } from "./CampaignProgress";
import { getCampaignChoice, getCampaignDay } from "./CampaignScript";
import { cameraRelativeMove } from "./DayOneGuidance";
import type { InputManager } from "./InputManager";
import { createNavigationRuntime } from "./NavigationSystem";
import { createNYCPreviewVenue } from "./NYCPreviewVenues";
import { createNYCExtraVenue } from "./NYCExtraVenueKit";
import { getNYCChapterNarrative } from "./NYCChapterNarrative";
import { NYC_VENUE_VARIANTS } from "./NYCChapterMap";
import { dressNYCChapter } from "./NYCChapterScenery";
import { isNYCPreviewDay } from "./NYCPreviewProgress";
import { followRoute, walkingRoute } from "./DayOneWalk";
import type { PlayerController } from "./PlayerController";

export interface NYCChapterWorldOptions {
  scene: Scene;
  camera: ArcRotateCamera;
  player: PlayerController;
  input: InputManager;
  progress: CampaignProgress;
  hudHost: HTMLElement;
  onComplete: (nextDay: number) => void;
  onExit: () => void;
  onFootsteps?: (distance: number, delta: number) => void;
}

const INTERACTION_RADIUS = 1.7;
type Venue = ReturnType<typeof createNYCPreviewVenue>;
type Anchor = Venue["points"][number];

export class NYCChapterWorld {
  private readonly day: number;
  private readonly narrative: ReturnType<typeof getNYCChapterNarrative> | null;
  private readonly guide = document.createElement("button");
  private route: {x: number; z: number}[] = [];
  private nextPoint: Anchor | undefined;
  private readonly venue: Venue;
  private readonly releaseDecor: () => void;
  private readonly navigation: ReturnType<typeof createNavigationRuntime>;
  private readonly panel = document.createElement("section");
  private readonly list = document.createElement("ul");
  private readonly status = document.createElement("p");
  private readonly note = document.createElement("p");
  private readonly action = document.createElement("button");
  private readonly choices = document.createElement("div");
  private readonly complete = document.createElement("button");
  private readonly touch?: ReturnType<typeof bindTouchControls>;
  private readonly originalCamera: { alpha: number; beta: number; radius: number; target: Vector3; lowerRadiusLimit: number | null; upperRadiusLimit: number | null };
  private readonly previousPlayerPosition: Vector3;
  private readonly previousPlayerRotation: Vector3;
  private near: Anchor | undefined;
  private lastHint = "";
  private disposed = false;
  private finished = false;

  constructor(private readonly o: NYCChapterWorldOptions) {
    const { scene, camera, player, progress, input, hudHost } = o;
    const day = progress.day;
    if (!isNYCPreviewDay(day)) throw new RangeError("NYC preview is available on Days 2–30 only");
    this.day = day;
    const snapshot = progress.state;
    const narrative = day >= 4 ? getNYCChapterNarrative(day, snapshot.flags, snapshot.choices) : null;
    this.narrative = narrative;
    const chapter = getCampaignDay(day);
    this.venue = day === 2 || day === 3 ? createNYCPreviewVenue(scene, day)
      : createNYCExtraVenue(scene, day, { variant: NYC_VENUE_VARIANTS[day], title: chapter.location,
          subtitle: chapter.theme, points: narrative!.points });
    const venue = this.venue;
    this.releaseDecor = dressNYCChapter(scene, venue.root, day);
    this.navigation = createNavigationRuntime({
      mode: "ENGINEERING_BOUNDS", bounds: venue.bounds, blockedZones: [...venue.obstacles],
    });
    this.originalCamera = { alpha: camera.alpha, beta: camera.beta, radius: camera.radius, target: camera.target.clone(), lowerRadiusLimit: camera.lowerRadiusLimit, upperRadiusLimit: camera.upperRadiusLimit };
    this.previousPlayerPosition = player.root.position.clone();
    this.previousPlayerRotation = player.root.rotation.clone();
    player.place(new Vector3(venue.spawn.x, 0, venue.spawn.z));
    camera.alpha = -Math.PI / 2;
    camera.beta = 1.08;
    camera.lowerRadiusLimit = 7.5;
    camera.upperRadiusLimit = 9.5;
    camera.radius = 8.2;
    camera.setTarget(player.root.position.add(new Vector3(0, 1.1, 0)), false, true, true);
    input.clearInput();

    this.panel.className = "nyc-chapter-preview";
    this.panel.dataset.day = String(day);
    Object.assign(this.panel.style, {
      position: "absolute", top: "max(12px, env(safe-area-inset-top))", right: "12px",
      width: "min(330px, calc(100% - 24px))", maxHeight: input.supportsTouch ? "61%" : "calc(100% - 24px)",
      overflow: "auto", boxSizing: "border-box", padding: "14px", pointerEvents: "auto",
      background: "rgba(21, 31, 36, .92)", border: "1px solid #748b86", borderRadius: "14px",
      font: "14px/1.35 system-ui, sans-serif", color: "#ecf0e5",
    });
    this.panel.setAttribute("aria-label", "纽约 3D 开发预览");
    const title = document.createElement("h2");
    title.textContent = `Day ${day} · ${venue.title}`;
    title.style.margin = "0 0 4px";
    const subtitle = document.createElement("p");
    subtitle.textContent = `${venue.subtitle} · 3D 灰盒开发版`;
    subtitle.style.margin = "0 0 8px";
    this.list.style.paddingLeft = "18px";
    this.status.setAttribute("aria-live", "polite");
    this.note.setAttribute("role", "status");
    this.action.textContent = "调查（E）";
    this.action.addEventListener("click", () => this.interact());
    this.complete.textContent = "盖章并完成本日";
    this.complete.addEventListener("click", () => this.finish());
    const exit = document.createElement("button");
    exit.textContent = "返回入口";
    exit.addEventListener("click", () => o.onExit());
    const intro = document.createElement("p");
    if (narrative) intro.textContent = narrative.intro;
    intro.hidden = !narrative;
    this.guide.type = "button";
    this.guide.textContent = "步行去调查点";
    this.guide.addEventListener("click", () => this.guideTo(this.nextPoint));
    this.panel.append(title, subtitle, intro, this.list, this.status, this.guide, this.action, this.note, this.choices, this.complete, exit);
    hudHost.append(this.panel);

    if (input.supportsTouch) {
      const pad = document.createElement("div");
      pad.className = "nyc-chapter-touch";
      Object.assign(pad.style, { position: "absolute", bottom: "max(14px, env(safe-area-inset-bottom))", left: "12px", pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(3, 44px)", gap: "5px" });
      for (const [label, direction, col, row] of [["↑", "0,-1", "2", "1"], ["←", "-1,0", "1", "2"], ["↓", "0,1", "2", "2"], ["→", "1,0", "3", "2"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.move = direction;
        Object.assign(button.style, { gridColumn: col, gridRow: row, height: "44px", touchAction: "none", borderRadius: "8px", fontSize: "24px" });
        pad.append(button);
      }
      this.panel.after(pad);
      this.touch = bindTouchControls(pad, input);
      this.pad = pad;
    }
    this.renderProgress();
    this.update(0);
  }

  private pad?: HTMLElement;

  update(delta: number): void {
    if (this.disposed || this.finished) return;
    const { camera, player, input } = this.o;
    const position = player.root.position;
    const x = position.x;
    const z = position.z;
    const dt = Math.max(0, Math.min(.05, delta));
    const movement = cameraRelativeMove(input.movement(), camera.alpha);
    if (movement.x || movement.z) this.route = [];
    if (this.route.length) followRoute(player, this.navigation, this.route, dt);
    else player.update(dt, movement, this.navigation, input.isRunning);
    this.o.onFootsteps?.(Math.hypot(position.x - x, position.z - z), dt);
    const desired = position.add(new Vector3(0, 1.1, 0));
    camera.setTarget(Vector3.Lerp(camera.target, desired, 1 - Math.exp(-10 * dt)), false, true, true);
    const checked = this.o.progress.previewInvestigations;
    const pending = this.venue.points.filter(point => !checked.includes(point.id));
    const closest = pending.reduce<Anchor | undefined>((best, point) => !best || this.distance(point) < this.distance(best) ? point : best, undefined);
    this.nextPoint = closest;
    this.near = closest && this.distance(closest) <= INTERACTION_RADIUS ? closest : undefined;
    this.guide.disabled = !closest || !!this.near;
    const hint = this.near ? `已靠近：${this.near.title}`
      : closest ? `最近调查点：${closest.title}（${this.direction(closest)} · 约 ${Math.ceil(this.distance(closest))} 米） · WASD / 方向键`
      : "调查完成。";
    if (hint !== this.lastHint) { this.lastHint = hint; this.status.textContent = hint; }
    this.action.disabled = !this.near;
    if (input.consumeInteract()) this.interact();
  }

  private guideTo(point: Anchor | undefined): void {
    if (!point || this.disposed || this.finished) return;
    if (this.o.progress.previewInvestigations.includes(point.id)) {
      this.note.textContent = point.detail;
      return;
    }
    if (this.distance(point) <= INTERACTION_RADIUS) return;
    this.route = walkingRoute(this.navigation, this.o.player.root.position, point, INTERACTION_RADIUS);
    if (!this.route.length) this.note.textContent = "这边暂时走不通，先绕开前方障碍。";
  }

  private direction(point: Anchor): string {
    const { x, z } = this.o.player.root.position;
    const forward = cameraRelativeMove({ x: 0, z: -1 }, this.o.camera.alpha);
    const right = cameraRelativeMove({ x: 1, z: 0 }, this.o.camera.alpha);
    const ahead = (point.x - x) * forward.x + (point.z - z) * forward.z;
    const lateral = (point.x - x) * right.x + (point.z - z) * right.z;
    return Math.abs(ahead) >= Math.abs(lateral)
      ? (ahead >= 0 ? "前方" : "后方")
      : (lateral >= 0 ? "右侧" : "左侧");
  }

  private distance(point: Anchor): number {
    const { x, z } = this.o.player.root.position;
    return Math.hypot(x - point.x, z - point.z);
  }

  private interact(): void {
    if (this.disposed || this.finished || !this.near || this.distance(this.near) > INTERACTION_RADIUS) return;
    const point = this.near;
    const result = this.o.progress.investigatePreview(point.id);
    if (!result.ok) { this.note.textContent = result.reason ?? "调查未保存，请重试。"; return; }
    this.o.player.playInteraction();
    this.note.textContent = point.detail;
    this.route = [];
    this.o.player.stopWalking();
    this.near = undefined;
    this.action.disabled = true;
    this.renderProgress();
  }

  private renderProgress(): void {
    const { progress } = this.o;
    const recorded = progress.previewInvestigations;
    this.list.replaceChildren(...this.venue.points.map(point => {
      const li = document.createElement("li");
      const waypoint = document.createElement("button");
      waypoint.type = "button";
      waypoint.textContent = `${recorded.includes(point.id) ? "✓" : "○"} ${point.title}`;
      waypoint.style.cssText = "border:0; background:transparent; color:inherit; cursor:pointer; text-align:left; font:inherit;";
      waypoint.addEventListener("click", () => this.guideTo(point));
      li.append(waypoint);
      return li;
    }));
    const finishedPoints = this.venue.points.every(point => recorded.includes(point.id));
    const choices = getCampaignDay(this.day).choiceIds.map(getCampaignChoice);
    const snapshot = progress.state;
    const selections = snapshot.choices;
    const solo = snapshot.flags.includes("choose_solo_day21");
    this.choices.replaceChildren();
    if (finishedPoints && this.narrative?.followUp) {
      const line = document.createElement("p");
      line.textContent = this.narrative.followUp;
      this.choices.append(line);
    }
    if (finishedPoints) for (const choice of choices) {
      const line = document.createElement("p");
      const soloLabel = solo && choice.id === "day25_plan" ? "写下你自己的下一站"
        : solo && choice.id === "day27_exclusivity" ? "保留独行，不写入排他关系" : null;
      line.textContent = soloLabel ?? choice.prompt;
      const available = solo && choice.id === "day25_plan" ? choice.options.filter(option => option.id === "day25_independent")
        : solo && choice.id === "day27_exclusivity" ? choice.options.filter(option => option.id === "day27_decline") : choice.options;
      this.choices.append(line);
      const selected = selections[choice.id];
      if (selected) {
        const done = document.createElement("p");
        done.textContent = `已记录：${soloLabel ?? choice.options.find(option => option.id === selected)?.label ?? "已选择"}`;
        this.choices.append(done);
      } else for (const option of available) {
        const button = document.createElement("button");
        button.textContent = soloLabel ?? option.label;
        button.addEventListener("click", () => {
          const response = progress.recordPreviewChoice(choice.id, option.id);
          if (response.ok) this.renderProgress();
          else this.note.textContent = response.reason ?? "选择未记录";
        });
        this.choices.append(button);
      }
    }
    this.complete.disabled = !finishedPoints || !choices.every(choice => !!selections[choice.id]);
  }

  private finish(): void {
    if (this.disposed || this.finished || this.complete.disabled) return;
    const result = this.o.progress.finishPreviewDay();
    if (!result.ok) { this.note.textContent = result.reason ?? "无法完成本日"; return; }
    this.finished = true;
    this.o.onComplete(this.o.progress.day);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.touch?.dispose();
    this.pad?.remove();
    this.panel.remove();
    this.venue.dispose();
    this.releaseDecor();
    const { camera, input, player } = this.o;
    player.place(this.previousPlayerPosition);
    player.root.rotation.copyFrom(this.previousPlayerRotation);
    player.stopWalking();
    const previous = this.originalCamera;
    camera.lowerRadiusLimit = previous.lowerRadiusLimit;
    camera.upperRadiusLimit = previous.upperRadiusLimit;
    camera.setTarget(previous.target, false, true, true);
    camera.alpha = previous.alpha;
    camera.beta = previous.beta;
    camera.radius = previous.radius;
    input.clearInput();
  }
}
