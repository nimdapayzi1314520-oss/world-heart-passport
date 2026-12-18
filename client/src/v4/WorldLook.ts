/** Stable first-person yaw, shared by mouse, touch and keyboard movement. */
export const wrapYaw = (value: number): number => Math.atan2(Math.sin(value), Math.cos(value));

export function turnYaw(current: number, desired: number, deltaSeconds: number): number {
  const delta = Math.max(0, Math.min(.05, deltaSeconds));
  const difference = wrapYaw(desired - current);
  return wrapYaw(current + difference * (1 - Math.exp(-12 * delta)));
}

/** Convert screen-relative walking to the horizontal axes of the current view. */
export function walkDirection(x: number, z: number, yaw: number) {
  return { x: x * Math.cos(yaw) + z * Math.sin(yaw), z: z * Math.cos(yaw) - x * Math.sin(yaw) };
}
