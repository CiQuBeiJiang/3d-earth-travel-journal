import { splitName } from './locations';

const NEARBY = 1; // degrees; a city's pin may be some way from the listed centre
// The browser's own names differ: Apple's say 中国大陆 / China mainland
const FIXED_NAMES = { CN: { zh: '中国', en: 'China' } };
const OTHER_COUNTRY_NAMES = { china: 'CN', 中国: 'CN', chinamainland: 'CN', 中国大陆: 'CN', usa: 'US', unitedstatesofamerica: 'US', uk: 'GB', england: 'GB', 美国: 'US', 中国香港: 'HK', 中国澳门: 'MO', 中国台湾: 'TW' };

const isChinese = text => /\p{Script=Han}/u.test(text);
const toKey = text => text.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/(\p{Script=Han}{2})市$/u, '$1');

let cities;
/** Rows of [lat, lng, Chinese name, English name, ...other spellings]. */
export function loadCities() {
    cities ??= fetch(`${import.meta.env.BASE_URL}data/cities.json`)
        .then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .catch(error => {
            cities = undefined; // let the next call try again
            throw error;
        });
    return cities;
}

function findRow(name, { lat, lng }, rows) {
    const key = toKey(name);
    const shrink = Math.cos(lat * Math.PI / 180);
    let best = null;
    let bestDistance = NEARBY;
    rows.forEach(row => {
        if (Math.abs(row[0] - lat) > NEARBY) return;
        const distance = Math.hypot(row[0] - lat, (((row[1] - lng) % 360 + 540) % 360 - 180) * shrink);
        if (distance < bestDistance && row.slice(2).some(other => toKey(other) === key)) {
            best = row;
            bestDistance = distance;
        }
    });
    return best;
}

function findCity(name, position, rows) {
    const row = findRow(name, position, rows);
    return row && { zh: row[2], en: row[3] };
}

const namesIn = (row, language) => {
    const names = { zh: row[2], en: row[3] };
    return { name: names[language] || names.en, names };
};

/** A city as it is listed, found by any of its spellings, or null. */
export function listedCity(name, position, language, rows) {
    const row = findRow(name, position, rows);
    return row && namesIn(row, language);
}

/** The listed city closest to a position, or null. */
export function nearestCity({ lat, lng }, language, rows) {
    const shrink = Math.cos(lat * Math.PI / 180);
    let best = null;
    let bestDistance = NEARBY / 2;
    rows.forEach(row => {
        const distance = Math.hypot(row[0] - lat, (((row[1] - lng) % 360 + 540) % 360 - 180) * shrink);
        if (distance < bestDistance) {
            best = row;
            bestDistance = distance;
        }
    });
    return best && namesIn(best, language);
}

const displayNames = {};
/** A country in the interface language, or undefined for a code that is not one. */
export const countryName = (code, language) => {
    if (FIXED_NAMES[code]?.[language]) return FIXED_NAMES[code][language];
    displayNames[language] ??= new Intl.DisplayNames([language], { type: 'region', fallback: 'none' });
    return displayNames[language].of(code);
};

let countryCodes;
function findCountry(name) {
    if (!countryCodes) {
        countryCodes = new Map(Object.entries(OTHER_COUNTRY_NAMES));
        const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
        letters.forEach(first => letters.forEach(second => {
            ['en', 'zh'].forEach(language => {
                const country = countryName(first + second, language);
                // Retired codes share a name with the current one; either gives the same translation
                if (country) countryCodes.set(toKey(country), first + second);
            });
        }));
    }
    return countryCodes.get(toKey(name));
}

/**
 * The place name in the interface language, e.g. "Chengdu, China" -> "成都, 中国".
 * Names already in that language, and places nobody has listed, stay as they were typed.
 */
export function localizeName(location, language, rows = []) {
    const inLanguage = text => isChinese(text) === (language === 'zh');
    const { city, region } = splitName(location.name);
    if (!city) return location.name;

    const translate = () => (findCity(city, location, rows) || location.names)?.[language];
    const newCity = (!inLanguage(city) && translate()) || city;
    const code = region && !inLanguage(region) && findCountry(region);
    const newRegion = code ? countryName(code, language) : region;
    if (newCity === city && newRegion === region) return location.name;
    return [newCity, newRegion].filter(Boolean).join(', ');
}

/** Every known name of a place and its country, in both languages, for searching. */
export function placeNames(location, rows = []) {
    const { city, region } = splitName(location.name);
    const row = city && findRow(city, location, rows);
    const code = region && findCountry(region.split(', ').pop());
    return [...new Set([
        location.name,
        ...(row ? row.slice(2) : Object.values(location.names || {})),
        ...(code ? ['zh', 'en'].map(language => countryName(code, language)) : []),
        // Common short forms such as USA and UK
        ...Object.keys(OTHER_COUNTRY_NAMES).filter(key => key.length <= 3 && OTHER_COUNTRY_NAMES[key] === code).map(key => key.toUpperCase())
    ].filter(Boolean))];
}
