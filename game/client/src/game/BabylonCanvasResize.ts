/**
 * Keeps a Babylon render surface aligned with its CSS canvas size.
 *
 * Browser chrome, orientation and fullscreen transitions can settle over more
 * than one frame, so a resize signal is deliberately followed for two frames.
 */

export interface BabylonResizeEngine {
  resize(forceSetSize?: boolean): void;
  setHardwareScalingLevel(level: number): void;
}

interface ResizeEventTarget {
  addEventListener(type: string, listener: EventListener): void;
  removeEventListener(type: string, listener: EventListener): void;
}

export interface BabylonCanvasResizeOptions {
  /** Caps render resolution without changing the canvas' CSS size. */
  maxDevicePixelRatio?: number;
  /** Test seams; browser defaults are used when omitted. */
  windowTarget?: ResizeEventTarget | null;
  documentTarget?: ResizeEventTarget | null;
  visualViewportTarget?: ResizeEventTarget | null;
  orientationTarget?: ResizeEventTarget | null;
  resizeObserverConstructor?: typeof ResizeObserver | null;
  requestAnimationFrame?: (callback: FrameRequestCallback) => number;
  cancelAnimationFrame?: (handle: number) => void;
  readDevicePixelRatio?: () => number;
}

export interface BabylonCanvasResizeCoordinator {
  /** Runs immediately, then follows the layout for the next two frames. */
  requestResize(): void;
  dispose(): void;
}

const SETTLING_FRAME_COUNT = 2;
const DEFAULT_MAX_DEVICE_PIXEL_RATIO = 2;

export function capDevicePixelRatio(value: number, maximum = DEFAULT_MAX_DEVICE_PIXEL_RATIO): number {
  const safeMaximum = Number.isFinite(maximum) && maximum >= 1 ? maximum : DEFAULT_MAX_DEVICE_PIXEL_RATIO;
  const safeValue = Number.isFinite(value) && value >= 1 ? value : 1;
  return Math.min(safeValue, safeMaximum);
}

export function createBabylonCanvasResizeCoordinator(
  canvas: HTMLCanvasElement,
  engine: BabylonResizeEngine,
  options: BabylonCanvasResizeOptions = {},
): BabylonCanvasResizeCoordinator {
  const browserWindow = typeof window === "undefined" ? null : window;
  const browserDocument = typeof document === "undefined" ? null : document;
  const windowTarget = options.windowTarget === undefined ? browserWindow : options.windowTarget;
  const documentTarget = options.documentTarget === undefined ? browserDocument : options.documentTarget;
  const visualViewportTarget = options.visualViewportTarget === undefined
    ? browserWindow?.visualViewport ?? null
    : options.visualViewportTarget;
  const orientationTarget = options.orientationTarget === undefined
    ? browserWindow?.screen?.orientation ?? null
    : options.orientationTarget;
  const ResizeObserverConstructor = options.resizeObserverConstructor === undefined
    ? (typeof ResizeObserver === "undefined" ? null : ResizeObserver)
    : options.resizeObserverConstructor;
  const requestFrame = options.requestAnimationFrame
    ?? browserWindow?.requestAnimationFrame?.bind(browserWindow)
    ?? ((callback: FrameRequestCallback) => globalThis.setTimeout(() => callback(Date.now()), 16) as unknown as number);
  const cancelFrame = options.cancelAnimationFrame
    ?? browserWindow?.cancelAnimationFrame?.bind(browserWindow)
    ?? ((handle: number) => globalThis.clearTimeout(handle));
  const readDevicePixelRatio = options.readDevicePixelRatio
    ?? (() => browserWindow?.devicePixelRatio ?? 1);

  let disposed = false;
  let pendingFrame: number | null = null;
  let settlingFrames = 0;
  let lastHardwareScalingLevel = Number.NaN;

  const resizeNow = (): void => {
    if (disposed) return;
    const cappedRatio = capDevicePixelRatio(readDevicePixelRatio(), options.maxDevicePixelRatio);
    const hardwareScalingLevel = 1 / cappedRatio;
    if (!Number.isFinite(lastHardwareScalingLevel) || Math.abs(hardwareScalingLevel - lastHardwareScalingLevel) > 0.001) {
      engine.setHardwareScalingLevel(hardwareScalingLevel);
      lastHardwareScalingLevel = hardwareScalingLevel;
    }
    engine.resize(true);
  };

  const runScheduledResize: FrameRequestCallback = () => {
    pendingFrame = null;
    if (disposed) return;
    resizeNow();
    settlingFrames -= 1;
    if (settlingFrames > 0) pendingFrame = requestFrame(runScheduledResize);
  };

  const scheduleSettlingResize = (): void => {
    if (disposed) return;
    settlingFrames = Math.max(settlingFrames, SETTLING_FRAME_COUNT);
    if (pendingFrame === null) pendingFrame = requestFrame(runScheduledResize);
  };

  const requestResize = (): void => {
    resizeNow();
    scheduleSettlingResize();
  };
  const onResize: EventListener = () => scheduleSettlingResize();

  windowTarget?.addEventListener("resize", onResize);
  windowTarget?.addEventListener("orientationchange", onResize);
  documentTarget?.addEventListener("fullscreenchange", onResize);
  documentTarget?.addEventListener("webkitfullscreenchange", onResize);
  visualViewportTarget?.addEventListener("resize", onResize);
  orientationTarget?.addEventListener("change", onResize);

  const observer = ResizeObserverConstructor ? new ResizeObserverConstructor(() => scheduleSettlingResize()) : null;
  observer?.observe(canvas);

  requestResize();

  return {
    requestResize,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      windowTarget?.removeEventListener("resize", onResize);
      windowTarget?.removeEventListener("orientationchange", onResize);
      documentTarget?.removeEventListener("fullscreenchange", onResize);
      documentTarget?.removeEventListener("webkitfullscreenchange", onResize);
      visualViewportTarget?.removeEventListener("resize", onResize);
      orientationTarget?.removeEventListener("change", onResize);
      if (pendingFrame !== null) cancelFrame(pendingFrame);
      pendingFrame = null;
      settlingFrames = 0;
    },
  };
}
