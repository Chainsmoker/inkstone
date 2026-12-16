import { File as FileIcon, FileAudio, FileImage, FileText, FileVideo } from 'lucide-react';
import { fileKind } from '@shared/file-kind';
import type { LibraryFile } from '@shared/types';

export function FileKindIcon({ file, size = 14, className }: { file: Pick<LibraryFile, 'filename' | 'mime'>; size?: number; className?: string }) {
    const Icon = { image: FileImage, video: FileVideo, audio: FileAudio, text: FileText, other: FileIcon }[fileKind(file)];
    return <Icon size={size} className={className}/>;
}

export function downloadFile(file: Pick<LibraryFile, 'url' | 'filename'>): void {
    const anchor = document.createElement('a');
    anchor.href = file.url;
    anchor.download = file.filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
}
