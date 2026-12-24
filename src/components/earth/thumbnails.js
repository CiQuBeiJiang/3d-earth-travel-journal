const SIDE = 144; // px; sharp on dense screens at the largest size on the globe
const LOADED_AT_ONCE = 3;

/**
 * Small square copies of photos. Dozens of full-size photos on the globe would fill the memory,
 * so each is decoded once, drawn small, and let go.
 */
export function createThumbnails() {
    const ready = new Map(); // photo URL -> canvas, or null when it cannot be shown
    const loading = new Set();
    let wanted = [];

    const load = async url => {
        loading.add(url);
        try {
            const image = new Image(); // works for every source, also those a page may show but not read
            image.src = url;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = SIDE;
            canvas.height = SIDE;
            const context = canvas.getContext('2d');
            context.imageSmoothingQuality = 'high';
            const { naturalWidth: width, naturalHeight: height } = image;
            const side = Math.min(width, height);
            context.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, SIDE, SIDE);
            ready.set(url, canvas);
        } catch {
            ready.set(url, null); // the place keeps its light
        }
        loading.delete(url);
        next();
    };

    const next = () => {
        while (loading.size < LOADED_AT_ONCE) {
            const url = wanted.find(candidate => !ready.has(candidate) && !loading.has(candidate));
            if (!url) return;
            load(url);
        }
    };

    return {
        /** Load these, most important first. Replaces what was asked for before and has not started. */
        request: urls => {
            wanted = urls;
            next();
        },
        hasFailed: url => ready.get(url) === null,
        isReady: url => Boolean(ready.get(url)),
        /** A fresh canvas, as one element cannot be in two places. */
        copy: url => {
            const canvas = document.createElement('canvas');
            canvas.width = SIDE;
            canvas.height = SIDE;
            canvas.getContext('2d').drawImage(ready.get(url), 0, 0);
            return canvas;
        }
    };
}
