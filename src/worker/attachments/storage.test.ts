import { describe, expect, it } from 'vitest'
import { attachmentObjectKey } from './keys'
import { renameKeepingExtension } from './storage'

const current = { filename: 'clip.webm', mime: 'video/webm' }
const key = (filename: string) => attachmentObjectKey({ id: 'file', user_id: 'user', mime: current.mime, filename })

describe('renameKeepingExtension', () => {
  it.each(['login bug', 'login bug.mp4', 'v1.2', `${'x'.repeat(300)}.webm`, `${'x'.repeat(300)}`])(
    'keeps the stored object reachable after renaming to %s',
    (requested) => {
      const renamed = renameKeepingExtension(requested, current)
      expect(key(renamed)).toBe(key(current.filename))
      expect(renamed.length).toBeLessThanOrEqual(180)
    },
  )

  it.each([
    ['shot.png', 'image/png', 'captura', 'captura.png'],
    ['contrato.txt', 'text/plain', 'acuerdo', 'acuerdo.txt'],
    ['IMG.PNG', 'image/png', 'Login.PNG', 'Login.PNG'],
    ['README', 'application/octet-stream', 'LEEME', 'LEEME'],
  ])('renames %s (%s) to %s as %s', (filename, mime, requested, expected) => {
    expect(renameKeepingExtension(requested, { filename, mime })).toBe(expected)
  })

  it('leaves a matching extension alone', () => {
    expect(renameKeepingExtension('pasos.webm', current)).toBe('pasos.webm')
  })
})
