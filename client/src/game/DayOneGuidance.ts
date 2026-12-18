/** Day 1 方向提示只读取当前任务与真实场景锚点，不生成任何美术或自动推进状态。 */
import type { DayOneProgress } from "./GameState";
import type { MoveVector } from "./InputManager";

export type GuidanceTarget = { anchorId: string; label: string };
export type GuidancePoint = { x: number; z: number; heading?: number };

export const getDayOneGuidanceTarget = (save: DayOneProgress): GuidanceTarget | null => {
  const day = save.day1;
  // Harbor memories and the city coordinate are optional passport moments;
  // neither may block the authored route to Davis and the hotel.
  if (save.stage === "harbor") return { anchorId: "manhattan", label: "曼哈顿路线" };
  if (save.stage === "times_square") return !day.met_davis_day1 ? { anchorId: "davis_day1_first_encounter_trigger", label: "Davis 的拍摄区域" } : { anchorId: "hotel", label: "Heartline Hotel" };
  if (save.stage === "hotel_lobby") return !day.hotelCheckInComplete ? { anchorId: "checkin", label: "酒店前台" } : { anchorId: "elevator", label: "电梯区" };
  if (save.stage === "hotel_room") return !day.roomSettled ? { anchorId: "settle", label: "旅行桌" } : { anchorId: "exit", label: "房门" };
  return null;
};

// In the scene's left-handed orbit camera, at alpha = π/2 forward is -Z
// and screen right is -X. Input represents forward as negative z.
export const viewHeading = (alpha: number) => -Math.PI / 2 - alpha;

// Turn the trailing camera by the shortest arc, even across the ±π seam.
export function approachRouteHeading(alpha: number, from: GuidancePoint, to: GuidancePoint, dt: number): number {
  const dx = to.x - from.x, dz = to.z - from.z;
  if (Math.hypot(dx, dz) < .4 || dt <= 0) return alpha;
  const gap = Math.atan2(-dz, -dx) - alpha;
  const delta = Math.atan2(Math.sin(gap), Math.cos(gap));
  const cap = 2.2 * dt;
  return alpha + Math.max(-cap, Math.min(cap, delta * (1 - Math.exp(-5.4 * dt))));
}

export function cameraRelativeMove(move: MoveVector, alpha: number): MoveVector {
  const heading = viewHeading(alpha);
  const sin = Math.sin(heading), cos = Math.cos(heading);
  return { x: move.x * cos - move.z * sin, z: -move.x * sin - move.z * cos };
}

export const bearingTo = (from: GuidancePoint, to: GuidancePoint): number => {
  const angle = Math.atan2(to.x - from.x, to.z - from.z) - (from.heading ?? 0);
  return Math.atan2(Math.sin(angle), Math.cos(angle));
};

export const formatDayOneGuidance = (from: GuidancePoint, to: GuidancePoint, label: string, radius = 2.2): string => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  if (distance < radius) return `目标：${label} · 已在附近`;
  const relative = bearingTo(from, to);
  const eighth = Math.PI / 8;
  const direction = relative >= -eighth && relative < eighth ? "前方" : relative >= eighth && relative < 3 * eighth ? "右前方" : relative >= 3 * eighth && relative < 5 * eighth ? "右侧" : relative >= 5 * eighth && relative < 7 * eighth ? "右后方" : relative >= 7 * eighth || relative < -7 * eighth ? "后方" : relative >= -7 * eighth && relative < -5 * eighth ? "左后方" : relative >= -5 * eighth && relative < -3 * eighth ? "左侧" : "左前方";
  return `目标：${label} · ${direction} ${Math.round(distance)}m`;
};
