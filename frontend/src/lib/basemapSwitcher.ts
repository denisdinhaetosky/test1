import { NO_BASEMAP_ID, type Basemap } from './basemaps'

/**
 * Decides which basemap is selected and what to do when one fails to load (CR-05, spec §17.3, §17.4).
 * Pure logic: the map itself is behind `apply`, so it needs no Vue and no MapLibre and is tested with fake timers.
 */
export interface SwitcherState {
  selectedId: string
  /** True from the moment a style is handed to the map until its `style.load`. */
  loading: boolean
  /** Set only when a style failed and the switcher fell back to "Không nền". */
  error: { name: string; fellBack: boolean } | null
}

export interface SwitcherDeps {
  catalog: Basemap[]
  /** Hands the basemap to the map: ready = false, banner reset, `setStyle(toStyle(b), { diff: false })`. */
  apply(basemap: Basemap): void
  /** Remembers the user's choice. Never called for the automatic fall back. */
  save(id: string): void
  onChange(state: SwitcherState): void
  timeoutMs: number
}

export interface BasemapSwitcher {
  /** The user picked a basemap. */
  select(id: string): void
  /** The style given to the map constructor is loading: only starts the timer. */
  started(): void
  /** The map fired `style.load`. */
  styleLoaded(): void
  /** The map reported an error that has no source, while the style was not loaded yet. */
  styleError(): void
  dispose(): void
}

export function createBasemapSwitcher(deps: SwitcherDeps, initialId: string): BasemapSwitcher {
  let state: SwitcherState = { selectedId: initialId, loading: false, error: null }
  let timer: ReturnType<typeof setTimeout> | undefined
  let disposed = false

  const find = (id: string) => deps.catalog.find((b) => b.id === id)

  function emit(): void {
    deps.onChange({ ...state })
  }

  function stopTimer(): void {
    clearTimeout(timer)
    timer = undefined
  }

  function startTimer(): void {
    stopTimer()
    timer = setTimeout(failure, deps.timeoutMs)
  }

  /** The style did not load: show "Không nền" so the overlays stay visible, and say which basemap failed. */
  function failure(): void {
    if (disposed || !state.loading) return
    stopTimer()
    const none = find(NO_BASEMAP_ID)
    if (state.selectedId === NO_BASEMAP_ID || !none) {
      state = { ...state, loading: false }
      emit()
      return
    }
    const name = find(state.selectedId)?.name ?? state.selectedId
    state = { selectedId: NO_BASEMAP_ID, loading: true, error: { name, fellBack: true } }
    deps.apply(none)
    startTimer()
    emit()
  }

  return {
    select(id) {
      if (disposed) return
      const basemap = find(id)
      if (!basemap) return
      if (id === state.selectedId && !state.error) return
      deps.save(id)
      state = { selectedId: id, loading: true, error: null }
      deps.apply(basemap)
      startTimer()
      emit()
    },
    started() {
      if (disposed) return
      state = { ...state, loading: true }
      startTimer()
      emit()
    },
    styleLoaded() {
      if (disposed) return
      stopTimer()
      // The banner of an automatic fall back stays until the user chooses again.
      state = { ...state, loading: false }
      emit()
    },
    styleError: failure,
    dispose() {
      disposed = true
      stopTimer()
    },
  }
}
