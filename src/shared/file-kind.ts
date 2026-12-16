import { mediaKind } from './media'

export type FileKind = 'image' | 'video' | 'audio' | 'text' | 'other'

export function fileKind(file: { filename: string; mime: string }): FileKind {
  if (file.mime.startsWith('image/')) return 'image'
  const media = mediaKind(file.filename)
  if (media) return media
  if (
    file.mime.startsWith('text/') ||
    file.mime === 'application/json' ||
    /\.(?:txt|log|csv|json|har|xml|ya?ml)$/i.test(file.filename)
  ) return 'text'
  return 'other'
}
