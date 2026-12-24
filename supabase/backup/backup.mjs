/*
 * Copies everything in the Supabase project into this folder: data/memories.json holds
 * every row, private ones included, photos/ the files. Git keeps the older versions.
 *
 *   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node backup.mjs
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { listPhotos, listRows, getPhoto, photosIn } from './project.mjs';

const read = file => readFile(file, 'utf8').then(JSON.parse, () => null);

await mkdir('data', { recursive: true });
await mkdir('photos', { recursive: true });

const rows = await listRows();
const photos = await listPhotos();
const before = await read('data/memories.json');
if (!rows.length && before?.length) {
    // More likely a broken project than a wish to delete everything
    throw new Error(`The project is empty but the last backup holds ${before.length} rows. Nothing was changed.`);
}

const saved = new Map((await read('data/photos.json') ?? []).map(photo => [photo.key, photo]));
const files = new Set(await readdir('photos'));
let added = 0;
for (const photo of photos) {
    if (files.has(photo.key) && saved.get(photo.key)?.size === photo.size) continue;
    const bytes = await getPhoto(photo.key);
    if (bytes.length !== photo.size) throw new Error(`Photo ${photo.key} arrived incomplete`);
    await writeFile(`photos/${photo.key}`, bytes);
    added++;
}
const online = new Set(photos.map(photo => photo.key));
for (const file of files) if (!online.has(file)) await rm(`photos/${file}`);

await writeFile('data/memories.json', `${JSON.stringify(rows, null, 2)}\n`);
await writeFile('data/photos.json', `${JSON.stringify(photos, null, 2)}\n`);

const lost = rows.flatMap(photosIn).filter(key => !online.has(key));
if (lost.length) console.warn(`::warning::${lost.length} photos are named in memories but missing online: ${lost.join(', ')}`);
console.log(`${rows.filter(row => !row.deleted).length} rows, ${photos.length} photos (${added} new)`);
