import { describe, expect, it } from "vitest";
import { turnYaw, walkDirection } from "../client/src/v4/WorldLook";

describe("city camera and movement", () => {
  it("moves forward in the direction the camera faces", () => {
    expect(walkDirection(0, 1, 0)).toEqual({ x: 0, z: 1 });
    const right = walkDirection(0, 1, Math.PI / 2);
    expect(right.x).toBeCloseTo(1);
    expect(right.z).toBeCloseTo(0);
  });
  it("turns smoothly by the short path across the angle boundary", () => {
    const before = Math.PI - .04;
    const after = turnYaw(before, -Math.PI + .04, .016);
    expect(after).toBeGreaterThan(before);
    expect(after - before).toBeLessThan(.04);
  });
  it("does not jump after a stalled or negative frame", () => {
    expect(turnYaw(0, 2, -1)).toBe(0);
    expect(turnYaw(0, 2, 3)).toBeLessThan(1);
  });
});
