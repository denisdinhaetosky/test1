import { describe, expect, it } from 'vitest'
import {
  CAMERA_MOTIONS,
  CAMERA_MOTION_STORAGE_KEY,
  DEFAULT_CAMERA_MOTION,
  fitOptions,
  readCameraMotion,
  writeCameraMotion,
} from './cameraMotion'
import { CAMERA_MOTION_OPTIONS } from './settingsMessages'

const store = (value: string | null) => ({ getItem: (key: string) => (key === CAMERA_MOTION_STORAGE_KEY ? value : null) })

describe('camera motion storage (TC-FE38-03)', () => {
  it('defaults to jump', () => {
    expect(DEFAULT_CAMERA_MOTION).toBe('jump')
    expect(readCameraMotion(store(null))).toBe('jump')
    expect(readCameraMotion(null)).toBe('jump')
  })

  it('reads a valid choice and ignores any other value', () => {
    expect(readCameraMotion(store('fly'))).toBe('fly')
    expect(readCameraMotion(store('jump'))).toBe('jump')
    expect(readCameraMotion(store('slide'))).toBe('jump')
    expect(readCameraMotion(store(''))).toBe('jump')
  })

  it('treats a storage that throws as no memory', () => {
    const blocked = { getItem: () => { throw new Error('blocked') } }
    expect(readCameraMotion(blocked)).toBe('jump')
    expect(() => writeCameraMotion({ setItem: () => { throw new Error('full') } }, 'fly')).not.toThrow()
  })

  it('writes under the documented key', () => {
    const written: [string, string][] = []
    writeCameraMotion({ setItem: (k, v) => void written.push([k, v]) }, 'fly')
    expect(written).toEqual([['mapViewer.cameraMotion', 'fly']])
    expect(() => writeCameraMotion(null, 'fly')).not.toThrow()
  })
})

describe('fitOptions (TC-FE38-01, TC-FE38-02)', () => {
  const frame = { padding: 60, maxZoom: 18 } as const

  it('jump keeps the frame and turns the animation off', () => {
    expect(fitOptions('jump', frame)).toEqual({ padding: 60, maxZoom: 18, animate: false })
  })

  it('fly is the frame as it was, with no animate option', () => {
    const options = fitOptions('fly', frame)
    expect(options).toEqual({ padding: 60, maxZoom: 18 })
    expect('animate' in options).toBe(false)
  })

  it('does not change the frame it was given', () => {
    fitOptions('jump', frame)
    expect(frame).toEqual({ padding: 60, maxZoom: 18 })
  })
})

describe('settings texts', () => {
  it('has a label and a sentence for every choice, in the order of the list', () => {
    expect(CAMERA_MOTION_OPTIONS.map((o) => o.value)).toEqual([...CAMERA_MOTIONS])
    for (const option of CAMERA_MOTION_OPTIONS) {
      expect(option.label.length).toBeGreaterThan(0)
      expect(option.description.endsWith('.')).toBe(true)
    }
    expect(CAMERA_MOTION_OPTIONS[0]).toMatchObject({ label: 'Chuyển ngay', description: 'Bản đồ tới vị trí mới ngay, không có hiệu ứng.' })
  })
})
