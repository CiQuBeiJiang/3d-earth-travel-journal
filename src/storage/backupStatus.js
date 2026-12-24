/*
 * When this browser last made a backup, and what changed since. Kept in localStorage.
 * When it is lost but memories are still here, they count as not backed up.
 */
const KEY = 'backup-status';
const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER = 14 * DAY;
const SNOOZE = 7 * DAY;
const FIRST_CHANGES = 3; // without any backup yet, remind after this many changes or a day

/*
 * WebKit deletes everything a site stored after 7 days without a click, tap or key press on
 * it (https://webkit.org/tracking-prevention/), this status included. Nobody is there to be
 * reminded during those days, so there the reminder comes with the first change. The vendor
 * also covers the other iOS browsers, which run on WebKit. Home screen apps are exempt.
 */
export const isClearedWhenIdle = !window.electronAPI
    && navigator.vendor === 'Apple Computer, Inc.'
    && !navigator.standalone
    && !window.matchMedia('(display-mode: standalone)').matches;

/**
 * { backedUpAt, changes, changedAt, snoozedUntil, isUnknown }; `changedAt` is the first change
 * since the backup, `isUnknown` means there are memories but no record of any backup.
 */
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

/** Call when this browser holds memories of its own. */
export function noteExisting() {
    if (localStorage.getItem(KEY) === null) update({ changes: 0, isUnknown: true });
}

export const noteBackup = () => update({ changes: 0, backedUpAt: Date.now() });

export const snoozeReminder = () => update({ ...getBackupStatus(), snoozedUntil: Date.now() + (isClearedWhenIdle ? DAY : SNOOZE) });

export function needsBackup({ backedUpAt, changes, changedAt, snoozedUntil, isUnknown }, now = Date.now()) {
    if ((!changes && !isUnknown) || now < snoozedUntil) return false;
    if (isUnknown || isClearedWhenIdle) return true;
    if (backedUpAt) return now - backedUpAt >= REMIND_AFTER;
    return changes >= FIRST_CHANGES || now - changedAt >= DAY;
}
