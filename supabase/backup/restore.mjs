/*
 * Brings a backup back, in one of two ways:
 *
 *   node restore.mjs file       writes travel-log-restored.json, which the website and the
 *                               desktop app can import. Needs no Supabase at all.
 *   node restore.mjs supabase   puts everything into the project named by SUPABASE_URL and
 *                               SUPABASE_SECRET_KEY, after schema.sql ran there. Memories that
 *                               are only online stay.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { listPhotos, listRows, photosIn, putPhoto, putRows } from './project.mjs';

const rows = JSON.parse(await readFile('data/memories.json', 'utf8'));
const photos = new Map(JSON.parse(await readFile('data/photos.json', 'utf8')).map(photo => [photo.key, photo]));
const current = rows.filter(row => !row.deleted);

if (process.argv[2] === 'file') {
    const locations = [];
    for (const row of current.filter(({ id }) => id !== '$tags')) {
        const inlined = await Promise.all((row.data.photos ?? []).map(async photo => {
            const stored = photo.startsWith('photo:') && photos.get(photo.slice('photo:'.length));
            return stored ? `data:${stored.type};base64,${(await readFile(`photos/${stored.key}`)).toString('base64')}` : photo;
        }));
        locations.push({ ...row.data, photos: inlined });
    }
    const tags = current.find(({ id }) => id === '$tags')?.data;
    await writeFile('travel-log-restored.json', JSON.stringify({ locations, tags, version: '1.0' }, null, 2));
    console.log(`travel-log-restored.json holds ${locations.length} memories`);
} else if (process.argv[2] === 'supabase') {
    for (const { key, type } of photos.values()) await putPhoto(key, await readFile(`photos/${key}`), type);
    // Dated now, so that the restored version also wins on devices that hold another one
    const now = Date.now();
    await putRows(current.map(row => ({ ...row, updated_at: now })));

    const online = new Map((await listRows()).map(row => [row.id, row]));
    const files = new Map((await listPhotos()).map(photo => [photo.key, photo.size]));
    const missing = current.filter(row => online.get(row.id)?.updated_at !== now || photosIn(row).some(key => photos.has(key) && files.get(key) !== photos.get(key).size));
    if (missing.length) throw new Error(`Not restored: ${missing.map(row => row.id).join(', ')}`);
    console.log(`${current.length} rows and ${photos.size} photos are back online`);
} else {
    console.error('Use: node restore.mjs file | supabase');
    process.exitCode = 1;
}
