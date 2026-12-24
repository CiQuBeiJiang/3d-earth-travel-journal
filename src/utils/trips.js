import { dateValue, formatDate, parseDate, splitName } from './locations';

const MONTH = 1 / 12 + 0.001; // in years, with room for rounding
const LONGEST_SUGGESTION = 3 * MONTH;

/** A trip is the name its memories share, stored as `trip` on each of them. */
export const tripOf = location => (typeof location?.trip === 'string' ? location.trip.trim() : '');

/** Trips by their first stop, given locations in date order. */
export function groupTrips(locations) {
    const trips = new Map();
    locations.forEach(location => {
        const name = tripOf(location);
        if (!name) return;
        if (!trips.has(name)) trips.set(name, { name, stops: [] });
        trips.get(name).stops.push(location);
    });
    return [...trips.values()];
}

/**
 * Puts exactly the memories in `ids` in the trip `name`. Those left out of
 * `previousName`, the name before editing, belong to no trip afterwards.
 */
export function assignTrip(locations, { name, ids, previousName }) {
    const members = new Set(ids);
    return locations.map(location => {
        if (members.has(location.id)) return { ...location, trip: name };
        if (!previousName || tripOf(location) !== previousName) return location;
        const { trip: _trip, ...rest } = location;
        return rest;
    });
}

/** Runs of places without a trip that were visited at most a month apart, latest first. */
export function suggestTrips(locations) {
    const runs = [];
    let run = [];
    locations
        .filter(location => !tripOf(location) && parseDate(location.date)?.exact)
        .forEach(location => {
            const value = dateValue(location);
            const isNear = run.length
                && value - dateValue(run[run.length - 1]) <= MONTH
                && value - dateValue(run[0]) <= LONGEST_SUGGESTION;
            if (!isNear) {
                run = [];
                runs.push(run);
            }
            run.push(location);
        });
    return runs.filter(({ length }) => length > 1).reverse();
}

/** "2023 日本之行" when all stops share a country, otherwise named after its first month. */
export function suggestTripName(stops, t, language) {
    const year = parseDate(stops[0]?.date)?.year;
    if (!year) return '';
    const countries = new Set(stops.map(({ name }) => splitName(name).region.split(', ').pop()));
    const [country] = countries;
    return countries.size === 1 && country
        ? t('trips.nameWithCountry', { year, country })
        : t('trips.nameWithDate', { date: formatDate(stops[0].date, language) });
}

/** "2023 年 4 月 – 2023 年 5 月", or a single date. */
export function tripDates(stops, language) {
    const dates = stops.map(({ date }) => formatDate(date, language)).filter(Boolean);
    return [...new Set([dates[0], dates[dates.length - 1]])].filter(Boolean).join(' – ');
}
