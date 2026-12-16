export interface ByteRange {
  start: number
  end: number
}

export function parseByteRange(header: string | undefined, size: number): ByteRange | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '')
  if (!match || (!match[1] && !match[2])) return null
  if (!match[1]) {
    const length = Number(match[2])
    return length && size ? { start: Math.max(0, size - length), end: size - 1 } : 'unsatisfiable'
  }
  const start = Number(match[1])
  const end = match[2] ? Number(match[2]) : size - 1
  if (match[2] && end < start) return null
  if (start >= size) return 'unsatisfiable'
  return { start, end: Math.min(end, size - 1) }
}
