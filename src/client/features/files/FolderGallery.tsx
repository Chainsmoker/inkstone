import { useMemo, useRef, useState } from 'react';
import { ChevronRight, Download, Globe, Share2, FilePlus2, FileText, FolderClosed, FolderInput, MoreHorizontal, Pencil, Trash2, Upload } from 'lucide-react';
import type { LibraryFile } from '@shared/types';
import { cn } from '../../lib/cn';
import { Menu } from '../../components/overlay';
import { Button, IconButton } from '../../components/primitives';
import { Empty } from '../../components/feedback';
import { folderPath } from '../../lib/folders';
import { formatBytes } from '../../lib/time';
import { t, useLocale } from '../../lib/i18n';
import { useFiles } from '../../store/files';
import { useNotes } from '../../store/notes';
import { useUi } from '../../store/ui';
import { FolderPicker } from '../folders/FolderPicker';
import { groupExplorerNotes } from '../sidebar/ExplorerNote';
import { useFileDrop } from '../workspace/file-drop';
import { confirmRemoveFile, useLibraryRefresh } from './file-actions';
import { downloadFile, FileKindIcon } from './file-basics';
import { CARD, FileThumb, Section } from './gallery-parts';
import { groupLibraryFiles } from './group-files';

export function FolderGallery({ folderId }: { folderId: string | null }) {
    const locale = useLocale();
    const folders = useNotes((s) => s.folders);
    const notes = useNotes((s) => s.notes);
    const files = useFiles((s) => s.files);
    const uploading = useFiles((s) => s.uploading);
    const shares = useFiles((s) => s.shares);
    const inputRef = useRef<HTMLInputElement>(null);
    useLibraryRefresh();
    const current = folders.find((folder) => folder.id === folderId) ?? null;
    const currentId = current?.id ?? null;
    const path = folderPath(folders, currentId);
    const childFolders = folders.filter((folder) => (folder.parentId ?? null) === currentId);
    const folderNotes = useMemo(() => groupExplorerNotes(notes, folders, locale).get(currentId) ?? [], [notes, folders, locale, currentId]);
    const folderFiles = useMemo(() => groupLibraryFiles(files, folders).get(currentId) ?? [], [files, folders, currentId]);
    const add = (selected: File[]) => void useFiles.getState().add(selected, currentId);
    const { dragging, dropProps } = useFileDrop((selected) => add(selected));
    const empty = !childFolders.length && !folderNotes.length && !folderFiles.length;
    return (<div {...dropProps} data-folder-gallery className={cn('flex h-full min-h-0 flex-col bg-[var(--bg-editor)]', dragging && 'ring-2 ring-inset ring-[var(--accent)]')}>
        <header className="flex h-11 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] px-3">
            <nav className="flex min-w-0 flex-1 items-center gap-1 text-[13px]">
                <button type="button" onClick={() => useUi.getState().openGallery(null)} className="shrink-0 rounded px-1 font-semibold hover:bg-[var(--bg-hover)]">{t('files.title')}</button>
                {path.map((folder) => (<span key={folder.id} className="flex min-w-0 items-center gap-1">
                    <ChevronRight size={12} className="shrink-0 text-[var(--text-quaternary)]"/>
                    <button type="button" onClick={() => useUi.getState().openGallery(folder.id)} className="min-w-0 truncate rounded px-1 hover:bg-[var(--bg-hover)]">{folder.name}</button>
                </span>))}
            </nav>
            {uploading && <span role="status" className="min-w-0 truncate text-[12px] text-[var(--text-tertiary)]">{t('files.uploading_value0', { value0: uploading })}</span>}
            {current && <Button size="sm" variant="ghost" icon={shares.some((share) => share.targetId === current.id) ? <Globe size={13} className="text-[var(--accent)]"/> : <Share2 size={13}/>} onClick={() => useUi.getState().setSharing({ kind: 'folder', id: current.id, name: current.name })}>{t('files.share')}</Button>}
            <Button size="sm" variant="ghost" icon={<FilePlus2 size={13}/>} onClick={() => void useNotes.getState().createNote({ folderId: currentId })}>{t('common.new_note')}</Button>
            <Button size="sm" variant="primary" icon={<Upload size={13}/>} onClick={() => inputRef.current?.click()}>{t('files.upload')}</Button>
            <input ref={inputRef} data-gallery-input type="file" multiple hidden onChange={(event) => {
                add([...(event.target.files ?? [])]);
                event.target.value = '';
            }}/>
        </header>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
            {empty && <Empty art="folder" title={t('files.this_folder_is_empty')} description={t('files.drop_files_here')}/>}
            {childFolders.length > 0 && (<Section title={t('navigation.folder')}>
                {childFolders.map((folder) => (<button key={folder.id} type="button" onClick={() => {
                    useUi.getState().expandFolder(folder.id);
                    useUi.getState().openGallery(folder.id);
                }} className={cn(CARD, 'flex items-center gap-2 p-3 text-left')}>
                    <FolderClosed size={16} className="shrink-0" style={{ color: folder.color ?? undefined }}/>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{folder.name}</span>
                    {shares.some((share) => share.targetId === folder.id) && <Globe size={12} aria-label={t('files.shared')} className="shrink-0 text-[var(--accent)]"/>}
                </button>))}
            </Section>)}
            {folderNotes.length > 0 && (<Section title={t('common.note')}>
                {folderNotes.map((note) => (<button key={note.id} type="button" data-gallery-note onClick={() => void useNotes.getState().openNote(note.id)} className={cn(CARD, 'flex min-h-28 flex-col gap-1 p-3 text-left')}>
                    <span className="flex items-center gap-1.5">
                        <FileText size={14} className="shrink-0 text-[var(--accent)]"/>
                        <span className="truncate text-[13px] font-semibold">{note.title || t('common.untitled_note')}</span>
                    </span>
                    <span className="line-clamp-4 text-[12px] leading-relaxed text-[var(--text-tertiary)]">{note.excerpt}</span>
                </button>))}
            </Section>)}
            {folderFiles.length > 0 && (<Section title={t('files.title')}>
                {folderFiles.map((file) => <FileCard key={file.id} file={file}/>)}
            </Section>)}
        </div>
    </div>);
}

