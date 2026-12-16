import { extractAttachmentIds } from '@shared/markdown-utils'
import type { LibraryShareKind, PublicDirectory, PublicNote } from '@shared/types'

const MAX_FOLDER_DEPTH = 64

interface SharedFolder {
  id: string
  parentId: string | null
  name: string
  color: string | null
}

export interface SharedScope {
  slug: string
  userId: string
  kind: LibraryShareKind
  targetId: string
  name: string
  folders: SharedFolder[]
}

export async function loadSharedScope(db: D1Database, slug: string): Promise<SharedScope | null> {
  const share = await db
    .prepare(`SELECT slug, user_id, kind, target_id FROM library_shares WHERE slug = ?1`)
    .bind(slug)
    .first<{ slug: string; user_id: string; kind: LibraryShareKind; target_id: string }>()
  if (!share) return null
  const base = { slug: share.slug, userId: share.user_id, kind: share.kind, targetId: share.target_id }

  if (share.kind === 'file') {
    const file = await db
      .prepare(`SELECT filename FROM attachments WHERE id = ?1 AND user_id = ?2 AND in_library = 1`)
      .bind(share.target_id, share.user_id)
      .first<{ filename: string }>()
    return file ? { ...base, name: file.filename, folders: [] } : null
  }

  const { results } = await db
    .prepare(
      `WITH RECURSIVE tree(id, parent_id, name, color, position, depth) AS (
         SELECT id, NULL, name, color, position, 1 FROM folders
          WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL
         UNION ALL
         SELECT f.id, f.parent_id, f.name, f.color, f.position, tree.depth + 1
           FROM folders f JOIN tree ON f.parent_id = tree.id
          WHERE f.user_id = ?2 AND f.deleted_at IS NULL AND tree.depth < ?3
       )
       SELECT id, parent_id AS parentId, name, color FROM tree ORDER BY depth, position, name`,
    )
    .bind(share.target_id, share.user_id, MAX_FOLDER_DEPTH)
    .all<SharedFolder>()
  return results.length ? { ...base, name: results[0]!.name, folders: results } : null
}

function folderIdList(scope: SharedScope): string {
  return JSON.stringify(scope.folders.map((folder) => folder.id))
}

export async function loadSharedDirectory(
  db: D1Database,
  scope: SharedScope,
  siteName: string,
): Promise<PublicDirectory> {
  const directory: PublicDirectory = {
    kind: 'directory',
    site: { name: siteName },
    share: { slug: scope.slug },
    target: { kind: scope.kind, name: scope.name },
    rootFolderId: scope.kind === 'folder' ? scope.targetId : null,
    folders: scope.folders,
    notes: [],
    files: [],
  }

  if (scope.kind === 'file') {
    const file = await db
      .prepare(`SELECT id, filename, mime, size FROM attachments WHERE id = ?1 AND user_id = ?2`)
      .bind(scope.targetId, scope.userId)
      .first<{ id: string; filename: string; mime: string; size: number }>()
    if (file) directory.files = [{ ...file, folderId: null }]
    return directory
  }

  const folderIds = folderIdList(scope)
  const [notes, files] = await db.batch([
    db.prepare(
      `SELECT id, folder_id AS folderId, title, excerpt, updated_at AS updatedAt FROM notes
        WHERE user_id = ?1 AND deleted_at IS NULL AND is_archived = 0
          AND folder_id IN (SELECT value FROM json_each(?2))
        ORDER BY lower(title), id`,
    ).bind(scope.userId, folderIds),
    db.prepare(
      `SELECT id, folder_id AS folderId, filename, mime, size FROM attachments
        WHERE user_id = ?1 AND in_library = 1 AND folder_id IN (SELECT value FROM json_each(?2))
        ORDER BY lower(filename), id`,
    ).bind(scope.userId, folderIds),
  ])
  directory.notes = (notes as D1Result<PublicDirectory['notes'][number]>).results
  directory.files = (files as D1Result<PublicDirectory['files'][number]>).results
  return directory
}

export async function loadSharedNote(
  db: D1Database,
  scope: SharedScope,
  noteId: string,
  siteName: string,
): Promise<PublicNote | null> {
  if (scope.kind !== 'folder') return null
  const note = await db
    .prepare(
      `SELECT n.title, n.content, n.created_at, n.updated_at, u.name, u.avatar_url
         FROM notes n JOIN users u ON u.id = n.user_id
        WHERE n.id = ?1 AND n.user_id = ?2 AND n.deleted_at IS NULL AND n.is_archived = 0
          AND n.folder_id IN (SELECT value FROM json_each(?3))`,
    )
    .bind(noteId, scope.userId, folderIdList(scope))
    .first<{ title: string; content: string; created_at: number; updated_at: number; name: string; avatar_url: string }>()
  if (!note) return null
  return {
    title: note.title,
    content: note.content,
    createdAt: note.created_at,
    updatedAt: note.updated_at,
    author: { name: note.name, avatarUrl: note.avatar_url },
    site: { name: siteName },
    share: { slug: scope.slug },
  }
}

export async function libraryShareAllowsFile(
  db: D1Database,
  slug: string,
  file: { id: string; user_id: string },
): Promise<boolean> {
  const scope = await loadSharedScope(db, slug)
  if (!scope || scope.userId !== file.user_id) return false
  if (scope.kind === 'file') return scope.targetId === file.id

  const folderIds = folderIdList(scope)
  const listed = await db
    .prepare(
      `SELECT 1 AS present FROM attachments
        WHERE id = ?1 AND user_id = ?2 AND in_library = 1 AND folder_id IN (SELECT value FROM json_each(?3))`,
    )
    .bind(file.id, scope.userId, folderIds)
    .first<{ present: number }>()
  if (listed) return true

  const { results } = await db
    .prepare(
      `SELECT content FROM notes
        WHERE user_id = ?1 AND deleted_at IS NULL AND is_archived = 0
          AND folder_id IN (SELECT value FROM json_each(?2)) AND instr(content, ?3) > 0`,
    )
    .bind(scope.userId, folderIds, file.id)
    .all<{ content: string }>()
  return results.some((note) => extractAttachmentIds(note.content).includes(file.id))
}
