import { listedCity, loadCities, nearestCity } from './placeNames';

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

// Some places carry several spellings in one: "法国;法國"
const firstSpelling = text => text?.split(';')[0].trim();
// The map often answers with a part of the city: 青羊区, Chiyoda (千代田区), City of Westminster
const isDistrict = (place, details) => /([区區]| District)$/.test(place)
    || /[区區]$|^City of Westminster$|^(London|Royal) Borough /.test(details?.name ?? '');

/** The city at a position: { name, names }, or null in the middle of nowhere. */
export async function nameOfPlace({ lat, lng }, language) {
    const found = await request('reverse', {
        // About 100 m: enough to find the city without telling the service the exact spot
        lat: lat.toFixed(3),
        lon: lng.toFixed(3),
        zoom: 10, // city level
        'accept-language': language === 'zh' ? 'zh-Hans,zh-CN,zh,en' : 'en'
    });
    const { city, town, village, municipality, county, state, country } = found.address ?? {};
    const place = firstSpelling(city || town || village || municipality || county || state);
    const cities = await loadCities().catch(() => []);
    const position = { lat, lng };
    const listed = (place && listedCity(place, position, language, cities))
        || ((!place || isDistrict(place, found.namedetails)) && nearestCity(position, language, cities));
    if (!place && !listed) return null;
    // The names belong to what was found at this level, which may be a borough of the city
    const names = bothNames(found.namedetails);
    const isSame = Object.values(found.namedetails ?? {}).includes(place);
    const { name, names: known } = listed || { name: place, names: isSame ? names : { [language]: place } };
    return { name: [name, firstSpelling(country)].filter(Boolean).join(', '), names: known };
}
