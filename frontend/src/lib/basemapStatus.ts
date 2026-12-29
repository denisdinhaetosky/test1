import { isOverlaySourceId } from './layerStack'
import { createSourceHealth, type SourceHealth } from './sourceHealth'

/**
 * Decides when the "basemap could not be loaded" banner is shown (CR-04), from MapLibre events.
 * Errors of overlay sources (src-*) belong to their layer and are ignored here. Every other error,
 * including those without a source (style, sprite, glyphs), counts against the basemap.
 */
export interface BasemapStatus {
  onLoad(): void
  onError(sourceId: string | undefined): void
  onTileLoaded(sourceId: string | undefined): void
  /** The user chose another basemap: forget earlier failures and hide the banner. */
  reset(): void
  dispose(): void
}

const BASEMAP = 'basemap'

function isOverlay(sourceId: string | undefined): boolean {
  return sourceId !== undefined && isOverlaySourceId(sourceId)
}

export function createBasemapStatus(setError: (on: boolean) => void, health: SourceHealth = createSourceHealth()): BasemapStatus {
  let recheck: ReturnType<typeof setTimeout> | undefined
  let disposed = false

  function check(): void {
    if (health.recovered().includes(BASEMAP)) setError(false)
    clearTimeout(recheck)
    const wait = health.nextCheckIn()
    if (wait !== null && !disposed) recheck = setTimeout(check, wait + 1)
  }

  return {
    // MapLibre counts failed tiles as done, so 'load' can come after tile errors: it clears the banner only
    // when nothing has failed.
    onLoad: () => {
      if (!health.waiting()) setError(false)
    },
    onError(sourceId) {
      if (disposed || isOverlay(sourceId)) return
      health.fail(BASEMAP)
      setError(true)
      check()
    },
    // The banner goes away once basemap tiles load and no failure came for a while. One loaded tile is not
    // enough: with some tiles failing the banner would flicker.
    onTileLoaded(sourceId) {
      if (disposed || isOverlay(sourceId)) return
      health.loaded(BASEMAP)
      check()
    },
    reset() {
      if (disposed) return
      health.forget(BASEMAP)
      clearTimeout(recheck)
      setError(false)
    },
    dispose() {
      disposed = true
      clearTimeout(recheck)
    },
  }
}
