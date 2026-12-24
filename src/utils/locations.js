const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const SEASONS = [[/spring|春/i, 4], [/summer|夏/i, 7], [/autumn|fall|秋/i, 10], [/winter|冬/i, 12]];

/**
 * New memories store "2023-04" or "2023-04-15". Older ones hold free text such as "October 2024",
 * "2024年10月" or "2024年春", so read those too. Returns null when there is no year.
 */
export function parseDate(text = '') {
    const year = Number(text.match(/(?:19|20)\d{2}/)?.[0]);
    if (!year) return null;

    const numeric = text.match(/(?:19|20)\d{2}\s*[-/.年]\s*(\d{1,2})(?!\d)/);
    if (numeric && numeric[1] >= 1 && numeric[1] <= 12) {
        const day = Number(text.slice(numeric.index + numeric[0].length).match(/^\s*[-/.月]\s*(\d{1,2})(?!\d)/)?.[1]);
        return { year, month: Number(numeric[1]), ...(day >= 1 && day <= 31 && { day }), exact: true };
    }

    const word = text.toLowerCase().match(/[a-z]{3,}/g)?.find(part => MONTHS.includes(part.slice(0, 3)));
    if (word) return { year, month: MONTHS.indexOf(word.slice(0, 3)) + 1, exact: true };

    const season = SEASONS.find(([pattern]) => pattern.test(text));
    return { year, month: season ? season[1] : null, exact: false };
}

/** Position in years, e.g. April 2023 -> 2023.29. Null when the date is unknown. */
export function dateValue(location) {
    const date = parseDate(location.date);
    return date && date.year + ((date.month || 1) - 1 + (date.day ? (date.day - 0.5) / 31 : 0.5)) / 12;
}

export function formatDate(text, language) {
    const date = parseDate(text);
    if (!date?.exact) return text || ''; // keep wording such as "2024年春"
    if (language === 'zh') return `${date.year} 年 ${date.month} 月${date.day ? ` ${date.day} 日` : ''}`;
    return new Date(date.year, date.month - 1, date.day || 1)
        .toLocaleDateString('en-US', { year: 'numeric', month: 'long', ...(date.day && { day: 'numeric' }) });
}

/** Oldest first; places without a usable date go last. */
export function sortByDate(locations) {
    return [...locations].sort((a, b) => (dateValue(a) ?? Infinity) - (dateValue(b) ?? Infinity) || 0);
}

/** "Chengdu, China" -> { city: "Chengdu", region: "China" } */
export function splitName(name = '') {
    const [city, ...rest] = name.split(/[,，]/).map(part => part.trim());
    return { city, region: rest.join(', ') };
}

/** The first desktop version saved its sample place without a name. */
export function withName(location) {
    return location.name ? location : { ...location, name: location.title || '' };
}

/** Built-in tags are translated; tags the user made keep their own label. */
export function tagLabel(tag, t) {
    const key = `tags.${tag.label.toLowerCase()}`;
    const label = t(key);
    return label === key ? tag.label : label;
}
