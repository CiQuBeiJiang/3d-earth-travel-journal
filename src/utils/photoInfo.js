import exifr from 'exifr/dist/lite.esm.mjs';

/**
 * When and where a photo was taken: { date: "2023-04-15", lat, lng }, each only if
 * the camera wrote it down. Read this from the original file; shrinking drops it.
 */
export async function readPhotoInfo(file) {
    try {
        const info = await exifr.parse(file, { reviveValues: false }) ?? {};
        const [, year, month, day] = /^(\d{4}):(\d{2}):(\d{2})/.exec(info.DateTimeOriginal) ?? [];
        const hasPlace = Number.isFinite(info.latitude) && Number.isFinite(info.longitude) && (info.latitude || info.longitude);
        return {
            ...(year > 1900 && month > 0 && day > 0 && { date: `${year}-${month}-${day}` }),
            ...(hasPlace && { lat: info.latitude, lng: info.longitude })
        };
    } catch {
        return {}; // most formats other than JPEG carry nothing
    }
}
