import type { ReactNode } from 'react';
import { fileKind } from '@shared/file-kind';
import { FileKindIcon } from './file-basics';

export const CARD = 'min-w-0 overflow-hidden rounded-[var(--r-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--accent)]';

export function Section({ title, children }: { title: string; children: ReactNode }) {
    return (<section>
        <h2 className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--text-quaternary)] uppercase">{title}</h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">{children}</div>
    </section>);
}

export function FileThumb({ file, onOpen }: { file: { filename: string; mime: string; url: string }; onOpen: () => void }) {
    const kind = fileKind(file);
    return (<button type="button" aria-label={file.filename} onClick={onOpen} className="flex aspect-video w-full items-center justify-center bg-[var(--bg-inset)]">
        {kind === 'image' ? <img src={file.url} alt="" loading="lazy" className="size-full object-cover"/>
            : kind === 'video' ? <video src={`${file.url}#t=0.1`} preload="metadata" muted playsInline className="pointer-events-none size-full object-cover"/>
                : <FileKindIcon file={file} size={34} className="text-[var(--text-quaternary)]"/>}
    </button>);
}
