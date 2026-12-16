import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { EditorView } from '@codemirror/view';

export function carriesFiles(transfer: DataTransfer | null): boolean {
    return Boolean(transfer?.types.includes('Files'));
}

export function prepareDropPosition(view: EditorView, target: Element): void {
    const block = target.closest('.cm-live-block');
    const at = block && view.dom.contains(block)
        ? view.lineBlockAt(view.posAtDOM(block)).to
        : view.state.doc.length;
    const line = view.state.doc.lineAt(at);
    const insert = line.length ? '\n' : '';
    view.dispatch({
        changes: { from: at, insert },
        selection: { anchor: at + insert.length },
        userEvent: 'input.drop',
    });
}

export function useFileDrop(onFiles: (files: File[], target: Element) => void) {
    const [dragging, setDragging] = useState(false);
    useEffect(() => {
        const reset = () => setDragging(false);
        window.addEventListener('drop', reset, true);
        window.addEventListener('dragend', reset, true);
        return () => {
            window.removeEventListener('drop', reset, true);
            window.removeEventListener('dragend', reset, true);
        };
    }, []);
    const latest = useRef(onFiles);
    latest.current = onFiles;
    return {
        dragging,
        dropProps: {
            onDragOver: (event: DragEvent<HTMLElement>) => {
                if (!carriesFiles(event.dataTransfer)) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'copy';
                setDragging(true);
            },
            onDragLeave: (event: DragEvent<HTMLElement>) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
            },
            onDrop: (event: DragEvent<HTMLElement>) => {
                if (!carriesFiles(event.dataTransfer) || event.defaultPrevented) return;
                event.preventDefault();
                latest.current([...event.dataTransfer.files], event.target as Element);
            },
        },
    };
}

export function useStrayFileDropGuard(): void {
    useEffect(() => {
        const guard = (event: globalThis.DragEvent) => {
            if (event.defaultPrevented || !carriesFiles(event.dataTransfer)) return;
            event.preventDefault();
            if (event.type === 'dragover' && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
        };
        window.addEventListener('dragover', guard);
        window.addEventListener('drop', guard);
        return () => {
            window.removeEventListener('dragover', guard);
            window.removeEventListener('drop', guard);
        };
    }, []);
}
