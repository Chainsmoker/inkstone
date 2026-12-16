import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { fileKind } from '@shared/file-kind';
import { Tooltip, useDialogFocus, useEscape, useLockScroll } from '../../components/overlay';
import { IconButton } from '../../components/primitives';
import { cn } from '../../lib/cn';
import { t } from '../../lib/i18n';
import { formatBytes } from '../../lib/time';
import { FileKindIcon } from './file-basics';

const TEXT_PREVIEW_MAX_BYTES = 512 * 1024;
export const CHROME_BUTTON = 'text-white/65 hover:bg-white/10 hover:text-white';

export interface ViewableFile {
    id: string;
    filename: string;
    mime: string;
    size: number;
    url: string;
}

export function MediaViewer({ file, position, title, actions, onStep, onClose, panelRef, children }: {
    file: ViewableFile;
    position?: { index: number; total: number };
    title: ReactNode;
    actions: ReactNode;
    onStep?: (offset: number) => void;
    onClose?: () => void;
    panelRef?: RefObject<HTMLDivElement | null>;
    children?: ReactNode;
}) {
    const ownRef = useRef<HTMLDivElement>(null);
    const ref = panelRef ?? ownRef;
    useEscape(Boolean(onClose), () => onClose?.());
    useLockScroll(true);
    useDialogFocus(true, ref, ref);
    const many = Boolean(onStep && position && position.total > 1);
    const onKeyDown = (event: KeyboardEvent) => {
        const target = event.target as Element;
        if (!many || !event.currentTarget.contains(target) || target.closest('input, video, audio, pre')) return;
        if (event.key === 'ArrowLeft') onStep!(-1);
        else if (event.key === 'ArrowRight') onStep!(1);
    };
    return createPortal(<div ref={ref} role="dialog" aria-modal="true" aria-label={file.filename} tabIndex={-1} onKeyDown={onKeyDown} className="app-viewport-fixed anim-fade fixed z-[180] flex flex-col bg-[oklch(11%_0_0)] text-white outline-none">
        <header className="flex shrink-0 items-center gap-3 px-3 pt-[calc(10px+env(safe-area-inset-top))] pb-2 md:px-5">
            <div className="min-w-0 flex-1">
                {title}
                <p className="px-1 text-[11.5px] tabular text-white/45">
                    {formatBytes(file.size)}{many && ` · ${position!.index + 1} / ${position!.total}`}
                </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {actions}
                {onClose && (<>
                    <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/15"/>
                    <ViewerAction label={t('common.close')} onClick={onClose}><X size={17}/></ViewerAction>
                </>)}
            </div>
        </header>
        <div className="relative min-h-0 flex-1">
            <div data-viewer-stage onClick={(event: MouseEvent) => {
                if (event.target === event.currentTarget) onClose?.();
            }} className="flex size-full items-center justify-center px-3 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))] md:px-20">
                <FilePreview key={file.id} file={file}/>
            </div>
            {many && (<>
                <Arrow label={t('files.previous')} className="left-2 md:left-4" onClick={() => onStep!(-1)}><ChevronLeft size={20}/></Arrow>
                <Arrow label={t('files.next')} className="right-2 md:right-4" onClick={() => onStep!(1)}><ChevronRight size={20}/></Arrow>
            </>)}
        </div>
        {children}
    </div>, document.body);
}

export function ViewerAction({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
    return (<Tooltip label={label} side="bottom">
        <IconButton label={label} onClick={onClick} className={CHROME_BUTTON}>{children}</IconButton>
    </Tooltip>);
}

function Arrow({ label, className, onClick, children }: { label: string; className: string; onClick: () => void; children: ReactNode }) {
    return (<button type="button" aria-label={label} onClick={onClick} className={cn('absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white/70 transition-colors hover:bg-white/15 hover:text-white', className)}>
        {children}
    </button>);
}

function FilePreview({ file }: { file: ViewableFile }) {
    const kind = fileKind(file);
    if (kind === 'image') return <img src={file.url} alt={file.filename} className="max-h-full max-w-full object-contain"/>;
    if (kind === 'video') return <video src={file.url} controls preload="metadata" playsInline className="size-full max-w-6xl object-contain"/>;
    if (kind === 'audio') return <audio src={file.url} controls preload="metadata" className="w-full max-w-xl"/>;
    if (kind === 'text' && file.size <= TEXT_PREVIEW_MAX_BYTES) return <TextPreview url={file.url}/>;
    return (<div className="flex flex-col items-center gap-3 text-white/55">
        <FileKindIcon file={file} size={44}/>
        <p className="text-[13px]">{t('files.no_preview')}</p>
    </div>);
}

function TextPreview({ url }: { url: string }) {
    const [text, setText] = useState<string | null>(null);
    useEffect(() => {
        const controller = new AbortController();
        fetch(url, { credentials: 'same-origin', signal: controller.signal })
            .then((response) => response.ok ? response.text() : Promise.reject(new Error(String(response.status))))
            .then(setText)
            .catch(() => { if (!controller.signal.aborted) setText(t('files.no_preview')); });
        return () => controller.abort();
    }, [url]);
    return <pre tabIndex={0} className="h-full w-full max-w-4xl overflow-auto rounded-[var(--r-lg)] bg-white/5 p-4 text-[12.5px] leading-relaxed break-words whitespace-pre-wrap text-white/85">{text}</pre>;
}
