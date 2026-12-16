import { create } from 'zustand';
import { LIMITS } from '@shared/constants';
import type { LibraryFile, LibraryShare, LibraryShareKind } from '@shared/types';
import { api } from '../lib/api';
import { t } from '../lib/i18n';
import { useNotes } from './notes';
import { useUi } from './ui';

interface FilesState {
    files: LibraryFile[];
    shares: LibraryShare[];
    createShare: (kind: LibraryShareKind, id: string) => Promise<void>;
    revokeShare: (kind: LibraryShareKind, id: string) => Promise<void>;
    loaded: boolean;
    uploading: string | null;
    load: () => Promise<void>;
    add: (files: File[], folderId: string | null) => Promise<void>;
    update: (id: string, patch: { filename?: string; folderId?: string | null }) => Promise<void>;
    remove: (id: string) => Promise<void>;
}

let queue: Promise<void> = Promise.resolve();

function fail(title: string, error: unknown): void {
    useUi.getState().toast({ title, description: error instanceof Error ? error.message : String(error), tone: 'danger' });
}

async function addOne(file: File, folderId: string | null): Promise<LibraryFile | null> {
    if (/\.(?:md|markdown)$/i.test(file.name)) {
        if (file.size > LIMITS.contentMaxBytes) throw new Error(t('files.value0_is_too_large_for_a_note', { value0: file.name }));
        await useNotes.getState().createNote({ title: file.name.replace(/\.[^.]+$/, ''), content: await file.text(), folderId, open: false });
        return null;
    }
    if (file.size > LIMITS.attachmentMaxBytes) {
        throw new Error(t('workspace.value0_exceeds_the_upload_limit_of_value1_mb', { value0: file.name, value1: LIMITS.attachmentMaxBytes / (1024 * 1024) }));
    }
    await useNotes.getState().flush({ immediate: true });
    return api.files.addToLibrary(file, folderId);
}

export const useFiles = create<FilesState>((set, get) => ({
    files: [],
    shares: [],
    loaded: false,
    uploading: null,
    async load() {
        void api.libraryShare.list().then(({ shares }) => set({ shares })).catch(() => {});
        try {
            const { files } = await api.files.library();
            set({ files, loaded: true });
        }
        catch (error) {
            set({ loaded: true });
            fail(t('files.could_not_load'), error);
        }
    },
    add(files, folderId) {
        queue = queue.then(async () => {
            for (const file of files) {
                set({ uploading: file.name });
                try {
                    const added = await addOne(file, folderId);
                    if (added) set({ files: [...get().files, added] });
                }
                catch (error) {
                    fail(t('workspace.upload_failed'), error);
                }
            }
            set({ uploading: null });
        });
        return queue;
    },
    async update(id, patch) {
        try {
            const updated = await api.files.update(id, patch);
            set({ files: get().files.map((file) => file.id === id ? updated : file) });
        }
        catch (error) {
            fail(t('files.could_not_save'), error);
        }
    },
    async createShare(kind, id) {
        try {
            const { share } = await api.libraryShare.create(kind, id);
            set({ shares: [share, ...get().shares.filter((item) => item.slug !== share.slug)] });
        }
        catch (error) {
            fail(t('files.could_not_share'), error);
        }
    },
    async revokeShare(kind, id) {
        try {
            await api.libraryShare.remove(kind, id);
            set({ shares: get().shares.filter((item) => item.kind !== kind || item.targetId !== id) });
        }
        catch (error) {
            fail(t('files.could_not_share'), error);
        }
    },
    async remove(id) {
        try {
            await api.files.remove(id);
            set({ files: get().files.filter((file) => file.id !== id) });
        }
        catch (error) {
            fail(t('files.could_not_save'), error);
        }
    },
}));
