import { dateValue } from './locations';

const HOUR = 3_600_000;
const TRIP_GAP = 7 * 24 * HOUR; // this long without a photo and another trip begins
const SAME_MOMENT = 12 * HOUR; // a photo without a position was taken where the nearest one in time was
const SAME_PLACE = 20; // km

/*
 * Photos in stops, stops in trips:
 *   trip  { id, name, stops }  name: null until typed, '' for no trip
 *   stop  { id, photoIds, position, place, typedDate, cover }
 * `position` comes from the photos, `place` is what it is called. Everything here returns
 * new objects, and `photos` is an object of { id, name, date, time, lat, lng } by id.
 */
let lastId = 0;
const newId = prefix => `${prefix}-${++lastId}`;
export const newTrip = stops => ({ id: newId('trip'), name: null, stops });
export const newStop = (photoIds, rest) => ({ id: newId('stop'), photoIds, position: null, place: null, typedDate: null, cover: null, ...rest });

function distance(a, b) {
    const radians = Math.PI / 180;
    const half = Math.sin((b.lat - a.lat) * radians / 2) ** 2
        + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin((b.lng - a.lng) * radians / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(half)));
}

const hasPosition = photo => photo.lat !== undefined;
const hasTime = photo => photo.time !== undefined;

/** The closest stop within reach of the photo. */
function stopAt(photo, stops) {
    let best = null;
    let bestDistance = SAME_PLACE;
    stops.forEach(stop => {
        const away = stop.position ? distance(stop.position, photo) : Infinity;
        if (away <= bestDistance) {
            best = stop;
            bestDistance = away;
        }
    });
    return best;
}

function placeByPosition(photo, stops) {
    const stop = stopAt(photo, stops);
    if (stop) stop.photoIds.push(photo.id);
    else stops.push(newStop([photo.id], { position: { lat: photo.lat, lng: photo.lng } }));
}

/** Stops of one trip, from its photos in order of time. */
function findStops(photos) {
    const stops = [];
    const located = photos.filter(hasPosition);
    located.forEach(photo => placeByPosition(photo, stops));

    const byDay = new Map();
    photos.filter(photo => !hasPosition(photo)).forEach(photo => {
        const nearest = located.reduce((best, other) => (
            !best || Math.abs(other.time - photo.time) < Math.abs(best.time - photo.time) ? other : best
        ), null);
        if (nearest && Math.abs(nearest.time - photo.time) <= SAME_MOMENT) {
            stops.find(stop => stop.photoIds.includes(nearest.id)).photoIds.push(photo.id);
        } else if (byDay.has(photo.date)) {
            byDay.get(photo.date).photoIds.push(photo.id);
        } else {
            // Nothing tells where this was; days are easy to put together again
            byDay.set(photo.date, newStop([photo.id]));
        }
    });
    return [...stops, ...byDay.values()];
}

/** Sorts photos into { trips, loose }; `loose` are the ids of those that tell neither when nor where. */
export function groupPhotos(photos) {
    const trips = [];
    let run = [];
    const timed = photos.filter(hasTime).sort((a, b) => a.time - b.time);
    timed.forEach((photo, i) => {
        run.push(photo);
        if (i === timed.length - 1 || timed[i + 1].time - photo.time > TRIP_GAP) {
            trips.push(newTrip(findStops(run)));
            run = [];
        }
    });

    const undated = [];
    photos.filter(photo => !hasTime(photo) && hasPosition(photo)).forEach(photo => {
        const stop = stopAt(photo, trips.flatMap(trip => trip.stops));
        if (stop) stop.photoIds.push(photo.id);
        else placeByPosition(photo, undated);
    });
    if (undated.length) {
        if (trips.length === 1) trips[0].stops.push(...undated);
        else trips.push(newTrip(undated));
    }
    return { trips, loose: photos.filter(photo => !hasTime(photo) && !hasPosition(photo)).map(({ id }) => id) };
}

/** The photos of a stop, its cover first and the rest in order of time. */
export function stopPhotos(stop, photos) {
    const own = stop.photoIds.map(id => photos[id]).sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || 0);
    const cover = own.find(({ id }) => id === stop.cover);
    return cover ? [cover, ...own.filter(photo => photo !== cover)] : own;
}

/** The day of the first photo, unless another date was chosen. */
export function stopDate(stop, photos) {
    return stop.typedDate ?? stop.photoIds.map(id => photos[id].date).filter(Boolean).sort()[0] ?? '';
}

/** Drops what is empty and puts stops and trips in order. Call after every change. */
export function tidy({ trips, loose }, photos) {
    const start = stop => dateValue({ date: stopDate(stop, photos) }) ?? Infinity;
    const firstTime = stop => Math.min(...stop.photoIds.map(id => photos[id].time ?? Infinity));
    const compare = (a, b) => start(a) - start(b) || firstTime(a) - firstTime(b) || 0; // both Infinity: NaN
    const sorted = trips
        .map(trip => ({ ...trip, stops: trip.stops.filter(stop => stop.photoIds.length).sort(compare) }))
        .filter(trip => trip.stops.length)
        .sort((a, b) => compare(a.stops[0], b.stops[0]));
    return { trips: sorted, loose };
}

