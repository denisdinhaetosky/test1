import { describe, expect, it } from 'vitest'
import { DRAFT_DISCARDED_MESSAGE } from './drawMessages'

describe('drawMessages', () => {
  it('says that the unfinished polygon was cancelled by the basemap change', () => {
    expect(DRAFT_DISCARDED_MESSAGE).toBe('Vùng đang vẽ dở đã bị huỷ khi đổi basemap.')
  })
})
