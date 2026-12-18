/** M3.5：正式动画剪辑到位后使用的可配置状态机；缺剪辑会被报告，不会伪造动作。 */
export type FormalAnimationState = "Idle" | "Walk" | "Run" | "Interact" | "Dialogue";
export type AnimationTransition = { from: FormalAnimationState; to: FormalAnimationState; durationSeconds: number };
export type AnimationTransitionResult = { accepted: boolean; state: FormalAnimationState; durationSeconds: number; missingClip?: FormalAnimationState };

const defaults: Record<FormalAnimationState, Partial<Record<FormalAnimationState, number>>> = {
  Idle: { Walk: .24, Run: .24, Interact: .2, Dialogue: .28 },
  Walk: { Idle: .24, Run: .22, Dialogue: .3 },
  Run: { Idle: .25, Walk: .22, Dialogue: .32 },
  Interact: { Idle: .2 },
  Dialogue: { Idle: .28 },
};

export class FormalAnimationStateMachine {
  private current: FormalAnimationState = "Idle";
  private readonly clips: Set<string>;

  constructor(clipNames: string[], private readonly transitions = defaults) { this.clips = new Set(clipNames.map((name) => name.toLowerCase())); }
  get state(): FormalAnimationState { return this.current; }
  get detectedClips(): string[] { return Array.from(this.clips); }
  hasClip(state: FormalAnimationState): boolean { return this.clips.has(state.toLowerCase()); }

  request(next: FormalAnimationState): AnimationTransitionResult {
    if (!this.hasClip(next)) return { accepted: false, state: this.current, durationSeconds: 0, missingClip: next };
    if (!this.hasClip(this.current)) return { accepted: false, state: this.current, durationSeconds: 0, missingClip: this.current };
    const durationSeconds = this.transitions[this.current][next];
    if (durationSeconds === undefined && this.current !== next) return { accepted: false, state: this.current, durationSeconds: 0 };
    this.current = next;
    return { accepted: true, state: this.current, durationSeconds: durationSeconds ?? 0 };
  }
}
