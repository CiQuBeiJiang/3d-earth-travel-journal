import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { storage } from '../storage';
import { isClearedWhenIdle, snoozeReminder } from '../storage/backupStatus';
import './BackupReminder.css';

/** Memories live in this browser only, so ask for a backup now and then. */
export default function BackupReminder({ status, onChange }) {
    const { t } = useLanguage();
    const [isBusy, setIsBusy] = useState(false);

    const backUp = async () => {
        setIsBusy(true);
        const { success } = await storage.exportData();
        setIsBusy(false);
        if (success) onChange();
        else window.alert(t('settings.exportFailed'));
    };
    return (
        <aside className="backup-reminder" aria-label={t('settings.exportBackup')}>
            <p>
                {status.isUnknown
                    ? t('backup.unknown')
                    : t(status.changes === 1 ? 'backup.oneChange' : 'backup.changes', { count: status.changes })}
                {isClearedWhenIdle && ` ${t('backup.clearedWhenIdle')}`}
            </p>
            <button type="button" onClick={backUp} disabled={isBusy}>{t('backup.now')}</button>
            <button type="button" className="is-quiet" onClick={() => { snoozeReminder(); onChange(); }}>{t('backup.later')}</button>
        </aside>
    );
}

/** The online copy could not be reached; what was written since is safe in this browser. */
export function SyncReminder({ onRetry }) {
    const { t } = useLanguage();
    return (
        <aside className="backup-reminder" role="status">
            <p>{t('cloud.failed')}</p>
            <button type="button" onClick={onRetry}>{t('cloud.retry')}</button>
        </aside>
    );
}
