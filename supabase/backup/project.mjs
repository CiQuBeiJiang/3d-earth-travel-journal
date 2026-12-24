/* Reading and writing the Supabase project with its secret key. Never use this key in the website. */
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
const PAGE = 1000;

async function request(path, { headers, ...options } = {}) {
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are needed');
    const response = await fetch(`${url.replace(/\/$/, '')}${path}`, { ...options, headers: { apikey: key, ...headers } });
    if (!response.ok) throw new Error(`${options.method ?? 'GET'} ${path}: HTTP ${response.status} ${await response.text()}`);
    return response;
}

const json = body => ({ method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

async function allPages(getPage) {
    const all = [];
    for (;;) {
        const page = await getPage(all.length);
        all.push(...page);
        if (page.length < PAGE) return all;
    }
}

export const listRows = () => allPages(async offset =>
    (await request(`/rest/v1/memories?select=id,updated_at,deleted,data&order=id&limit=${PAGE}&offset=${offset}`)).json());

export const listPhotos = async () => (await allPages(async offset =>
    (await request('/storage/v1/object/list/photos', json({ prefix: '', limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } }))).json()
)).map(({ name, metadata }) => ({ key: name, size: metadata.size, type: metadata.mimetype }));

export const getPhoto = async name =>
    Buffer.from(await (await request(`/storage/v1/object/photos/${encodeURIComponent(name)}`)).arrayBuffer());

export const putPhoto = (name, bytes, type) => request(`/storage/v1/object/photos/${encodeURIComponent(name)}`, {
    method: 'POST', body: bytes, headers: { 'Content-Type': type, 'Cache-Control': 'max-age=31536000', 'x-upsert': 'true' }
});

export const putRows = rows => {
    const { headers, ...options } = json(rows);
    return request('/rest/v1/memories?on_conflict=id', { ...options, headers: { ...headers, Prefer: 'resolution=merge-duplicates' } });
};

export const photosIn = ({ id, deleted, data }) => (deleted || id === '$tags' ? [] : data.photos ?? [])
    .filter(photo => photo.startsWith('photo:'))
    .map(photo => photo.slice('photo:'.length));
