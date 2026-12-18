import { describe, expect, it, onTestFinished, vi } from "vitest";
import { bindTouchControls } from "../src/game/CameraInput";
import { InputManager } from "../src/game/InputManager";

class Pad extends EventTarget {
  dataset = { move: "0,-1" };
  captured: number | null = null;
  setPointerCapture(id: number) { this.captured = id; }
  hasPointerCapture(id: number) { return this.captured === id; }
  releasePointerCapture() { this.captured = null; }
  send(type: string, pointerId: number, clientX = 0, clientY = 0) {
    this.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY, button: 0 }));
  }
}

function pads() {
  vi.stubGlobal("window", Object.assign(new EventTarget(), { ontouchstart: null }));
  vi.stubGlobal("document", new EventTarget());
  const input = new InputManager();
  const move = new Pad(), look = new Pad();
  const root = { querySelectorAll: (selector: string) => [selector === "[data-move]" ? move : look] };
  const controls = bindTouchControls(root as unknown as HTMLElement, input);
  onTestFinished(() => {
    controls.dispose();
    input.dispose();
    vi.unstubAllGlobals();
  });
  return { input, move, look, controls };
}

describe("travel touch controls", () => {
  it("consumes all drag samples once, even when lifted within the frame", () => {
    const { input, look } = pads();
    look.send("pointerdown", 1, 10, 12);
    look.send("pointermove", 1, 15, 16);
    look.send("pointermove", 1, 26, 10);
    look.send("pointerup", 1, 26, 10);
    look.send("lostpointercapture", 1);
    expect(input.consumeVirtualCamera()).toEqual({ yaw: 16, pitch: -2 });
    expect(input.consumeVirtualCamera()).toEqual({ yaw: 0, pitch: 0 });
  });

  it.each(["pointercancel", "lostpointercapture"])("isolates the two owners on %s", type => {
    const { input, move, look } = pads();
    move.send("pointerdown", 1);
    look.send("pointerdown", 2);
    look.send("pointerdown", 3);
    look.send("pointermove", 3, 900);
    look.send(type, 3);
    look.send("pointermove", 2, 4);
    expect(input.consumeVirtualCamera().yaw).toBe(4);
    look.send("pointermove", 2, 14);
    look.send(type, 2);
    look.send("pointermove", 2, 40);
    expect(input.consumeVirtualCamera().yaw).toBe(0);
    expect(input.movement().z).toBe(-1);
    move.send(type, 1);
    expect(input.movement().z).toBe(0);
  });

  it("drops held gestures on orientation reset and unbinds an old dialogue HUD", () => {
    const { input, move, look, controls } = pads();
    move.send("pointerdown", 1);
    look.send("pointerdown", 2);
    look.send("pointermove", 2, 12);
    controls.reset();
    expect([move.captured, look.captured]).toEqual([null, null]);
    look.send("pointermove", 2, 300);
    expect(input.consumeVirtualCamera().yaw).toBe(0);
    expect(input.movement().z).toBe(0);
    move.send("pointerdown", 4);
    expect(input.movement().z).toBe(-1);
    controls.dispose();
    move.send("pointerdown", 5);
    expect(input.movement().z).toBe(0);
  });
});
