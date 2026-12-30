import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTO_DISMISS_MS, createToastQueue, type Toast } from './toasts'

function setup(options = {}) {
  let current: Toast[] = []
  const queue = createToastQueue((toasts) => (current = toasts), options)
  return { queue, get: () => current }
}

describe('toast queue', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('adds, updates in place and dismisses', () => {
    const { queue, get } = setup()
    const a = queue.add({ kind: 'warning', title: 'A' })
    const b = queue.add({ kind: 'error', title: 'B' })
    expect(get().map((t) => t.id)).toEqual([a, b])
    queue.update(a, { title: 'A2', text: 'more' })
    expect(get()[0]).toMatchObject({ id: a, title: 'A2', text: 'more', kind: 'warning', revision: 1 })
    queue.dismiss(a)
    expect(get().map((t) => t.id)).toEqual([b])
    queue.dismiss(a) // already gone
    queue.update('nope', { title: 'x' })
    expect(get()).toHaveLength(1)
  })

  it('success goes away after 5 s (TC-FE16-03)', () => {
    const { queue, get } = setup()
    queue.add({ kind: 'success', title: 'ok' })
    vi.advanceTimersByTime(AUTO_DISMISS_MS - 1)
    expect(get()).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(get()).toEqual([])
  })

  it('pause keeps the toast, resume counts only what was left (TC-FE16-04)', () => {
    const { queue, get } = setup()
    const id = queue.add({ kind: 'info', title: 'hello' })
    vi.advanceTimersByTime(3000)
    queue.pause(id)
    vi.advanceTimersByTime(10_000)
    expect(get()).toHaveLength(1)
    queue.resume(id)
    vi.advanceTimersByTime(1999)
    expect(get()).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(get()).toEqual([])
  })

  it('pausing twice or resuming without a pause changes nothing', () => {
    const { queue, get } = setup()
    const id = queue.add({ kind: 'info', title: 'x' })
    queue.resume(id)
    vi.advanceTimersByTime(2000)
    queue.pause(id)
    queue.pause(id)
    vi.advanceTimersByTime(5000)
    queue.resume(id)
    queue.resume(id)
    vi.advanceTimersByTime(2999)
    expect(get()).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(get()).toEqual([])
  })

  it('warning, error and progress never go away by themselves', () => {
    const { queue, get } = setup()
    for (const kind of ['warning', 'error', 'progress'] as const) queue.add({ kind, title: kind })
    vi.advanceTimersByTime(60_000)
    expect(get()).toHaveLength(3)
  })

  it('progress becomes success in place and starts the countdown (TC-FE16-05)', () => {
    const { queue, get } = setup()
    const id = queue.add({ kind: 'progress', title: 'file.tif', progress: { percent: 10, label: 'Tiến độ' } })
    queue.update(id, { progress: { percent: 60, label: 'Tiến độ' } })
    expect(get()[0].progress?.percent).toBe(60)
    vi.advanceTimersByTime(30_000)
    expect(get()).toHaveLength(1)
    queue.update(id, { kind: 'success', title: 'Xong', progress: undefined })
    expect(get()[0]).toMatchObject({ id, kind: 'success', title: 'Xong' })
    expect(get()[0].progress).toBeUndefined()
    vi.advanceTimersByTime(AUTO_DISMISS_MS)
    expect(get()).toEqual([])
  })

  it('a toast that changes to an error loses its countdown', () => {
    const { queue, get } = setup()
    const id = queue.add({ kind: 'info', title: 'x' })
    vi.advanceTimersByTime(2000)
    queue.update(id, { kind: 'error' })
    vi.advanceTimersByTime(60_000)
    expect(get()).toHaveLength(1)
  })

  it('updating an auto-dismissing toast keeps its countdown running', () => {
    const { queue, get } = setup()
    const id = queue.add({ kind: 'info', title: 'x' })
    vi.advanceTimersByTime(4000)
    queue.update(id, { title: 'y' })
    vi.advanceTimersByTime(1000)
    expect(get()).toEqual([])
  })

  it('keeps at most 4 and drops the oldest self-dismissing one first (TC-FE16-06)', () => {
    const { queue, get } = setup()
    queue.add({ kind: 'error', title: 'e1' })
    const i1 = queue.add({ kind: 'info', title: 'i1' })
    queue.add({ kind: 'info', title: 'i2' })
    queue.add({ kind: 'error', title: 'e2' })
    queue.add({ kind: 'info', title: 'i3' })
    expect(get().map((t) => t.title)).toEqual(['e1', 'i2', 'e2', 'i3'])
    expect(get().some((t) => t.id === i1)).toBe(false)
    // the dropped toast has no timer left that could hit a later one
    vi.advanceTimersByTime(AUTO_DISMISS_MS)
    expect(get().map((t) => t.title)).toEqual(['e1', 'e2'])
  })

  it('then drops warnings, then errors, never progress', () => {
    const { queue, get } = setup()
    queue.add({ kind: 'progress', title: 'p' })
    queue.add({ kind: 'warning', title: 'w' })
    queue.add({ kind: 'error', title: 'e1' })
    queue.add({ kind: 'error', title: 'e2' })
    queue.add({ kind: 'error', title: 'e3' })
    expect(get().map((t) => t.title)).toEqual(['p', 'e1', 'e2', 'e3'])
    queue.add({ kind: 'error', title: 'e4' })
    expect(get().map((t) => t.title)).toEqual(['p', 'e2', 'e3', 'e4'])
  })

  it('keeps every toast when only progress toasts remain', () => {
    const { queue, get } = setup({ maxVisible: 2 })
    for (let i = 0; i < 3; i++) queue.add({ kind: 'progress', title: `p${i}` })
    expect(get()).toHaveLength(3)
  })

  it('clear removes everything and stops the timers', () => {
    const { queue, get } = setup()
    queue.add({ kind: 'info', title: 'x' })
    queue.clear()
    expect(get()).toEqual([])
    vi.advanceTimersByTime(AUTO_DISMISS_MS)
    expect(get()).toEqual([])
  })

  it('uses the injected timer functions and clock', () => {
    const calls: [string, number?][] = []
    const { queue } = setup({
      setTimer: (_cb: () => void, ms: number) => (calls.push(['set', ms]), 7),
      clearTimer: (h: unknown) => calls.push(['clear', h as number]),
      now: () => 0,
      autoDismissMs: 1234,
    })
    const id = queue.add({ kind: 'success', title: 'x' })
    queue.dismiss(id)
    expect(calls).toEqual([['set', 1234], ['clear', 7]])
  })
})
