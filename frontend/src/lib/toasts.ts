/**
 * Queue of notifications for the Map Viewer (CR-06, spec §6). Pure: no Vue; timers and the clock are injected so the
 * rules can be tested with fake timers. The state is a plain array that is replaced on every change.
 */

export type ToastKind = 'info' | 'success' | 'warning' | 'error' | 'progress'

export interface ToastProgress {
  /** 0–100, or null when the amount is not known. */
  percent: number | null
  /** Accessible name of the progress bar. */
  label: string
  /** Spoken value (`aria-valuetext`). */
  valueText?: string
  /** Text next to the bar for the eyes only (not announced), e.g. "1,2 GB / 5 GB · 24%". */
  detail?: string
}

export interface ToastAction {
  label: string
  run: () => void
}

export interface ToastInput {
  kind: ToastKind
  title: string
  text?: string
  progress?: ToastProgress
  action?: ToastAction
}

export interface Toast extends ToastInput {
  id: string
  /** Grows with every update; an error toast with a new revision is announced again. */
  revision: number
}

export const AUTO_DISMISS_MS = 5000
export const MAX_VISIBLE_TOASTS = 4

/** Information and success go away by themselves; the others wait for the user (or for their own update). */
export function autoDismisses(kind: ToastKind): boolean {
  return kind === 'info' || kind === 'success'
}

/** Which toast makes room when there are too many: the least important kind first, oldest first. Never progress. */
const EVICTION_ORDER: ToastKind[][] = [['info', 'success'], ['warning'], ['error']]

export interface ToastQueueOptions {
  setTimer?: (callback: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
  now?: () => number
  autoDismissMs?: number
  maxVisible?: number
}

interface Timing {
  handle: unknown
  startedAt: number
  remaining: number
  paused: boolean
}

export function createToastQueue(onChange: (toasts: Toast[]) => void, options: ToastQueueOptions = {}) {
  const setTimer = options.setTimer ?? ((callback, ms) => setTimeout(callback, ms))
  const clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  const now = options.now ?? (() => Date.now())
  const autoDismissMs = options.autoDismissMs ?? AUTO_DISMISS_MS
  const maxVisible = options.maxVisible ?? MAX_VISIBLE_TOASTS

  let toasts: Toast[] = []
  let counter = 0
  const timings = new Map<string, Timing>()

  const emit = () => onChange(toasts)

  function stopTimer(id: string): void {
    const timing = timings.get(id)
    if (timing) clearTimer(timing.handle)
    timings.delete(id)
  }

  function startTimer(id: string, ms: number, paused = false): void {
    stopTimer(id)
    const timing: Timing = { handle: undefined, startedAt: now(), remaining: ms, paused }
    if (!paused) timing.handle = setTimer(() => dismiss(id), ms)
    timings.set(id, timing)
  }

  function dismiss(id: string): void {
    stopTimer(id)
    if (!toasts.some((t) => t.id === id)) return
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }

  /** Starts or stops the timer to match the kind (called after an add or an update). */
  function syncTimer(toast: Toast): void {
    if (!autoDismisses(toast.kind)) stopTimer(toast.id)
    else if (!timings.has(toast.id)) startTimer(toast.id, autoDismissMs)
  }

  function makeRoom(): void {
    while (toasts.length > maxVisible) {
      const victim = EVICTION_ORDER.map((kinds) => toasts.find((t) => kinds.includes(t.kind))).find(Boolean)
      if (!victim) return // only progress toasts are left: they are never dropped
      stopTimer(victim.id)
      toasts = toasts.filter((t) => t.id !== victim.id)
    }
  }

  function add(input: ToastInput): string {
    const toast: Toast = { ...input, id: `toast-${++counter}`, revision: 0 }
    toasts = [...toasts, toast]
    syncTimer(toast)
    makeRoom()
    emit()
    return toast.id
  }

  /** Changes a toast in place (same id and place). A change from progress to success starts the 5 s countdown. */
  function update(id: string, patch: Partial<ToastInput>): void {
    const current = toasts.find((t) => t.id === id)
    if (!current) return
    const next: Toast = { ...current, ...patch, id, revision: current.revision + 1 }
    toasts = toasts.map((t) => (t.id === id ? next : t))
    // A kind that no longer needs a countdown loses it; one that starts to need it gets a full countdown.
    if (autoDismisses(current.kind) && next.kind !== current.kind && autoDismisses(next.kind)) startTimer(id, autoDismissMs)
    else syncTimer(next)
    emit()
  }

  /** Hover or focus: stop counting and keep what is left. */
  function pause(id: string): void {
    const timing = timings.get(id)
    if (!timing || timing.paused) return
    clearTimer(timing.handle)
    timing.remaining = Math.max(0, timing.remaining - (now() - timing.startedAt))
    timing.paused = true
  }

  function resume(id: string): void {
    const timing = timings.get(id)
    if (!timing || !timing.paused) return
    startTimer(id, timing.remaining)
  }

  function clear(): void {
    for (const id of [...timings.keys()]) stopTimer(id)
    toasts = []
    emit()
  }

  return { add, update, dismiss, pause, resume, clear, list: () => toasts }
}

export type ToastQueue = ReturnType<typeof createToastQueue>
