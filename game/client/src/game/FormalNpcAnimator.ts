/** Reusable formal-NPC playback for actors whose accepted contract is Idle <-> Dialogue. */
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { FormalAnimationStateMachine } from "./FormalAnimationStateMachine";

export type FormalNpcAnimationState = "Idle" | "Dialogue";
type ActiveTransition = { from: AnimationGroup; to: AnimationGroup; elapsed: number; duration: number };

export class FormalNpcAnimator {
  private readonly groups: Map<string, AnimationGroup>;
  private readonly machine: FormalAnimationStateMachine;
  private current: AnimationGroup | null = null;
  private transition: ActiveTransition | null = null;
  private disposed = false;

  constructor(animationGroups: AnimationGroup[]) {
    this.groups = new Map(animationGroups.map((group) => [group.name.trim().toLowerCase(), group]));
    this.machine = new FormalAnimationStateMachine(animationGroups.map((group) => group.name));
    animationGroups.forEach((group) => {
      // Imported glTF groups can already be playing. Normalize the skeleton to
      // one controlled state before starting the accepted Idle clip.
      group.stop(true);
      group.enableBlending = true;
      group.blendingSpeed = .08;
    });
    this.play("Idle");
  }

  get state(): FormalNpcAnimationState { return this.machine.state as FormalNpcAnimationState; }

  play(state: FormalNpcAnimationState): boolean {
    if (this.disposed) return false;
    const result = this.machine.request(state);
    if (!result.accepted) return false;
    const next = this.groups.get(state.toLowerCase());
    if (!next) return false;
    if (this.current === next && next.isPlaying) return true;

    const previous = this.current;
    this.transition = null;
    next.stop(true);
    next.start(true);
    next.setWeightForAllAnimatables(previous && result.durationSeconds > 0 ? 0 : 1);
    if (previous && previous !== next && result.durationSeconds > 0) {
      this.transition = { from: previous, to: next, elapsed: 0, duration: result.durationSeconds };
    } else if (previous && previous !== next) {
      previous.stop(true);
    }
    this.current = next;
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
