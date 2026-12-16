import type { Folder, LibraryFile } from '@shared/types';

export function groupLibraryFiles(files: LibraryFile[], folders: Folder[]): Map<string | null, LibraryFile[]> {
    const folderIds = new Set(folders.map((folder) => folder.id));
    const groups = new Map<string | null, LibraryFile[]>();
    for (const file of files) {
        const parent = file.folderId && folderIds.has(file.folderId) ? file.folderId : null;
        const siblings = groups.get(parent) ?? [];
        siblings.push(file);
        groups.set(parent, siblings);
    }
    return groups;
}
