import { Hono } from 'hono'
import type { LibraryShare, LibraryShareKind } from '@shared/types'
import type { AppBindings } from '../env'
import { ApiError } from '../lib/errors'
import { newSlug } from '../lib/id'
import { requireAuth } from '../middleware/auth'

export const libraryShareRoutes = new Hono<AppBindings>()

interface LibraryShareRow {
  slug: string
  kind: LibraryShareKind
  target_id: string
  views: number
  created_at: number
}

const COLUMNS = `slug, kind, target_id, views, created_at`

function toShare(row: LibraryShareRow, origin: string): LibraryShare {
  return {
    slug: row.slug,
    url: `${origin}/s/${row.slug}`,
    kind: row.kind,
    targetId: row.target_id,
    views: row.views,
    createdAt: row.created_at,
  }
}

function parseKind(value: string): LibraryShareKind {
  if (value === 'folder' || value === 'file') return value
  throw ApiError.badRequest('kind must be folder or file')
}

libraryShareRoutes.use('*', requireAuth)

libraryShareRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUMNS} FROM library_shares WHERE user_id = ?1 ORDER BY created_at DESC, slug DESC`,
  ).bind(c.get('userId')).all<LibraryShareRow>()
  const origin = new URL(c.req.url).origin
  return c.json({ shares: results.map((row) => toShare(row, origin)) })
})

libraryShareRoutes.post('/:kind/:targetId', async (c) => {
  const userId = c.get('userId')
  const kind = parseKind(c.req.param('kind'))
  const targetId = c.req.param('targetId')
  const target = await c.env.DB.prepare(
    kind === 'folder'
      ? `SELECT id FROM folders WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL`
      : `SELECT id FROM attachments WHERE id = ?1 AND user_id = ?2 AND in_library = 1`,
  ).bind(targetId, userId).first<{ id: string }>()
  if (!target) throw ApiError.notFound(kind === 'folder' ? 'Folder not found' : 'File not found')

  await c.env.DB.prepare(
    `INSERT INTO library_shares (slug, user_id, kind, target_id, views, created_at)
     VALUES (?1, ?2, ?3, ?4, 0, ?5)
     ON CONFLICT(user_id, kind, target_id) DO NOTHING`,
  ).bind(newSlug(), userId, kind, targetId, Date.now()).run()
  const row = await c.env.DB.prepare(
    `SELECT ${COLUMNS} FROM library_shares WHERE user_id = ?1 AND kind = ?2 AND target_id = ?3`,
  ).bind(userId, kind, targetId).first<LibraryShareRow>()
  return c.json({ share: toShare(row!, new URL(c.req.url).origin) })
})

libraryShareRoutes.delete('/:kind/:targetId', async (c) => {
  await c.env.DB.prepare(`DELETE FROM library_shares WHERE user_id = ?1 AND kind = ?2 AND target_id = ?3`)
    .bind(c.get('userId'), parseKind(c.req.param('kind')), c.req.param('targetId'))
    .run()
  return c.json({ ok: true })
})
