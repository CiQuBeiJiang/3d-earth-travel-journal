import { parseDate, splitName } from './locations';

/*
 * Which memory to bring up today, and what was brought up before. Kept in localStorage:
 * { day, id, isClosed, seen }, where `day` is the last day something was mentioned, `id` is
 * the memory, `isClosed` means that is over for that day, and `seen` maps ids to the last day
 * each was mentioned. Days are local, as "2026-12-24".
 */
const KEY = 'on-this-day';
const DAY = 24 * 60 * 60 * 1000;
const MONTH_MENTION_GAP = 7; // days without any mention before one that only fits the month

export const toDay = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');

export function readRecord() {
    try {
        return { seen: {}, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
        return { seen: {} };
    }
}

/** Notes that a memory was mentioned, or with `isClosed` that the day is done. */
export function noteMention(id, day, isClosed = false) {
    const { seen } = readRecord();
    localStorage.setItem(KEY, JSON.stringify({ day, id, isClosed, seen: { ...seen, [id]: day } }));
}

/**
 * The memory to mention on `day`, as { location, years, month, isSameDay }, or null. A memory
 * dated to the day comes up on that day. One that only knows its month comes up on a single
 * day of that month, so it never seems to be about the day itself. Dates without a month,
 * such as "2024年春", never come up.
 */
export function findMention(locations, day, { day: lastDay, id: lastId, isClosed, seen }) {
    if (lastDay === day && isClosed) return null;
    const today = parseDate(day);
    const matches = locations.flatMap(location => {
        const date = parseDate(location.date);
        if (!date?.exact || date.year >= today.year || date.month !== today.month) return [];
        if ((date.day && date.day !== today.day) || !splitName(location.name).city) return [];
        return [{ location, years: today.year - date.year, year: date.year, month: date.month, isSameDay: Boolean(date.day) }];
    });

    const current = lastDay === day && matches.find(({ location }) => location.id === lastId);
    if (current) return current; // the same one all day, also after a reload

    // Whatever has waited longest, then the most recent
    const lastSeen = ({ location }) => seen[location.id] ?? '';
    matches.sort((a, b) => lastSeen(a).localeCompare(lastSeen(b)) || a.years - b.years);
    const sameDay = matches.find(match => match.isSameDay);
    if (sameDay) return sameDay;

    if (lastDay && lastDay !== day && (new Date(day) - new Date(lastDay)) / DAY < MONTH_MENTION_GAP) return null;
    return matches.find(match => lastSeen(match).slice(0, 7) !== day.slice(0, 7)) ?? null;
}
