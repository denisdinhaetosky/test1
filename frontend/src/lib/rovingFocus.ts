/** Keyboard navigation for lists with one tab stop (tabs, menu items), WAI-ARIA "roving tabindex". Pure. */

export type Orientation = 'horizontal' | 'vertical'

const STEP_KEYS: Record<Orientation, { next: string; previous: string }> = {
  horizontal: { next: 'ArrowRight', previous: 'ArrowLeft' },
  vertical: { next: 'ArrowDown', previous: 'ArrowUp' },
}

/** Index of the first item that is not disabled, or -1 when there is none (also for an empty list). */
export function firstEnabled(disabled: readonly boolean[]): number {
  return disabled.findIndex((d) => !d)
}

/** Index of the last item that is not disabled, or -1. */
export function lastEnabled(disabled: readonly boolean[]): number {
  for (let i = disabled.length - 1; i >= 0; i--) if (!disabled[i]) return i
  return -1
}

/**
 * The index to move to for a key, wrapping at both ends and skipping disabled items.
 * - `null`: the key is not a navigation key for this orientation (leave the event alone).
 * - `-1`: it is, but no item can take focus (empty list or all disabled).
 * `current` may be -1 (nothing focused): next goes to the first enabled item, previous to the last.
 */
export function nextIndex(
  key: string,
  current: number,
  disabled: readonly boolean[],
  orientation: Orientation = 'horizontal',
): number | null {
  const keys = STEP_KEYS[orientation]
  if (key === 'Home') return firstEnabled(disabled)
  if (key === 'End') return lastEnabled(disabled)
  if (key !== keys.next && key !== keys.previous) return null
  const count = disabled.length
  if (firstEnabled(disabled) === -1) return -1
  const step = key === keys.next ? 1 : -1
  if (current < 0 || current >= count) return step === 1 ? firstEnabled(disabled) : lastEnabled(disabled)
  let index = current
  for (let i = 0; i < count; i++) {
    index = (index + step + count) % count
    if (!disabled[index]) return index
  }
  return current
}
