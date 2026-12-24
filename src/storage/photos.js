// Listing formats, rather than image/*, makes iPhones hand over HEIC photos as JPEG
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIDE = 2048; // px; plenty for the details panel, and keeps backups manageable
const QUALITY = 0.85;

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

/** Shrinks camera-sized photos. Rejects when the browser cannot read the image. */
export async function shrinkPhoto(file) {
    const image = await createImageBitmap(file);
    try {
        const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
        if (scale === 1 || file.type === 'image/gif') return file; // a canvas would freeze an animation

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff'; // JPEG has no transparency
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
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
