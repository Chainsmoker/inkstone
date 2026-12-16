import { afterEach, describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { insertFiles } from './paste'

let view: EditorView | null = null

afterEach(() => view?.destroy())

describe('insertFiles', () => {
  it('uploads one file at a time and keeps one line per file', async () => {
    view = new EditorView({ state: EditorState.create({ doc: '' }), parent: document.body })
    let active = 0
    let overlapped = false
    await insertFiles(view, [new File(['a'], 'clip.webm'), new File(['b'], 'shot.png'), new File(['c'], 'log.txt')], {
      uploadFile: async (file) => {
        overlapped ||= active > 0
        active++
        await new Promise((resolve) => setTimeout(resolve, 5))
        active--
        return { url: `/api/files/${file.name[0]}`, filename: file.name, isImage: file.name.endsWith('.png') }
      },
    })
    expect(overlapped).toBe(false)
    expect(view.state.doc.toString()).toBe(
      '![clip.webm](</api/files/c>)\n![shot](</api/files/s>)\n[log.txt](</api/files/l>)',
    )
  })
})
