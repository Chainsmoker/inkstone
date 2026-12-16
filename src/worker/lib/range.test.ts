import { describe, expect, it } from 'vitest'
import { parseByteRange } from './range'

describe('parseByteRange', () => {
  it('reads bounded, open-ended and suffix ranges', () => {
    expect(parseByteRange('bytes=0-1', 100)).toEqual({ start: 0, end: 1 })
    expect(parseByteRange('bytes=40-', 100)).toEqual({ start: 40, end: 99 })
    expect(parseByteRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 })
    expect(parseByteRange('bytes=90-500', 100)).toEqual({ start: 90, end: 99 })
  })

  it('rejects ranges that start past the end', () => {
    expect(parseByteRange('bytes=100-', 100)).toBe('unsatisfiable')
    expect(parseByteRange('bytes=-0', 100)).toBe('unsatisfiable')
  })

  it('ignores missing, malformed and multi-part ranges', () => {
    expect(parseByteRange(undefined, 100)).toBeNull()
    expect(parseByteRange('bytes=-', 100)).toBeNull()
    expect(parseByteRange('bytes=5-2', 100)).toBeNull()
    expect(parseByteRange('bytes=0-1,4-5', 100)).toBeNull()
  })
})
