import { dateValue, formatDate } from './locations';
import { placeNames } from './placeNames';
import { plainText } from './story';
import { tripOf } from './trips';

const WORD = /[\p{Script=Latin}\p{N}]/u;

/** Lower case without accents, and where each character came from in the original. */
function fold(text) {
    let folded = '';
    const origin = [];
    let position = 0;
    for (const character of text) {
        const plain = character.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
        folded += plain;
        for (let i = 0; i < plain.length; i++) origin.push(position);
        position += character.length;
    }
    origin.push(position);
    return { text, folded, origin };
}

/** Where a term occurs. Latin words match from their start, so "us" is not found in "Museum". */
function occurrences({ folded }, term) {
    const found = [];
    const needsStart = WORD.test(term[0]);
    for (let at = folded.indexOf(term); at >= 0; at = folded.indexOf(term, at + 1)) {
        if (!needsStart || at === 0 || !WORD.test(folded[at - 1])) found.push(at);
    }
    return found;
}

const has = (field, term) => occurrences(field, term).length > 0;

export const toTerms = query => [...new Set(fold(query).folded.split(/[\s,，、。;；]+/).filter(Boolean))];

/** Cuts a text into { text, isHit } pieces, for marking what was searched for. */
export function markTerms(text, terms) {
    const field = fold(text);
    const isHit = new Array(text.length).fill(false);
    terms.forEach(term => occurrences(field, term).forEach(at => {
        isHit.fill(true, field.origin[at], field.origin[at + term.length]);
    }));
    const pieces = [];
    for (let i = 0; i < text.length; i++) {
        const last = pieces[pieces.length - 1];
        if (last?.isHit === isHit[i]) last.text += text[i];
        else pieces.push({ text: text[i], isHit: isHit[i] });
    }
    return pieces;
}

/** The part of a text around the first term in it, or '' when it has none. */
function excerpt(field, terms) {
    const starts = terms.flatMap(term => occurrences(field, term).slice(0, 1));
    if (!starts.length) return '';
    const start = field.origin[Math.min(...starts)];
    if (start < 24) return field.text;
    let from = start - 16;
    // Do not begin in the middle of a Latin word
    while (from < start && WORD.test(field.text[from - 1]) && WORD.test(field.text[from])) from++;
    return `…${field.text.slice(from).replace(/^[\s\p{P}]+/u, '')}`;
}

/** Everything that can be searched, prepared once for many queries. `cities` may still be empty. */
export function buildIndex(locations, cities) {
    return locations.map(location => ({
        location,
        title: fold(location.title || ''),
        trip: fold(tripOf(location)),
        places: placeNames(location, cities).map(fold),
        dates: [location.date || '', formatDate(location.date, 'zh').replace(/\s/g, ''), formatDate(location.date, 'en')].map(fold),
        // Captions are part of the story too
        story: fold(plainText((location.description || '').replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')))
    }));
}

/**
 * Memories in which every term occurs somewhere, those with a term in a name before
 * those with it only in the text, latest first. `alias` is the matching name of
 * the place when that is not the one on display.
 */
export function searchMemories(index, terms) {
    if (!terms.length) return [];
    const results = [];
    index.forEach(({ location, title, trip, places, dates, story }) => {
        const shown = fold(location.name);
        let isNamed = false;
        let alias = '';
        const isMatch = terms.every(term => {
            const placeTerm = term.replace(/(\p{Script=Han}{2})市$/u, '$1'); // 成都市 is listed as 成都
            const place = places.find(name => has(name, placeTerm));
            if (place && !has(shown, placeTerm)) alias ||= place.text;
            if (place || has(title, term) || has(trip, term)) {
                isNamed = true;
                return true;
            }
            return dates.some(date => has(date, term)) || has(story, term);
        });
        if (isMatch) results.push({ location, isNamed, alias, excerpt: excerpt(story, terms) });
    });
    return results.sort((a, b) => b.isNamed - a.isNamed
        || (dateValue(b.location) ?? -Infinity) - (dateValue(a.location) ?? -Infinity)
        || 0);
}

/** Trips whose own name holds every term. */
export const searchTrips = (trips, terms) => (terms.length
    ? trips.filter(({ name }) => {
        const field = fold(name);
        return terms.every(term => has(field, term));
    }).reverse()
    : []);
