import { describe, expect, it } from 'vitest'
import { dropErrorMessage, isFileDrag, pickDroppedFile } from './fileDrop'
import { MULTIPLE_FILES_MESSAGE, UPLOAD_BUSY_MESSAGE } from './uploadMessages'

describe('isFileDrag', () => {
  it('is true only when the drag carries files', () => {
    expect(isFileDrag(['Files'])).toBe(true)
    expect(isFileDrag(['text/plain', 'Files'])).toBe(true)
    expect(isFileDrag(['text/plain'])).toBe(false)
    expect(isFileDrag(['text/html', 'text/uri-list'])).toBe(false)
    expect(isFileDrag([])).toBe(false)
    expect(isFileDrag(null)).toBe(false)
    expect(isFileDrag(undefined)).toBe(false)
  })

  it('accepts the DOMStringList of a real event (array-like, not an array)', () => {
    expect(isFileDrag({ 0: 'Files', length: 1 })).toBe(true)
  })
})

describe('pickDroppedFile', () => {
  const a = { name: 'a.tif' }
  const b = { name: 'b.tif' }

  it('returns the one file', () => {
    expect(pickDroppedFile([a], false)).toEqual({ file: a })
  })

  it('refuses nothing, many files, and a drop while an upload runs', () => {
    expect(pickDroppedFile([], false)).toEqual({ error: 'none' })
    expect(pickDroppedFile(null, false)).toEqual({ error: 'none' })
    expect(pickDroppedFile([a, b], false)).toEqual({ error: 'multiple' })
    expect(pickDroppedFile([a], true)).toEqual({ error: 'busy' })
  })

  it('says "multiple" before "busy" when both apply, and never picks a file while busy', () => {
    expect(pickDroppedFile([a, b], true)).toEqual({ error: 'multiple' })
    expect('file' in pickDroppedFile([a], true)).toBe(false)
  })
})

describe('dropErrorMessage', () => {
  it('has the sentence of the spec for each refusal and none for an empty drop', () => {
    expect(dropErrorMessage('multiple')).toBe('Chỉ upload được 1 file mỗi lần.')
    expect(dropErrorMessage('busy')).toBe('Đang có upload khác. Hãy chờ xong hoặc hủy trước.')
    expect(dropErrorMessage('multiple')).toBe(MULTIPLE_FILES_MESSAGE)
    expect(dropErrorMessage('busy')).toBe(UPLOAD_BUSY_MESSAGE)
    expect(dropErrorMessage('none')).toBeNull()
  })
})
