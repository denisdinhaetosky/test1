import { describe, expect, it } from 'vitest'
import { DRAFT_DISCARDED_MESSAGE, DRAW_BUTTON_LABELS, drawHint } from './drawMessages'

describe('drawMessages', () => {
  it('says that the unfinished polygon was cancelled by the basemap change', () => {
    expect(DRAFT_DISCARDED_MESSAGE).toBe('Vùng đang vẽ dở đã bị huỷ khi đổi basemap.')
  })

  it('names the four buttons as in the spec', () => {
    expect(Object.values(DRAW_BUTTON_LABELS)).toEqual(['Vẽ hình chữ nhật', 'Vẽ polygon', 'Chỉnh sửa vùng', 'Xoá vùng đang chọn'])
  })

  it('has a hint for each tool and none for idle or the feature picker (TC-FE26-01)', () => {
    for (const mode of ['rectangle', 'polygon', 'edit']) {
      const hint = drawHint(mode)
      expect(hint?.title.length).toBeGreaterThan(0)
      expect(hint?.text).toContain('Esc')
    }
    expect(drawHint('idle')).toBeNull()
    expect(drawHint('pickFeature')).toBeNull()
  })

  it('does not promise a Backspace that terra-draw does not have (SH-04)', () => {
    for (const mode of ['rectangle', 'polygon', 'edit']) expect(drawHint(mode)?.text).not.toMatch(/Backspace/i)
    expect(drawHint('polygon')?.text).toContain('Enter')
  })
})
