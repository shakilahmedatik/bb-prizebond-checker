import { describe, it, expect } from 'vitest'
import { normalizeBond, expandInput } from '../src/utils.js'

describe('utils', () => {
  it('normalizeBond pads and trims to 7 digits', () => {
    expect(normalizeBond('123')).toBe('0000123')
    expect(normalizeBond('00123456')).toBe('0123456')
    expect(normalizeBond('12-34 56')).toBe('00123456'.slice(-7))
  })

  it('expandInput supports ranges and lists', () => {
    const out = expandInput('0012345~0012347, 0030401, 1234708')
    expect(out).toEqual(
      expect.arrayContaining([
        '0012345',
        '0012346',
        '0012347',
        '0030401',
        '1234708',
      ])
    )
  })
})
