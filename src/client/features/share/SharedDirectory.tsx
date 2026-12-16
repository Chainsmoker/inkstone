import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Download, FileText, FolderClosed } from 'lucide-react';
import type { PublicDirectory, PublicNote } from '@shared/types';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatBytes } from '../../lib/time';
import { t, useLocale } from '../../lib/i18n';
import { Empty, LoadingBlock } from '../../components/feedback';
import { downloadFile, FileKindIcon } from '../files/file-basics';
import { CARD, FileThumb, Section } from '../files/gallery-parts';
import { MediaViewer, ViewerAction } from '../files/MediaViewer';
import { SharedNoteArticle } from './SharedNoteArticle';

type View = { dir: string | null; note: string | null; file: string | null };

function readView(): View {
    const params = new URLSearchParams(location.search);
    return { dir: params.get('dir'), note: params.get('note'), file: params.get('file') };
}

function useView(): [View, (next: Partial<View>, replace?: boolean) => void] {
    const [view, setView] = useState(readView);
    useEffect(() => {
        const sync = () => setView(readView());
        window.addEventListener('popstate', sync);
        return () => window.removeEventListener('popstate', sync);
    }, []);
    const navigate = useCallback((next: Partial<View>, replace = false) => {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(next)) {
            if (value) params.set(key, value);
        }
        const query = params.toString();
        const url = `${location.pathname}${query ? `?${query}` : ''}`;
        if (replace) history.replaceState(history.state, '', url);
        else history.pushState({ inShare: true }, '', url);
        setView(readView());
    }, []);
    return [view, navigate];
}

export function SharedDirectory({ directory }: { directory: PublicDirectory }) {
    useLocale();
    const [view, navigate] = useView();
    const slug = directory.share.slug;
    const files = directory.files.map((file) => ({ ...file, url: `/api/files/${file.id}?share=${slug}` }));
    const openFile = files.find((file) => file.id === view.file) ?? null;
    const openNote = directory.notes.find((note) => note.id === view.note) ?? null;
    const requested = openFile?.folderId ?? openNote?.folderId ?? view.dir;
    const current = directory.folders.find((folder) => folder.id === requested)
        ?? directory.folders.find((folder) => folder.id === directory.rootFolderId)
        ?? null;
    const currentId = current?.id ?? null;
    const siblings = files.filter((file) => file.folderId === currentId);
    const childFolders = directory.folders.filter((folder) => folder.parentId === currentId && folder.id !== directory.rootFolderId);
    const folderNotes = directory.notes.filter((note) => note.folderId === currentId);
    const path: PublicDirectory['folders'] = [];
    for (let folder = current; folder && path.length < directory.folders.length;) {
        path.unshift(folder);
        const parentId: string | null = folder.parentId;
        folder = directory.folders.find((item) => item.id === parentId) ?? null;
    }
    const closeFile = () => {
        if (history.state?.inShare) history.back();
        else navigate({ dir: currentId }, true);
    };

    if (directory.target.kind === 'file') {
        const file = files[0];
        if (!file) return null;
        return (<MediaViewer file={file} title={<h1 className="truncate px-1 text-[14px] font-medium text-white/90">{file.filename}</h1>} actions={<ViewerAction label={t('files.download')} onClick={() => downloadFile(file)}><Download size={16}/></ViewerAction>}/>);
    }

    const index = openFile ? siblings.findIndex((file) => file.id === openFile.id) : -1;
    return (<div className="pt-5">
        <nav className="-mx-1 flex flex-wrap items-center gap-1 text-[13px]">
            {path.map((folder, position) => (<span key={folder.id} className="flex min-w-0 items-center gap-1">
                {position > 0 && <ChevronRight size={12} className="shrink-0 text-[var(--text-quaternary)]"/>}
                <button type="button" onClick={() => navigate({ dir: folder.id })} className={cn('min-w-0 truncate rounded px-1 py-0.5 hover:bg-[var(--bg-hover)]', position === 0 && 'font-semibold')}>{folder.name}</button>
            </span>))}
        </nav>
        {openNote ? (<div className="mx-auto max-w-[820px] pt-6">
            <SharedNote key={openNote.id} slug={slug} noteId={openNote.id}/>
        </div>) : (<div className="space-y-6 pt-5">
            {!childFolders.length && !folderNotes.length && !siblings.length && <Empty art="folder" title={t('files.this_folder_is_empty')}/>}
            {childFolders.length > 0 && (<Section title={t('navigation.folder')}>
                {childFolders.map((folder) => (<button key={folder.id} type="button" data-shared-folder onClick={() => navigate({ dir: folder.id })} className={cn(CARD, 'flex items-center gap-2 p-3 text-left')}>
                    <FolderClosed size={16} className="shrink-0" style={{ color: folder.color ?? undefined }}/>
                    <span className="truncate text-[13px] font-medium">{folder.name}</span>
                </button>))}
            </Section>)}
            {folderNotes.length > 0 && (<Section title={t('common.note')}>
                {folderNotes.map((note) => (<button key={note.id} type="button" data-shared-note onClick={() => navigate({ note: note.id })} className={cn(CARD, 'flex min-h-28 flex-col gap-1 p-3 text-left')}>
                    <span className="flex items-center gap-1.5">
                        <FileText size={14} className="shrink-0 text-[var(--accent)]"/>
                        <span className="truncate text-[13px] font-semibold">{note.title || t('common.untitled_note')}</span>
                    </span>
                    <span className="line-clamp-4 text-[12px] leading-relaxed text-[var(--text-tertiary)]">{note.excerpt}</span>
                </button>))}
            </Section>)}
            {siblings.length > 0 && (<Section title={t('files.title')}>
                {siblings.map((file) => (<div key={file.id} data-shared-file className={CARD}>
                    <FileThumb file={file} onOpen={() => navigate({ file: file.id })}/>
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5">
                        <FileKindIcon file={file} size={13} className="shrink-0 text-[var(--text-tertiary)]"/>
                        <span title={file.filename} className="min-w-0 flex-1 truncate text-[12.5px]">{file.filename}</span>
                        <span className="shrink-0 text-[11px] text-[var(--text-quaternary)]">{formatBytes(file.size)}</span>
                    </div>
                </div>))}
            </Section>)}
        </div>)}
        {openFile && (<MediaViewer file={openFile} position={{ index, total: siblings.length }} onClose={closeFile} onStep={(offset) => navigate({ file: siblings[(index + offset + siblings.length) % siblings.length]!.id }, true)} title={<h2 className="truncate px-1 text-[14px] font-medium text-white/90">{openFile.filename}</h2>} actions={<ViewerAction label={t('files.download')} onClick={() => downloadFile(openFile)}><Download size={16}/></ViewerAction>}/>)}
    </div>);
}

function SharedNote({ slug, noteId }: { slug: string; noteId: string }) {
    const [note, setNote] = useState<PublicNote | null>(null);
    const [failed, setFailed] = useState(false);
    const dark = document.documentElement.dataset.theme === 'dark';
    useEffect(() => {
        const controller = new AbortController();
        api.share.note(slug, noteId, controller.signal)
            .then((result) => { if (!controller.signal.aborted) setNote(result); })
            .catch(() => { if (!controller.signal.aborted) setFailed(true); });
        return () => controller.abort();
    }, [slug, noteId]);
    if (failed) return <p role="alert" className="pt-10 text-center text-[13px] text-[var(--text-tertiary)]">{t('share.content_unavailable')}</p>;
    if (!note) return <LoadingBlock label={t('share.opening')}/>;
    return <SharedNoteArticle note={note} dark={dark}/>;
}
