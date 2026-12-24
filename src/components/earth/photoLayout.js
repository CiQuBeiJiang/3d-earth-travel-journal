const GAP = 5; // px kept free around a photo
const SMALLEST = 32; // px across; with less room a place stays a light
const SMALLEST_SHOWN = 27; // a photo already there may shrink a little further, so it does not blink
const SAME_PLACE = 0.02; // degrees, about 2 km: zooming in hardly tells these apart

const isSamePlace = (a, b) =>
    Math.abs(a.lat - b.lat) < SAME_PLACE && Math.abs(a.lng - b.lng) < SAME_PLACE;

/** Which of two photos gives way first: the one not on screen yet, then the older memory. */
const byWeight = (a, b) => a.isShown - b.isShown || a.when - b.when;

/**
 * Finds room for round photos in place of the lights. Neighbours share the space between them
 * equally, and no photo touches another one or a light.
 *
 * `spots` are { x, y, lat, lng, when, isShown, wantsPhoto, radius }, where `radius` is what the
 * place takes up without a photo. Returns a Map of spot -> px across for those that become photos,
 * and 0 for places hidden behind the photo of another memory at the same place.
 */
export function arrangePhotos(spots, largest) {
    const sizes = new Map();
    const chosen = [];
    // Of several memories at one place, the photo of the latest stands for all
    spots.filter(spot => spot.wantsPhoto).sort((a, b) => b.when - a.when).forEach(spot => {
        if (chosen.some(other => isSamePlace(spot, other))) sizes.set(spot, 0);
        else chosen.push(spot);
    });
    const covered = [...sizes.keys()];
    const photos = new Set(chosen);

    const row = spots.filter(spot => !sizes.has(spot)).sort((a, b) => a.x - b.x);
    const reach = Math.max(largest, largest / 2 + Math.max(0, ...row.map(spot => spot.radius))) + GAP;
    const neighbours = new Map(row.map(spot => [spot, []]));
    row.forEach((spot, index) => {
        for (let i = index + 1; i < row.length && row[i].x - spot.x < reach; i++) {
            const distance = Math.hypot(row[i].x - spot.x, row[i].y - spot.y);
            if (distance >= reach) continue;
            neighbours.get(spot).push([row[i], distance]);
            neighbours.get(row[i]).push([spot, distance]);
        }
    });

    const roomBetween = ([other, distance]) =>
        photos.has(other) ? distance - GAP : 2 * (distance - GAP - other.radius);
    const measure = spot => sizes.set(spot, Math.min(largest, ...neighbours.get(spot).map(roomBetween)));
    // Next to some neighbours there is no room even if they stay lights, so do not start with those
    const smallest = spot => (spot.isShown ? SMALLEST_SHOWN : SMALLEST);
    photos.forEach(spot => {
        const most = Math.min(...neighbours.get(spot).map(([other, distance]) => 2 * (distance - GAP - other.radius)));
        if (most < smallest(spot)) photos.delete(spot);
    });
    photos.forEach(measure);

    // Where it is too tight, photos turn back into lights one by one, which makes room for the next
    for (;;) {
        const tight = [...photos].filter(spot => sizes.get(spot) < smallest(spot));
        if (!tight.length) break;
        const first = tight.reduce((a, b) => (byWeight(b, a) < 0 ? b : a));
        photos.delete(first);
        sizes.delete(first);
        neighbours.get(first).forEach(([other]) => { if (photos.has(other)) measure(other); });
    }

    // Without a photo to hide behind, the light comes back
    covered.forEach(spot => { if (![...photos].some(other => isSamePlace(spot, other))) sizes.delete(spot); });
    return sizes;
}
