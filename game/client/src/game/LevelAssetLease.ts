/** M3.5 Step 2：场景资源的显式所有权、共享引用计数与幂等释放。 */

type LeaseEntry = { value?: unknown; release: () => void };
type SharedEntry = { resource: unknown; references: number; dispose: () => void };

const sharedResources = new Map<string, SharedEntry>();

const defaultDispose = (resource: unknown): void => {
  if (resource && typeof (resource as { dispose?: () => void }).dispose === "function") (resource as { dispose: () => void }).dispose();
};

export type LeaseReleaseError = { key: string; error: unknown };

/**
 * A level owns only the cleanups explicitly registered on this lease.
 * Shared resources are reference-counted by a stable key and disposed once,
 * after the final owner releases them.
 */
export class LevelAssetLease {
  private readonly entries = new Map<string, LeaseEntry>();
  private released = false;

  constructor(readonly levelId: string) {}

  get isReleased(): boolean { return this.released; }
  get ownedResourceCount(): number { return this.entries.size; }

  addCleanup(key: string, release: () => void): void {
    this.assertActive();
    if (this.entries.has(key)) throw new Error(`LevelAssetLease 重复注册资源：${key}`);
    this.entries.set(key, { release });
  }

  acquire<T>(key: string, resource: T, dispose: (resource: T) => void = defaultDispose as (resource: T) => void): T {
    this.assertActive();
    const existing = this.entries.get(key);
    if (existing) return existing.value as T;
    let owned: T | undefined = resource;
    this.entries.set(key, {
      value: resource,
      release: () => {
        if (owned === undefined) return;
        const current = owned;
        owned = undefined;
        dispose(current);
      },
    });
    return resource;
  }

  acquireShared<T>(key: string, resource: T, dispose: (resource: T) => void = defaultDispose as (resource: T) => void): T {
    this.assertActive();
    const existingOwnerEntry = this.entries.get(key);
    if (existingOwnerEntry) return existingOwnerEntry.value as T;
    const existingShared = sharedResources.get(key);
    if (existingShared && existingShared.resource !== resource) throw new Error(`共享资源键 ${key} 已绑定另一实例`);
    const shared = existingShared ?? { resource, references: 0, dispose: () => dispose(resource) };
    shared.references += 1;
    sharedResources.set(key, shared);
    this.entries.set(key, {
      value: shared.resource,
      release: () => {
        const current = sharedResources.get(key);
        if (!current) return;
        current.references -= 1;
        if (current.references > 0) return;
        sharedResources.delete(key);
        current.dispose();
      },
    });
    return shared.resource as T;
  }

  release(): LeaseReleaseError[] {
    if (this.released) return [];
    this.released = true;
    const entries = Array.from(this.entries.entries()).reverse();
    this.entries.clear();
    const errors: LeaseReleaseError[] = [];
    entries.forEach(([key, entry]) => {
      try { entry.release(); } catch (error) { errors.push({ key, error }); }
    });
    return errors;
  }

  private assertActive(): void {
    if (this.released) throw new Error(`LevelAssetLease 已释放：${this.levelId}`);
  }
}

export const resetSharedLeaseRegistryForTests = (): void => { sharedResources.clear(); };
