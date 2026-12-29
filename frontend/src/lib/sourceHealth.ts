/**
 * Tells when a source that failed has recovered (CR-04). A single tile event cannot decide it: where only some
 * tiles fail, the next tile that loads would clear the error at once and the error would flicker on and off.
 * MapLibre also retries failed tiles without ever reaching 'idle', so idle does not mark a recovery either.
 * A source has recovered when a tile loaded after its last failure and no failure came for `quietMs`.
 */
export interface SourceHealth {
  fail(id: string): void
  loaded(id: string): void
  /** Sources that recovered since the last call; they are not tracked any more. */
  recovered(): string[]
  /** True while some failed source has not recovered yet. */
  waiting(): boolean
  /**
   * Milliseconds until the next source can be judged recovered, or null when no failed source has loaded a
   * tile since its failure (nothing can change until a tile event comes, so no timer is needed).
   */
  nextCheckIn(): number | null
  /** Stops tracking a source, e.g. a layer the user removed. */
  forget(id: string): void
}

export const RECOVERY_QUIET_MS = 2500

export function createSourceHealth(quietMs: number = RECOVERY_QUIET_MS, now: () => number = Date.now): SourceHealth {
  const lastFail = new Map<string, number>()
  const loadedSince = new Set<string>() // sources with a loaded tile after their last failure
  return {
    fail(id) {
      lastFail.set(id, now())
      loadedSince.delete(id)
    },
    loaded(id) {
      if (lastFail.has(id)) loadedSince.add(id)
    },
    recovered() {
      const ids: string[] = []
      for (const [id, failedAt] of lastFail) {
        if (loadedSince.has(id) && now() - failedAt >= quietMs) ids.push(id)
      }
      for (const id of ids) {
        lastFail.delete(id)
        loadedSince.delete(id)
      }
      return ids
    },
    waiting: () => lastFail.size > 0,
    nextCheckIn() {
      let next: number | null = null
      for (const id of loadedSince) {
        const wait = Math.max(0, lastFail.get(id)! + quietMs - now())
        if (next === null || wait < next) next = wait
      }
      return next
    },
    forget(id) {
      lastFail.delete(id)
      loadedSince.delete(id)
    },
  }
}
