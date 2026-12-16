import { describe, expect, it } from 'vitest'
import { fileKind } from './file-kind'

describe('fileKind', () => {
  it('picks a viewer from the type and the extension', () => {
    expect(fileKind({ filename: 'shot.png', mime: 'image/png' })).toBe('image')
    expect(fileKind({ filename: 'run.webm', mime: 'video/webm' })).toBe('video')
    expect(fileKind({ filename: 'note.mp3', mime: 'audio/mpeg' })).toBe('audio')
    expect(fileKind({ filename: 'server.log', mime: 'application/octet-stream' })).toBe('text')
    expect(fileKind({ filename: 'build.apk', mime: 'application/octet-stream' })).toBe('other')
  })
})
