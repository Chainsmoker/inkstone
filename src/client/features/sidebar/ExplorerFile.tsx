import type { LibraryFile } from '@shared/types';
import { useUi } from '../../store/ui';
import { FileKindIcon } from '../files/file-basics';

export function ExplorerFile({ file, depth }: { file: LibraryFile; depth: number }) {
    return (<div role="treeitem" aria-level={depth + 1} data-tree-file-id={file.id}>
        <button type="button" title={file.filename} onClick={() => {
            useUi.getState().openGallery(file.folderId);
            useUi.getState().viewFile(file.id);
        }} className="flex h-11 w-full items-center gap-1 rounded-[var(--r-md)] pr-1 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] md:h-[30px]" style={{ paddingLeft: 6 + depth * 13 }}>
            <span className="w-8 shrink-0 md:w-4"/>
            <FileKindIcon file={file} size={14} className="shrink-0 text-[var(--text-tertiary)]"/>
            <span className="min-w-0 flex-1 truncate pl-1 text-[12.5px]">{file.filename}</span>
        </button>
    </div>);
}
