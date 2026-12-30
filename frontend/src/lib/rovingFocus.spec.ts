import { describe, expect, it } from 'vitest'
import { firstEnabled, lastEnabled, nextIndex } from './rovingFocus'

const none = [false, false, false, false]

describe('nextIndex (TC-FE16-01, TC-FE16-02)', () => {
  it('moves with the arrow keys of the orientation and wraps', () => {
    expect(nextIndex('ArrowRight', 0, none)).toBe(1)
    expect(nextIndex('ArrowRight', 3, none)).toBe(0)
    expect(nextIndex('ArrowLeft', 2, none)).toBe(1)
    expect(nextIndex('ArrowLeft', 0, none)).toBe(3)
    expect(nextIndex('ArrowDown', 1, none, 'vertical')).toBe(2)
    expect(nextIndex('ArrowUp', 0, none, 'vertical')).toBe(3)
  })

  it('ignores the arrows of the other orientation and unrelated keys', () => {
    expect(nextIndex('ArrowDown', 0, none, 'horizontal')).toBeNull()
    expect(nextIndex('ArrowRight', 0, none, 'vertical')).toBeNull()
    expect(nextIndex('a', 0, none)).toBeNull()
    expect(nextIndex('Enter', 0, none, 'vertical')).toBeNull()
  })

  it('Home and End go to the ends in both orientations', () => {
    expect(nextIndex('Home', 2, none)).toBe(0)
    expect(nextIndex('End', 1, none, 'vertical')).toBe(3)
  })

  it('skips disabled items, also at the ends and when wrapping', () => {
    const disabled = [true, false, true, false, true]
    expect(nextIndex('ArrowRight', 1, disabled)).toBe(3)
    expect(nextIndex('ArrowRight', 3, disabled)).toBe(1)
    expect(nextIndex('ArrowLeft', 1, disabled)).toBe(3)
    expect(nextIndex('Home', 3, disabled)).toBe(1)
    expect(nextIndex('End', 1, disabled)).toBe(3)
  })

  it('stays on the only enabled item', () => {
    expect(nextIndex('ArrowRight', 1, [true, false, true])).toBe(1)
    expect(nextIndex('ArrowLeft', 1, [true, false, true])).toBe(1)
  })

  it('starts from the ends when nothing is focused', () => {
    expect(nextIndex('ArrowRight', -1, [true, false, false])).toBe(1)
    expect(nextIndex('ArrowLeft', -1, [false, false, true])).toBe(1)
    expect(nextIndex('ArrowRight', 9, none)).toBe(0)
  })

  it('returns -1 for an empty list or when everything is disabled', () => {
    expect(nextIndex('ArrowRight', -1, [])).toBe(-1)
    expect(nextIndex('Home', 0, [])).toBe(-1)
    expect(nextIndex('End', 0, [true, true])).toBe(-1)
    expect(nextIndex('ArrowLeft', 0, [true, true])).toBe(-1)
  })

  it('still ignores other keys on an empty list', () => {
    expect(nextIndex('x', 0, [])).toBeNull()
  })
})

describe('firstEnabled / lastEnabled', () => {
  it('find the ends of the enabled items', () => {
    expect(firstEnabled([true, false, false])).toBe(1)
    expect(lastEnabled([false, false, true])).toBe(1)
    expect(firstEnabled([])).toBe(-1)
    expect(lastEnabled([true])).toBe(-1)
  })
})
