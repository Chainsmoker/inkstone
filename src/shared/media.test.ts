import { describe, expect, it } from 'vitest'
import { mediaKind } from './media'

describe('mediaKind', () => {
  it('classifies video and audio filenames by extension', () => {
    expect(mediaKind('login bug.MP4')).toBe('video')
    expect(mediaKind('clip.webm')).toBe('video')
    expect(mediaKind('voice note.m4a')).toBe('audio')
  })

  it('ignores images, documents and names without an extension', () => {
    expect(mediaKind('shot.png')).toBeNull()
    expect(mediaKind('report.pdf')).toBeNull()
    expect(mediaKind('mp4')).toBeNull()
  })
})
