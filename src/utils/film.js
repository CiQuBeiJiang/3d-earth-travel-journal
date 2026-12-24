import { photoCaptions, plainText } from './story';

export const FLIGHT_TIME = 3400; // ms the camera takes to the next stop
const OPENING_TIME = 5000;
const PHOTO_TIME = 5200;
const WORDS_TIME = 5500; // at a stop without photos, plus time to read its text
const READING_TIME = 60; // ms per character
const LONGEST_READING = 6000;
const MAX_PHOTOS = 6; // per stop; the rest stay in the memory itself
const EXCERPT = 100; // characters, twice that for alphabets

/** Ends at a sentence where it can. */
export function excerpt(markdown) {
    const text = plainText(markdown).replace(/([。！？…”」])\s+/g, '$1');
    const limit = /[\u3040-\u30ff\u4e00-\u9fff]/.test(text) ? EXCERPT : EXCERPT * 2;
    if (text.length <= limit) return text;
    const start = text.slice(0, limit);
    const sentence = start.match(/^.*(?:[。！？]|[.!?](?=\s))/s)?.[0];
    return sentence && sentence.length > limit * 0.4 ? sentence : `${start.trimEnd()}…`;
}

/** At most MAX_PHOTOS, spread evenly so a long day is not told by its morning alone. */
function choosePhotos({ photos = [], description }) {
    const captions = photoCaptions(description);
    const all = photos.map((src, index) => ({ src, caption: captions.get(index) ?? '' }));
    if (all.length <= MAX_PHOTOS) return all;
    return Array.from({ length: MAX_PHOTOS }, (_, i) => all[Math.round(i * (all.length - 1) / (MAX_PHOTOS - 1))]);
}

/**
 * Everything the film shows, in order. `stop` is the index of the stop: -1 for the opening, `stops.length`
 * for the end. Each stop also has a `words` scene, shown when it has no photo that can be read.
 */
export function filmScenes(stops) {
    const scenes = [{ kind: 'opening', stop: -1, time: OPENING_TIME }];
    stops.forEach((place, stop) => {
        const reading = Math.min(LONGEST_READING, excerpt(place.description).length * READING_TIME);
        scenes.push({ kind: 'flight', stop, time: FLIGHT_TIME });
        choosePhotos(place).forEach(photo => scenes.push({ kind: 'photo', stop, time: PHOTO_TIME, ...photo }));
        scenes.push({ kind: 'words', stop, time: WORDS_TIME + reading });
    });
    scenes.push({ kind: 'end', stop: stops.length, time: Infinity });
    return scenes;
}
