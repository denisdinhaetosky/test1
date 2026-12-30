import { describe, expect, it } from 'vitest'
import { shouldLeaveToolOnEscape, TOOL_BUTTON_ID } from './drawKeys'
import type { DrawMode } from './drawRegions'

const base = { key: 'Escape', defaultPrevented: false, insideOverlay: false, mode: 'polygon' as DrawMode }

describe('shouldLeaveToolOnEscape', () => {
  it('leaves each drawing tool on Esc (TC-FE26-05)', () => {
    for (const mode of ['rectangle', 'polygon', 'edit'] as const) expect(shouldLeaveToolOnEscape({ ...base, mode })).toBe(true)
  })

  it('does nothing when no tool is on, or for the feature picker', () => {
    expect(shouldLeaveToolOnEscape({ ...base, mode: 'idle' })).toBe(false)
    expect(shouldLeaveToolOnEscape({ ...base, mode: 'pickFeature' })).toBe(false)
  })

  it('ignores other keys, a key already handled, and a key that closes a popover or menu', () => {
    expect(shouldLeaveToolOnEscape({ ...base, key: 'Enter' })).toBe(false)
    expect(shouldLeaveToolOnEscape({ ...base, defaultPrevented: true })).toBe(false)
    expect(shouldLeaveToolOnEscape({ ...base, insideOverlay: true })).toBe(false)
  })

  it('has a button id for each tool', () => {
    expect(Object.keys(TOOL_BUTTON_ID).sort()).toEqual(['edit', 'polygon', 'rectangle'])
  })
})
