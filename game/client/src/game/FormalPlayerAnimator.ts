/** Stage 2: runtime playback and cross-fades for an accepted formal player only. */
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { FormalAnimationStateMachine, type FormalAnimationState } from "./FormalAnimationStateMachine";

type ActiveTransition = { from: AnimationGroup; to: AnimationGroup; elapsed: number; duration: number };

export class FormalPlayerAnimator {
  private readonly groups: Map<string, AnimationGroup>;
  private readonly machine: FormalAnimationStateMachine;
  private current: AnimationGroup | null = null;
  private transition: ActiveTransition | null = null;
  private disposed = false;

  constructor(animationGroups: AnimationGroup[]) {
    this.groups = new Map(animationGroups.map((group) => [group.name.trim().toLowerCase(), group]));
    this.machine = new FormalAnimationStateMachine(animationGroups.map((group) => group.name));
    animationGroups.forEach((group) => {
      // The glTF loader may auto-start a group. Clear every imported playback
      // before choosing the canonical initial state so two clips never fight
      // over the same skeleton.
      group.stop(true);
      group.enableBlending = true;
      group.blendingSpeed = .08;
    });
    this.play("Idle");
  }

  get state(): FormalAnimationState { return this.machine.state; }

  get diagnostics(): string {
    const first = this.current?.animatables[0];
    return `current=${this.current?.name ?? "none"} | playing=${this.current?.isPlaying ? "YES" : "NO"} | frame=${first ? first.masterFrame.toFixed(1) : "-"}`;
  }

  /** Matches the authored foot cycle to actual horizontal travel speed. */
  setLocomotionSpeed(metersPerSecond: number, state: "Walk" | "Run"): void {
    const group = this.groups.get(state.toLowerCase());
    if (!group) return;
    const authoredSpeed = state === "Run" ? 5.2 : 3.25;
    group.speedRatio = Math.max(state === "Run" ? .78 : .62, Math.min(1.18, metersPerSecond / authoredSpeed));
  }

  play(state: FormalAnimationState): boolean {
    if (this.disposed) return false;
    const result = this.machine.request(state);
    if (!result.accepted) return false;
    const next = this.groups.get(state.toLowerCase());
    if (!next) return false;
    if (this.current === next && next.isPlaying) return true;

    const previous = this.current;
    this.transition = null;
    next.stop(true);
    next.start(state !== "Interact");
    next.setWeightForAllAnimatables(previous && result.durationSeconds > 0 ? 0 : 1);
    if (previous && previous !== next && result.durationSeconds > 0) {
      this.transition = { from: previous, to: next, elapsed: 0, duration: result.durationSeconds };
    } else if (previous && previous !== next) {
      previous.stop(true);
    }
    this.current = next;
    if (state === "Interact") next.onAnimationGroupEndObservable.addOnce(() => { if (!this.disposed) this.play("Idle"); });
    return true;
  }

  update(deltaSeconds: number): void {
    const transition = this.transition;
    if (!transition) return;
    transition.elapsed = Math.min(transition.duration, transition.elapsed + deltaSeconds);
    const amount = transition.duration > 0 ? transition.elapsed / transition.duration : 1;
    transition.from.setWeightForAllAnimatables(1 - amount);
    transition.to.setWeightForAllAnimatables(amount);
    if (amount >= 1) {
      transition.from.stop(true);
      transition.to.setWeightForAllAnimatables(1);
      this.transition = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.transition = null;
    this.groups.forEach((group) => group.stop(true));
    this.current = null;
  }
}
