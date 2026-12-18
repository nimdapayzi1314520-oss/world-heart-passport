/** M3.5：正式 Davis 到位后的互动生命周期；保留既有 Day 1 文本与存档提交时机。 */
export type DavisInteractionPhase = "IDLE" | "PROMPT" | "DIALOGUE" | "COMPLETE";
export class FormalDavisInteraction {
  private phase: DavisInteractionPhase = "IDLE";
  get state(): DavisInteractionPhase { return this.phase; }
  updatePlayerRange(isInsideRadius: boolean, metDavis: boolean): DavisInteractionPhase {
    if (metDavis) return this.phase = "COMPLETE";
    if (this.phase === "IDLE" && isInsideRadius) this.phase = "PROMPT";
    if (this.phase === "PROMPT" && !isInsideRadius) this.phase = "IDLE";
    return this.phase;
  }
  begin(): boolean { if (this.phase !== "PROMPT") return false; this.phase = "DIALOGUE"; return true; }
  conclude(): boolean { if (this.phase !== "DIALOGUE") return false; this.phase = "COMPLETE"; return true; }
  reset(): void { this.phase = "IDLE"; }
}
