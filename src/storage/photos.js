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

// How JPEG, PNG and WebP mark what a camera or phone wrote down, the position included
const METADATA = ['Exif\0\0', 'eXIf', 'EXIF', 'http://ns.adobe.com/', 'XML:com.adobe.xmp', 'Photoshop 3.0', 'Raw profile type'];

async function hasMetadata(blob) {
    const bytes = new TextDecoder('latin1').decode(await blob.arrayBuffer());
    return METADATA.some(mark => bytes.includes(mark));
}

/** The same picture without where and how it was taken, for anything that leaves this browser. */
export async function withoutMetadata(blob) {
    if (blob.type === 'image/gif' || (PHOTO_TYPES.includes(blob.type) && !await hasMetadata(blob))) return blob;
    return redraw(blob, { mustRedraw: true });
}

/** Shrinks photos larger than `maxSide`. Rejects when the browser cannot read the image. */
export const shrinkPhoto = (file, maxSide = MAX_SIDE) => redraw(file, { maxSide, mustRedraw: isHeic(file) });

async function redraw(file, { maxSide = MAX_SIDE, mustRedraw = false } = {}) {
    const image = await createImageBitmap(file);
    try {
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        if (file.type === 'image/gif' || (scale === 1 && !mustRedraw)) return file; // a canvas would freeze an animation

        const type = mustRedraw && file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        if (type === 'image/jpeg') {
            context.fillStyle = '#fff'; // JPEG has no transparency
            context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, type, QUALITY));
        if (mustRedraw && !blob) throw new Error('Could not convert the photo');
        if (mustRedraw) return blob;
        return blob && blob.size < file.size ? blob : file;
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
