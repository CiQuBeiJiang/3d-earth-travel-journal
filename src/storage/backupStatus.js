/*
 * When this browser last made a backup, and what changed since. Kept in localStorage;
 * losing it only means one reminder too many.
 */
const KEY = 'backup-status';
const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER = 14 * DAY;
const SNOOZE = 7 * DAY;
const FIRST_CHANGES = 3; // without any backup yet, remind after this many changes or a day

/** { backedUpAt, changes, changedAt, snoozedUntil }; `changedAt` is the first change since the backup. */
export function getBackupStatus() {
    try {
        return { changes: 0, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
        return { changes: 0 };
    }
}

function update(status) {
    localStorage.setItem(KEY, JSON.stringify(status));
    return status;
}

export function noteChange() {
    const status = getBackupStatus();
    return update({ ...status, changes: status.changes + 1, changedAt: status.changedAt ?? Date.now() });
}

export const noteBackup = () => update({ changes: 0, backedUpAt: Date.now() });

export const snoozeReminder = () => update({ ...getBackupStatus(), snoozedUntil: Date.now() + SNOOZE });

export function needsBackup({ backedUpAt, changes, changedAt, snoozedUntil }, now = Date.now()) {
    if (!changes || now < snoozedUntil) return false;
    if (backedUpAt) return now - backedUpAt >= REMIND_AFTER;
    return changes >= FIRST_CHANGES || now - changedAt >= DAY;
}
