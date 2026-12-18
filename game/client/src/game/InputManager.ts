/** 黄昏护照：将键盘与触控表达为语义动作，禁止将散乱按键逻辑写入场景。 */
export type MoveVector = { x: number; z: number };
export type CameraVector = { yaw: number; pitch: number };

export class InputManager {
  readonly supportsTouch = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  private keys = new Set<string>();
  private virtualMove: MoveVector = { x: 0, z: 0 };
  private virtualCamera: CameraVector = { yaw: 0, pitch: 0 };
  private interactQueued = false;
  private pauseQueued = false;
  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLElement && event.target.isContentEditable)) return;
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "e", " ", "escape", "p"].includes(key)) {
      event.preventDefault();
    }
    if ((key === "escape" || key === "p") && !event.repeat) this.pauseQueued = true;
    if ((key === "e" || key === " ") && !event.repeat) this.interactQueued = true;
    this.keys.add(key);
  };
  private readonly onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase());
  readonly clearInput = () => { this.keys.clear(); this.virtualMove = { x: 0, z: 0 }; this.virtualCamera = { yaw: 0, pitch: 0 }; this.interactQueued = false; this.pauseQueued = false; };

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.clearInput);
    window.addEventListener("pointercancel", this.clearInput);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  movement(): MoveVector {
    const keyX = Number(this.keys.has("d") || this.keys.has("arrowright")) - Number(this.keys.has("a") || this.keys.has("arrowleft"));
    const keyZ = Number(this.keys.has("s") || this.keys.has("arrowdown")) - Number(this.keys.has("w") || this.keys.has("arrowup"));
    const x = keyX || this.virtualMove.x;
    const z = keyZ || this.virtualMove.z;
    const length = Math.hypot(x, z);
    return length > 1 ? { x: x / length, z: z / length } : { x, z };
  }

  setVirtualMove(move: MoveVector): void {
    this.virtualMove = move;
  }
  setVirtualCamera(camera: CameraVector): void { this.virtualCamera = camera; }
  consumeVirtualCamera(): CameraVector { const result = { ...this.virtualCamera }; this.virtualCamera = { yaw: 0, pitch: 0 }; return result; }
  get isRunning(): boolean { return this.keys.has("shift"); }

  consumeInteract(): boolean {
    const queued = this.interactQueued;
    this.interactQueued = false;
    return queued;
  }

  consumePause(): boolean {
    const queued = this.pauseQueued;
    this.pauseQueued = false;
    return queued;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.clearInput);
    window.removeEventListener("pointercancel", this.clearInput);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.clearInput();
  }

  private readonly onVisibilityChange = () => { if (document.hidden) this.clearInput(); };
}
