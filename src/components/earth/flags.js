import * as THREE from 'three';
import { countryNear, loadBorders } from './countries';

// Places where the choice of flag is disputed get none until the owner decides
const NO_FLAG = new Set(['TW', 'HK', 'MO', 'PS', 'XK', 'EH']);
const DISPUTED = [ // west, south, east, north
    [32.4, 44.3, 36.7, 46.2], // Crimea
    [37, 46.8, 40.3, 49.9], // Donbas
    [73.4, 32.6, 80.4, 36.9], // Kashmir and Aksai Chin
    [91.5, 26.7, 97.5, 29.4], // Arunachal Pradesh / South Tibet
    [35.6, 32.65, 35.95, 33.35], // Golan
    [35.15, 31.68, 35.3, 31.9], // Jerusalem
    [113.52, 22.1, 113.6, 22.217] // Macau, too small for the shapes
];
// Neighbours the simplified shapes get wrong
const CORRECTIONS = [
    { area: [12.445, 41.9, 12.4585, 41.9075], code: 'VA' },
    { area: [113.75, 22.515, 114.4, 22.8], code: 'CN' }, // Shenzhen
    { area: [113.75, 22.46, 113.95, 22.8], code: 'CN' } // Shekou
];

const isIn = ([west, south, east, north], { lat, lng }) => lng >= west && lng <= east && lat >= south && lat <= north;

const images = new Map(); // country code -> promise of its image

/** Code of the country whose flag can stand at a place, or null. */
export async function flagCodeAt(place) {
    if (DISPUTED.some(area => isIn(area, place))) return null;
    const corrected = CORRECTIONS.find(({ area }) => isIn(area, place));
    if (corrected) return corrected.code;
    try {
        const code = countryNear((await loadBorders()).countries, [place.lng, place.lat])?.code;
        return code && !NO_FLAG.has(code) ? code : null;
    } catch (error) {
        console.error('Failed to look up the country:', error);
        return null;
    }
}

function loadImage(code) {
    if (!images.has(code)) {
        const image = new Image();
        image.src = `${import.meta.env.BASE_URL}flags/${code.toLowerCase()}.webp`;
        const loading = image.decode().then(() => image);
        loading.catch(() => images.delete(code)); // try again next time
        images.set(code, loading);
    }
    return images.get(code);
}

/** The flag as a texture; whoever asks disposes of it. */
export async function loadFlag(code) {
    const texture = new THREE.Texture(await loadImage(code));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
}
