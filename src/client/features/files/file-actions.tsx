import { useEffect } from 'react';
import type { LibraryFile } from '@shared/types';
import { confirm } from '../../components/overlay';
import { t } from '../../lib/i18n';
import { useFiles } from '../../store/files';
import { useNotes } from '../../store/notes';
import { useSession } from '../../store/session';

export async function confirmRemoveFile(file: LibraryFile): Promise<boolean> {
    const ok = await confirm({
        title: t('files.delete_value0', { value0: file.filename }),
        description: t('files.delete_description'),
        confirmLabel: t('common.delete'),
        tone: 'danger',
    });
    if (ok) await useFiles.getState().remove(file.id);
    return ok;
}

export function useLibraryRefresh(): void {
    const userId = useSession((s) => s.user?.id);
    const folders = useNotes((s) => s.folders);
    useEffect(() => {
        const timer = window.setTimeout(() => void useFiles.getState().load(), 500);
        return () => window.clearTimeout(timer);
    }, [userId, folders]);
}
