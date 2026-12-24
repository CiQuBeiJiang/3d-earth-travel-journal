/**
 * Looks a place up by name with the free Nominatim API. Null when nothing matches.
 * `names` holds its name in both languages, so it can be shown in either.
 */
export async function findPlace(query) {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&namedetails=1`);
    const [match] = (await response.json()) || [];
    if (!match) return null;
    const details = match.namedetails || {};
    return {
        lat: parseFloat(match.lat),
        lng: parseFloat(match.lon),
        names: { zh: details['name:zh-Hans'] || details['name:zh'], en: details['name:en'] }
    };
}
