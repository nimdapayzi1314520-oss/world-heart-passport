import { describe, expect, it, vi } from "vitest";
import {
  capDevicePixelRatio,
  createBabylonCanvasResizeCoordinator,
} from "../src/game/BabylonCanvasResize";

class FrameQueue {
  private nextId = 1;
  private readonly callbacks = new Map<number, FrameRequestCallback>();

  readonly request = (callback: FrameRequestCallback): number => {
    const id = this.nextId++;
    this.callbacks.set(id, callback);
    return id;
  };

  readonly cancel = (id: number): void => {
    this.callbacks.delete(id);
  };

  flush(): void {
    const batch = [...this.callbacks.entries()];
    this.callbacks.clear();
    batch.forEach(([, callback]) => callback(16));
  }

  get size(): number { return this.callbacks.size; }
}

describe("Babylon canvas resize coordinator", () => {
  it("normalizes unusable DPR values and caps high-density displays", () => {
    expect(capDevicePixelRatio(3)).toBe(2);
    expect(capDevicePixelRatio(1.5)).toBe(1.5);
    expect(capDevicePixelRatio(Number.NaN)).toBe(1);
    expect(capDevicePixelRatio(4, 1.5)).toBe(1.5);
  });

  it("resizes immediately, follows settling frames and coalesces every viewport signal", () => {
    const canvas = {} as HTMLCanvasElement;
    const windowTarget = new EventTarget();
    const documentTarget = new EventTarget();
    const visualViewportTarget = new EventTarget();
    const orientationTarget = new EventTarget();
    const frames = new FrameQueue();
    const resize = vi.fn();
    const setHardwareScalingLevel = vi.fn();
    let devicePixelRatio = 4;
    let observer: FakeResizeObserver | null = null;

    class FakeResizeObserver {
      readonly observe = vi.fn();
      readonly disconnect = vi.fn();

      constructor(private readonly callback: ResizeObserverCallback) {
        observer = this;
      }

      unobserve(): void {}

      trigger(): void {
        this.callback([], this as unknown as ResizeObserver);
      }
    }

    const coordinator = createBabylonCanvasResizeCoordinator(canvas, { resize, setHardwareScalingLevel }, {
      maxDevicePixelRatio: 2,
      windowTarget,
      documentTarget,
      visualViewportTarget,
      orientationTarget,
      resizeObserverConstructor: FakeResizeObserver as unknown as typeof ResizeObserver,
      requestAnimationFrame: frames.request,
      cancelAnimationFrame: frames.cancel,
      readDevicePixelRatio: () => devicePixelRatio,
    });

    expect(setHardwareScalingLevel).toHaveBeenCalledWith(.5);
    expect(resize).toHaveBeenCalledTimes(1);
    expect(resize).toHaveBeenLastCalledWith(true);
    expect(observer).not.toBeNull();
    expect((observer as unknown as FakeResizeObserver).observe).toHaveBeenCalledWith(canvas);

    frames.flush();
    frames.flush();
    expect(resize).toHaveBeenCalledTimes(3);
    expect(frames.size).toBe(0);

    devicePixelRatio = 1.5;
    windowTarget.dispatchEvent(new Event("resize"));
    windowTarget.dispatchEvent(new Event("orientationchange"));
    visualViewportTarget.dispatchEvent(new Event("resize"));
    documentTarget.dispatchEvent(new Event("fullscreenchange"));
    orientationTarget.dispatchEvent(new Event("change"));
    (observer as unknown as FakeResizeObserver).trigger();
    expect(frames.size).toBe(1);

    frames.flush();
    frames.flush();
    expect(setHardwareScalingLevel).toHaveBeenLastCalledWith(1 / 1.5);
    expect(setHardwareScalingLevel).toHaveBeenCalledTimes(2);
    expect(resize).toHaveBeenCalledTimes(5);

    windowTarget.dispatchEvent(new Event("resize"));
    expect(frames.size).toBe(1);
    coordinator.dispose();
    expect(frames.size).toBe(0);
    expect((observer as unknown as FakeResizeObserver).disconnect).toHaveBeenCalledOnce();
    windowTarget.dispatchEvent(new Event("resize"));
    expect(frames.size).toBe(0);
  });
});
