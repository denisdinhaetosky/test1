/**
 * Loading of band statistics, one request per band (CR-11, spec §6.4): the panel keeps a state for every band it has
 * asked for, and these pure helpers decide what to request, what to cancel and what the user sees as a whole.
 */

export type BandLoad = 'loading' | 'ready' | 'error'
export type BandLoadStates = Readonly<Record<number, BandLoad | undefined>>
export type StatsStatus = 'idle' | 'loading' | 'ready' | 'error'

/** The state of the whole set: error if any band failed, else loading if any is not ready yet, else ready. */
export function summarize(wanted: readonly number[], states: BandLoadStates): StatsStatus {
  if (wanted.length === 0) return 'idle'
  const own = wanted.map((band) => states[band])
  if (own.includes('error')) return 'error'
  return own.every((s) => s === 'ready') ? 'ready' : 'loading'
}

/** Bands to request after the wanted set changed: the ones never asked for, and the ones that failed before. */
export function bandsToLoad(wanted: readonly number[], states: BandLoadStates): number[] {
  return wanted.filter((band) => states[band] === undefined || states[band] === 'error')
}

/** Bands to retry on "Thử lại": only the wanted ones that failed; ready and loading bands are left alone. */
export function bandsToRetry(wanted: readonly number[], states: BandLoadStates): number[] {
  return wanted.filter((band) => states[band] === 'error')
}

/** Requests still running for a band the style no longer uses. */
export function bandsToAbort(wanted: readonly number[], states: BandLoadStates): number[] {
  return Object.keys(states)
    .map(Number)
    .filter((band) => states[band] === 'loading' && !wanted.includes(band))
}