const mergeStops = (stop, other) => ({
    ...stop,
    photoIds: [...stop.photoIds, ...other.photoIds],
    position: stop.position ?? other.position,
    place: stop.place ?? other.place,
    typedDate: stop.typedDate ?? other.typedDate
});

/** Adds stops to those of a trip; the same city only once. */
export function joinStops(stops, added) {
    const joined = [...stops];
    added.forEach(stop => {
        const index = joined.findIndex(({ place }) => place && place.name === stop.place?.name);
        if (index === -1) joined.push(stop);
        else joined[index] = mergeStops(joined[index], stop);
    });
    return joined;
}

/** Adds newly sorted photos to what is there: to a trip of the same days, or as trips of their own. */
export function joinGroups(groups, added, photos) {
    const span = trip => {
        const times = trip.stops.flatMap(stop => stop.photoIds.map(id => photos[id].time)).filter(time => time !== undefined);
        return [Math.min(...times), Math.max(...times)]; // Infinity, -Infinity without any
    };
    const trips = [...groups.trips];
    added.trips.forEach(trip => {
        const [from, to] = span(trip);
        const index = trips.findIndex(other => {
            const [start, end] = span(other);
            return from - end <= TRIP_GAP && start - to <= TRIP_GAP && from <= to && start <= end;
        });
        if (index === -1) trips.push(trip);
        else trips[index] = { ...trips[index], stops: joinStops(trips[index].stops, trip.stops) };
    });
    return tidy({ trips, loose: [...groups.loose, ...added.loose] }, photos);
}

export function changeStop(groups, stopId, change) {
    return {
        ...groups,
        trips: groups.trips.map(trip => ({
            ...trip,
            stops: trip.stops.map(stop => (stop.id === stopId ? { ...stop, ...change } : stop))
        }))
    };
}

/** Moves photos to a stop, to a stop of their own (`NEW_STOP`), or out of the import (`LOOSE`). */
export const NEW_STOP = 'new';
export const LOOSE = 'loose';
export function movePhotos(groups, ids, target) {
    const moved = new Set(ids);
    const stay = list => list.filter(id => !moved.has(id));
    const sources = groups.trips.flatMap(trip => trip.stops).filter(stop => stop.photoIds.some(id => moved.has(id)));
    const isFromOneStop = sources.length === 1 && !groups.loose.some(id => moved.has(id));

    let trips = groups.trips.map(trip => ({
        ...trip,
        stops: trip.stops.map(stop => {
            const photoIds = stay(stop.photoIds);
            return { ...stop, photoIds: stop.id === target ? [...photoIds, ...ids] : photoIds };
        })
    }));
    if (target === NEW_STOP) {
        const stop = newStop([...ids], isFromOneStop ? { position: sources[0].position, place: sources[0].place } : {});
        const home = groups.trips.find(trip => trip.stops.includes(sources[0])) ?? groups.trips.at(-1);
        trips = home
            ? trips.map(trip => (trip.id === home.id ? { ...trip, stops: [...trip.stops, stop] } : trip))
            : [newTrip([stop])];
    }
    return { trips, loose: target === LOOSE ? [...stay(groups.loose), ...ids] : stay(groups.loose) };
}

export function mergeWithPrevious(groups, stopId) {
    return {
        ...groups,
        trips: groups.trips.map(trip => {
            const index = trip.stops.findIndex(({ id }) => id === stopId);
            if (index < 1) return trip;
            const stops = [...trip.stops];
            stops.splice(index - 1, 2, mergeStops(stops[index - 1], stops[index]));
            return { ...trip, stops };
        })
    };
}

/** The stops from this one on become a trip of their own. */
export function splitTrip(groups, stopId) {
    return {
        ...groups,
        trips: groups.trips.flatMap(trip => {
            const index = trip.stops.findIndex(({ id }) => id === stopId);
            return index < 1 ? [trip] : [{ ...trip, stops: trip.stops.slice(0, index) }, newTrip(trip.stops.slice(index))];
        })
    };
}

export function mergeTripWithPrevious(groups, tripId) {
    const index = groups.trips.findIndex(({ id }) => id === tripId);
    if (index < 1) return groups;
    const trips = [...groups.trips];
    trips.splice(index - 1, 2, { ...trips[index - 1], stops: [...trips[index - 1].stops, ...trips[index].stops] });
    return { ...groups, trips };
}

/** Moves a stop to the trip its date belongs to, when that is closer than its own. */
export function settleStop(groups, stopId, photos) {
    const home = groups.trips.find(trip => trip.stops.some(({ id }) => id === stopId));
    const stop = home.stops.find(({ id }) => id === stopId);
    const value = dateValue({ date: stopDate(stop, photos) });
    const away = trip => {
        const values = trip.stops.filter(other => other !== stop)
            .map(other => dateValue({ date: stopDate(other, photos) })).filter(other => other !== null);
        if (value === null || !values.length) return Infinity;
        return Math.max(0, Math.min(...values) - value, value - Math.max(...values));
    };
    const closest = groups.trips.reduce((best, trip) => (away(trip) < away(best) ? trip : best), home);
    if (closest === home) return groups;
    return {
        ...groups,
        trips: groups.trips.map(trip => {
            if (trip === home) return { ...trip, stops: trip.stops.filter(other => other !== stop) };
            return trip === closest ? { ...trip, stops: [...trip.stops, stop] } : trip;
        })
    };
}
