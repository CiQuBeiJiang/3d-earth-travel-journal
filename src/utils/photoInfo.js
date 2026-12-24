import exifr from 'exifr/dist/lite.esm.mjs';

/**
 * When and where a photo was taken: { date: "2023-04-15", time, lat, lng }, each only if
 * the camera wrote it down. `time` is in ms on the camera's own clock, for putting photos
 * in order. Read this from the original file; shrinking drops it.
 */
export async function readPhotoInfo(file) {
    try {
        const info = await exifr.parse(file, { reviveValues: false }) ?? {};
        const [, year, month, day, hour = 12, minute = 0, second = 0] =
            /^(\d{4}):(\d{2}):(\d{2})(?: (\d{2}):(\d{2}):(\d{2}))?/.exec(info.DateTimeOriginal) ?? [];
        const hasPlace = Number.isFinite(info.latitude) && Number.isFinite(info.longitude) && (info.latitude || info.longitude);
        return {
            ...(year > 1900 && month > 0 && day > 0 && {
                date: `${year}-${month}-${day}`,
                time: Date.UTC(year, month - 1, day, hour, minute, second)
            }),
            ...(hasPlace && { lat: info.latitude, lng: info.longitude })
        };
    } catch {
        return {}; // most formats other than JPEG carry nothing
    }
}

/** Phones name photos after the moment they were taken, e.g. "IMG_20230415_102233.jpg". */
export function timeFromName(name) {
    const parts = /(?:^|\D)((?:19|20)\d{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])[-_. ]+([01]\d|2[0-3])[-_.]?([0-5]\d)[-_.]?([0-5]\d)/.exec(name);
    if (!parts) return {};
    const [year, month, day, ...clock] = parts.slice(1);
    return { date: `${year}-${month}-${day}`, time: Date.UTC(year, month - 1, day, ...clock) };
}
