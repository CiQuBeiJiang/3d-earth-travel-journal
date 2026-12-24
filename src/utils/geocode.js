const SERVICE = 'https://nominatim.openstreetmap.org';

async function request(path, params) {
    const response = await fetch(`${SERVICE}/${path}?${new URLSearchParams({ ...params, format: 'jsonv2', namedetails: 1 })}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
}

// Kept so the place can be shown in either language
const bothNames = (details = {}) => ({ zh: details?.['name:zh-Hans'] || details?.['name:zh'], en: details?.['name:en'] });

/** Where a named place is: { lat, lng, names }, or null when the map does not know it. */
export async function findPlace(name) {
    const [found] = await request('search', { q: name, limit: 1 });
    return found ? { lat: Number(found.lat), lng: Number(found.lon), names: bothNames(found.namedetails) } : null;
}

/** The city at a position: { name, names }, or null in the middle of nowhere. */
export async function nameOfPlace({ lat, lng }, language) {
    const found = await request('reverse', {
        // About 100 m: enough to find the city without telling the service the exact spot
        lat: lat.toFixed(3),
        lon: lng.toFixed(3),
        zoom: 10, // city level
        'accept-language': language === 'zh' ? 'zh-CN,zh,en' : 'en'
    });
    const { city, town, village, municipality, county, state, country } = found.address ?? {};
    const place = city || town || village || municipality || county || state;
    if (!place) return null;
    return { name: [place, country].filter(Boolean).join(', '), names: bothNames(found.namedetails) };
}
