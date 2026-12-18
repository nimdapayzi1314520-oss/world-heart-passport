import type { InputManager } from "./InputManager";

export type TouchInput = Pick<InputManager, "supportsTouch" | "setVirtualMove" | "setVirtualCamera" | "consumeVirtualCamera">;

// One owner per pad. Movement and looking can be held at the same time.
function bindPad(
  elements: NodeListOf<HTMLElement>,
  signal: AbortSignal,
  start: (element: HTMLElement) => void,
  end: (cancelled: boolean) => void,
  drag?: (dx: number, dy: number) => void,
) {
  let owner: { element: HTMLElement; id: number; x: number; y: number } | null = null;
  const release = (cancelled: boolean) => {
    if (!owner) return;
    const { element, id } = owner;
    owner = null;
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    end(cancelled);
  };
  elements.forEach(element => {
    element.addEventListener("pointerdown", (event: PointerEvent) => {
      if (owner || event.button !== 0) return;
      event.preventDefault();
      // A system gesture may already have taken this pointer.
      try { element.setPointerCapture(event.pointerId); } catch { return; }
      owner = { element, id: event.pointerId, x: event.clientX, y: event.clientY };
      start(element);
    }, { signal });
    if (drag) element.addEventListener("pointermove", (event: PointerEvent) => {
      const active = owner;
      if (!active || active.id !== event.pointerId || active.element !== element) return;
      event.preventDefault();
      drag(event.clientX - active.x, event.clientY - active.y);
      active.x = event.clientX;
      active.y = event.clientY;
    }, { signal });
    const finish = (event: PointerEvent) => {
      // InputManager's window-level fallback would also cancel the other pad.
      if (event.type === "pointercancel") event.stopPropagation();
      if (owner && owner.id === event.pointerId && owner.element === element) release(event.type !== "pointerup");
    };
    element.addEventListener("pointerup", finish, { signal });
    element.addEventListener("pointercancel", finish, { signal });
    element.addEventListener("lostpointercapture", finish, { signal });
  });
  return () => release(true);
}

export function bindTouchControls(root: HTMLElement, input: TouchInput) {
  const bindings = new AbortController();
  const move = bindPad(root.querySelectorAll<HTMLElement>("[data-move]"), bindings.signal, button => {
    const [x, z] = button.dataset.move!.split(",").map(Number);
    input.setVirtualMove({ x, z });
  }, () => input.setVirtualMove({ x: 0, z: 0 }));
  const look = bindPad(root.querySelectorAll<HTMLElement>("[data-touch-look]"), bindings.signal, () => {}, cancelled => {
    if (cancelled) input.setVirtualCamera({ yaw: 0, pitch: 0 });
  }, (dx, dy) => {
    // Pointer events can outnumber render frames. Preserve the complete drag
    // through a normal lift, including a flick entirely between two frames.
    const pending = input.consumeVirtualCamera();
    input.setVirtualCamera({ yaw: pending.yaw + dx, pitch: pending.pitch + dy });
  });
  const reset = () => {
    move();
    look();
    input.setVirtualCamera({ yaw: 0, pitch: 0 });
  };
  return { reset, dispose: () => { bindings.abort(); reset(); } };
}
