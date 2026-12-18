/** M3.5 Step 2：LevelAssetLease所有权、共享引用与过渡清理的轻量测试。 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LevelAssetLease, resetSharedLeaseRegistryForTests } from "../src/game/LevelAssetLease";

const resource = () => ({ dispose: vi.fn() });

describe("M3.5 Step 2 LevelAssetLease", () => {
  beforeEach(() => resetSharedLeaseRegistryForTests());

  it("acquires a level asset with explicit ownership", () => {
    const lease = new LevelAssetLease("times_square");
    const mesh = resource();
    expect(lease.acquire("times-square-mesh", mesh)).toBe(mesh);
    expect(lease.ownedResourceCount).toBe(1);
    expect(lease.isReleased).toBe(false);
  });

  it("releases a level-owned resource normally", () => {
    const lease = new LevelAssetLease("times_square");
    const mesh = resource();
    lease.acquire("times-square-mesh", mesh);

    expect(lease.release()).toEqual([]);
    expect(mesh.dispose).toHaveBeenCalledOnce();
    expect(lease.ownedResourceCount).toBe(0);
    expect(lease.isReleased).toBe(true);
  });

  it("makes double release idempotent", () => {
    const lease = new LevelAssetLease("times_square");
    const mesh = resource();
    lease.acquire("times-square-mesh", mesh);

    lease.release();
    expect(lease.release()).toEqual([]);
    expect(mesh.dispose).toHaveBeenCalledOnce();
  });

  it("keeps a shared asset alive while another owner remains", () => {
    const shared = resource();
    const first = new LevelAssetLease("harbor");
    const second = new LevelAssetLease("times_square");
    first.acquireShared("common-material", shared);
    second.acquireShared("common-material", shared);

    first.release();
    expect(shared.dispose).not.toHaveBeenCalled();
    second.release();
    expect(shared.dispose).toHaveBeenCalledOnce();
  });

  it("disposes a shared asset after the final owner releases", () => {
    const shared = resource();
    const first = new LevelAssetLease("harbor");
    const second = new LevelAssetLease("times_square");
    first.acquireShared("common-texture", shared);
    second.acquireShared("common-texture", shared);

    second.release();
    expect(shared.dispose).not.toHaveBeenCalled();
    first.release();
    expect(shared.dispose).toHaveBeenCalledTimes(1);
  });

  it("cleans only the exited level during a level switch", () => {
    const oldLevel = new LevelAssetLease("times_square");
    const nextLevel = new LevelAssetLease("hotel_lobby");
    const oldMesh = resource();
    const nextMesh = resource();
    oldLevel.acquire("old-level-mesh", oldMesh);
    nextLevel.acquire("next-level-mesh", nextMesh);

    oldLevel.release();
    expect(oldMesh.dispose).toHaveBeenCalledOnce();
    expect(nextMesh.dispose).not.toHaveBeenCalled();
    nextLevel.release();
    expect(nextMesh.dispose).toHaveBeenCalledOnce();
  });

  it("releases partial resources when a level load fails", () => {
    const lease = new LevelAssetLease("times_square");
    const mesh = resource();
    try {
      lease.acquire("partial-mesh", mesh);
      throw new Error("simulated load failure");
    } catch {
      lease.release();
    }

    expect(mesh.dispose).toHaveBeenCalledOnce();
    expect(lease.ownedResourceCount).toBe(0);
  });

  it("keeps shared resources safe across a stale or aborted transition", () => {
    const shared = resource();
    const stale = new LevelAssetLease("times_square");
    const current = new LevelAssetLease("hotel_lobby");
    stale.acquireShared("common-audio", shared);
    current.acquireShared("common-audio", shared);

    // The stale transition is aborted; releasing it cannot affect the current level.
    stale.release();
    expect(shared.dispose).not.toHaveBeenCalled();
    expect(current.isReleased).toBe(false);
    current.release();
    expect(shared.dispose).toHaveBeenCalledOnce();
  });
});
