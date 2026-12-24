/*
 * A memory's text is Markdown. Photos inside it point at the memory's own list of
 * photos by position, as in "![caption](photo:0)", because the address of a stored
 * photo differs between the website, the desktop app and backups.
 */
const PHOTO_IMAGE = /!\[([^\]]*)\]\(photo:(\d+)\)/g;

export const photoIndex = src => {
    const match = /^photo:(\d+)$/.exec(src ?? '');
    return match ? Number(match[1]) : null;
};

/** Positions of the photos that appear inside the text. */
export const photosInText = (text = '') => new Set([...text.matchAll(PHOTO_IMAGE)].map(match => Number(match[2])));

/** Points the text at the same photos after the list changed; photos that are gone leave the text too. */
export function remapPhotos(text = '', from, to) {
    return text.replace(PHOTO_IMAGE, (_, caption, index) => {
        const position = to.indexOf(from[index]);
        return position < 0 ? '' : `![${caption}](photo:${position})`;
    });
}

/** Swaps every photo for `replace(photo)`; those that give nothing are dropped from the list and the text. */
export async function mapPhotos(location, replace) {
    if (!location.photos) return location;
    const replaced = await Promise.all(location.photos.map(replace));
    const photos = replaced.filter(Boolean);
    const mapped = { ...location, photos };
    if (location.description && photos.length < replaced.length) {
        mapped.description = remapPhotos(location.description, replaced.map(photo => photo || null), photos);
    }
    return mapped;
}

/** HTML, tables and task lists would be lost in the editor; such text is edited as it is. */
export const needsSource = text => /<\/?[a-z!][^>]*>|^\s*\|.*\||^\s*[-*+]\s+\[[ xX]\]|^\[[^\]]+\]:/im.test(text);

/** The words of a Markdown text, for a short excerpt. */
export const plainText = (markdown = '') => markdown
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:#+|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Position of a photo in the list -> what is written under it in the text. */
export const photoCaptions = (text = '') => new Map([...text.matchAll(PHOTO_IMAGE)].map(([, caption, index]) => [Number(index), caption]));
