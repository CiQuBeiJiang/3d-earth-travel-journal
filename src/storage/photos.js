// Listing formats, rather than image/*, makes iPhones hand over HEIC photos as JPEG
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const HEIC = /^image\/hei[cf]$|\.hei[cf]$/i;
const MAX_SIDE = 2048; // px; plenty for the details panel, and keeps backups manageable
const QUALITY = 0.85;

/** iPhone originals. Only Safari can read them, so they are always turned into JPEG. */
export const isHeic = file => HEIC.test(file.type) || HEIC.test(file.name ?? '');

/** Opens the file picker. Resolves to an empty list when the user cancels. */
export function pickFiles({ accept, multiple = false }) {
    return new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.multiple = multiple;
        input.onchange = () => resolve([...input.files]);
        input.oncancel = () => resolve([]);
        input.click();
    });
}

/** Shrinks photos larger than `maxSide`. Rejects when the browser cannot read the image. */
export async function shrinkPhoto(file, maxSide = MAX_SIDE) {
    const image = await createImageBitmap(file);
    try {
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const mustConvert = isHeic(file);
        if ((scale === 1 && !mustConvert) || file.type === 'image/gif') return file; // a canvas would freeze an animation

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff'; // JPEG has no transparency
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
        if (!blob && mustConvert) throw new Error('Could not convert the photo');
        return blob && (mustConvert || blob.size < file.size) ? blob : file;
    } finally {
        image.close();
    }
}

export function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

export const dataUrlToBlob = async url => (await fetch(url)).blob();
