import { describe, expect, it } from 'vitest'
import { placeMenu } from './menuPlacement'

const viewport = { width: 1000, height: 700 }
const menu = { width: 200, height: 100 }

describe('placeMenu', () => {
  it('opens below the button, right edges aligned', () => {
    expect(placeMenu({ left: 700, top: 100, right: 732, bottom: 132 }, menu, viewport)).toEqual({ left: 532, top: 136 })
  })

  it('opens above when it does not fit below', () => {
    expect(placeMenu({ left: 700, top: 640, right: 732, bottom: 672 }, menu, viewport)).toEqual({ left: 532, top: 536 })
  })

  it('stays below when there is no more room above either', () => {
    const small = { width: 1000, height: 150 }
    const result = placeMenu({ left: 700, top: 20, right: 732, bottom: 52 }, menu, small)
    expect(result.top).toBe(42) // clamped to the viewport: 150 − 100 − 8
  })

  it('does not leave the viewport sideways', () => {
    expect(placeMenu({ left: 0, top: 100, right: 32, bottom: 132 }, menu, viewport).left).toBe(8)
    expect(placeMenu({ left: 990, top: 100, right: 1022, bottom: 132 }, menu, viewport).left).toBe(792)
  })
})
