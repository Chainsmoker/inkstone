import { describe, expect, it } from 'vitest'
import { libraryShareAllowsFile } from './library'

function fakeDb(share: Record<string, string> | null): D1Database {
  return {
    prepare: (sql: string) => ({
      bind: () => ({
        first: async () => sql.includes('FROM library_shares') ? share : { filename: 'one.txt' },
      }),
    }),
  } as unknown as D1Database
}

const share = { slug: 'slug', user_id: 'owner', kind: 'file', target_id: 'one' }

describe('libraryShareAllowsFile', () => {
  it('allows only the shared file of the owner', async () => {
    const db = fakeDb(share)
    await expect(libraryShareAllowsFile(db, 'slug', { id: 'one', user_id: 'owner' })).resolves.toBe(true)
    await expect(libraryShareAllowsFile(db, 'slug', { id: 'two', user_id: 'owner' })).resolves.toBe(false)
    await expect(libraryShareAllowsFile(db, 'slug', { id: 'one', user_id: 'other' })).resolves.toBe(false)
  })

  it('denies everything once the link is revoked', async () => {
    await expect(libraryShareAllowsFile(fakeDb(null), 'slug', { id: 'one', user_id: 'owner' })).resolves.toBe(false)
  })
})
