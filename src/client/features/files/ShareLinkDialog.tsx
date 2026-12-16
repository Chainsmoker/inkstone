import { useState } from 'react';
import { Copy, ExternalLink, Link2 } from 'lucide-react';
import { Modal } from '../../components/overlay';
import { Button } from '../../components/primitives';
import { Input } from '../../components/form';
import { t } from '../../lib/i18n';
import { useFiles } from '../../store/files';
import { useUi } from '../../store/ui';

export function ShareLinkDialog() {
    const sharing = useUi((s) => s.sharing);
    const share = useFiles((s) => s.shares.find((item) => item.kind === sharing?.kind && item.targetId === sharing.id));
    const toast = useUi((s) => s.toast);
    const [busy, setBusy] = useState(false);
    if (!sharing) return null;
    const close = () => useUi.getState().setSharing(null);
    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        await action();
        setBusy(false);
    };
    const copy = () => {
        if (!share) return;
        const failed = () => toast({ title: t('preview.could_not_copy'), tone: 'danger' });
        if (!navigator.clipboard?.writeText) return failed();
        void navigator.clipboard.writeText(share.url).then(() => toast({ title: t('common.copied'), tone: 'success' })).catch(failed);
    };
    return (<Modal open onClose={close} title={t('files.share_value0', { value0: sharing.name })} description={sharing.kind === 'folder' ? t('files.share_folder_description') : t('files.share_file_description')}>
        <div className="space-y-3">
            {share ? (<>
                <Input readOnly aria-label={t('files.share_link')} value={share.url} leading={<Link2 size={13}/>} onFocus={(event) => event.target.select()}/>
                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="ghost" loading={busy} onClick={() => void run(() => useFiles.getState().revokeShare(sharing.kind, sharing.id))}>{t('files.stop_sharing')}</Button>
                    <span className="flex-1"/>
                    <Button size="sm" variant="ghost" icon={<ExternalLink size={13}/>} onClick={() => window.open(share.url, '_blank', 'noopener')}>{t('files.open_link')}</Button>
                    <Button size="sm" variant="primary" icon={<Copy size={13}/>} onClick={copy}>{t('files.copy_link')}</Button>
                </div>
            </>) : (<div className="flex justify-end">
                <Button size="sm" variant="primary" icon={<Link2 size={13}/>} loading={busy} onClick={() => void run(() => useFiles.getState().createShare(sharing.kind, sharing.id))}>{t('files.create_link')}</Button>
            </div>)}
        </div>
    </Modal>);
}
