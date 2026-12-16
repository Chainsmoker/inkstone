import { describe, expect, it } from 'vitest'
import type { Folder, LibraryFile } from '@shared/types'
import { groupLibraryFiles } from './group-files'

const folder = { id: 'qa' } as Folder
const file = (id: string, folderId: string | null) => ({ id, folderId }) as LibraryFile

describe('groupLibraryFiles', () => {
  it('shows files of unknown folders at the root instead of hiding them', () => {
    const groups = groupLibraryFiles([file('a', 'qa'), file('b', null), file('c', 'gone')], [folder])
    expect(groups.get('qa')?.map((item) => item.id)).toEqual(['a'])
    expect(groups.get(null)?.map((item) => item.id)).toEqual(['b', 'c'])
  })
})