function FileCard({ file }: { file: LibraryFile }) {
    const folders = useNotes((s) => s.folders);
    const viewFile = useUi((s) => s.viewFile);
    const shared = useFiles((s) => s.shares.some((share) => share.targetId === file.id));
    const anchor = useRef<HTMLDivElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [moving, setMoving] = useState(false);
    return (<div data-gallery-file className={cn(CARD, 'group')}>
        <FileThumb file={file} onOpen={() => viewFile(file.id)}/>
        <div ref={anchor} className="flex items-center gap-1.5 py-1.5 pr-1 pl-2.5">
            <FileKindIcon file={file} size={13} className="shrink-0 text-[var(--text-tertiary)]"/>
            <span title={file.filename} className="min-w-0 flex-1 truncate text-[12.5px]">{file.filename}</span>
            {shared && <Globe size={12} aria-label={t('files.shared')} className="shrink-0 text-[var(--accent)]"/>}
            <span className="shrink-0 text-[11px] text-[var(--text-quaternary)]">{formatBytes(file.size)}</span>
            <IconButton label={t('common.more_actions')} size="sm" onClick={() => setMenuOpen(true)}><MoreHorizontal size={13}/></IconButton>
        </div>
        <Menu anchor={anchor} open={menuOpen} onClose={() => setMenuOpen(false)} items={[
            { id: 'open', label: t('files.open_and_rename'), icon: <Pencil size={13}/>, onSelect: () => viewFile(file.id) },
            { id: 'share', label: t('files.share_link'), icon: <Share2 size={13}/>, onSelect: () => useUi.getState().setSharing({ kind: 'file', id: file.id, name: file.filename }) },
            { id: 'download', label: t('files.download'), icon: <Download size={13}/>, onSelect: () => downloadFile(file) },
            { id: 'move', label: t('notes.move_to_folder'), icon: <FolderInput size={13}/>, onSelect: () => setMoving(true) },
            { id: 'delete', label: t('common.delete'), icon: <Trash2 size={13}/>, tone: 'danger', separatorBefore: true, onSelect: () => void confirmRemoveFile(file) },
        ]}/>
        <FolderPicker open={moving} title={t('notes.move_to_folder')} folders={folders} currentId={file.folderId} onSelect={(folderId) => void useFiles.getState().update(file.id, { folderId })} onClose={() => setMoving(false)}/>
    </div>);
}
