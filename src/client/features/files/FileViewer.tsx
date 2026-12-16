import { useRef, useState } from 'react';
import { Download, FolderInput, Share2, Trash2 } from 'lucide-react';
import type { LibraryFile } from '@shared/types';
import { useEscape } from '../../components/overlay';
import { cn } from '../../lib/cn';
import { t } from '../../lib/i18n';
import { useFiles } from '../../store/files';
import { useNotes } from '../../store/notes';
import { useUi } from '../../store/ui';
import { FolderPicker } from '../folders/FolderPicker';
import { confirmRemoveFile } from './file-actions';
import { downloadFile } from './file-basics';
import { MediaViewer, ViewerAction } from './MediaViewer';

export function FileViewer() {
    const viewingFileId = useUi((s) => s.viewingFileId);
    const files = useFiles((s) => s.files);
    const file = files.find((item) => item.id === viewingFileId);
    if (!file) return null;
    return <Viewer file={file} siblings={files.filter((item) => item.folderId === file.folderId)}/>;
}

function Viewer({ file, siblings }: { file: LibraryFile; siblings: LibraryFile[] }) {
    const viewFile = useUi((s) => s.viewFile);
    const folders = useNotes((s) => s.folders);
    const panelRef = useRef<HTMLDivElement>(null);
    const [moving, setMoving] = useState(false);
    const index = siblings.findIndex((item) => item.id === file.id);
    return (<MediaViewer file={file} panelRef={panelRef} position={{ index, total: siblings.length }} onClose={() => viewFile(null)} onStep={(offset) => viewFile(siblings[(index + offset + siblings.length) % siblings.length]!.id)} title={<FileName key={file.id} file={file} onDone={() => panelRef.current?.focus()}/>} actions={<>
        <ViewerAction label={t('files.share_link')} onClick={() => useUi.getState().setSharing({ kind: 'file', id: file.id, name: file.filename })}><Share2 size={16}/></ViewerAction>
        <ViewerAction label={t('files.download')} onClick={() => downloadFile(file)}><Download size={16}/></ViewerAction>
        <ViewerAction label={t('notes.move_to_folder')} onClick={() => setMoving(true)}><FolderInput size={16}/></ViewerAction>
        <ViewerAction label={t('common.delete')} onClick={() => void confirmRemoveFile(file)}><Trash2 size={16}/></ViewerAction>
    </>}>
        <FolderPicker open={moving} title={t('notes.move_to_folder')} folders={folders} currentId={file.folderId} onSelect={(folderId) => void useFiles.getState().update(file.id, { folderId })} onClose={() => setMoving(false)}/>
    </MediaViewer>);
}

function FileName({ file, onDone }: { file: LibraryFile; onDone: () => void }) {
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(file.filename);
    const finished = useRef(false);
    const finish = (commit: boolean) => {
        if (finished.current) return;
        finished.current = true;
        setEditing(false);
        const next = name.trim();
        if (commit && next && next !== file.filename) void useFiles.getState().update(file.id, { filename: next });
    };
    useEscape(editing, () => {
        finish(false);
        onDone();
    });
    const style = 'max-w-full rounded-md border px-1 text-[14px] font-medium';
    if (!editing) return (<button type="button" title={t('sidebar.rename')} onClick={() => {
        finished.current = false;
        setName(file.filename);
        setEditing(true);
    }} className={cn(style, 'block truncate border-transparent text-left text-white/90 hover:border-white/20')}>{file.filename}</button>);
    return (<input aria-label={t('files.name')} autoFocus value={name} maxLength={180} onFocus={(event) => {
        const dot = event.target.value.lastIndexOf('.');
        event.target.setSelectionRange(0, dot > 0 ? dot : event.target.value.length);
    }} onChange={(event) => setName(event.target.value)} onBlur={() => finish(true)} onKeyDown={(event) => {
        if (event.key !== 'Enter') return;
        finish(true);
        onDone();
    }} className={cn(style, 'block w-[min(480px,100%)] border-white/35 bg-white/5 text-white outline-none')}/>);
}

