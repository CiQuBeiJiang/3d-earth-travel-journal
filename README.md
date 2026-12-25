# 寰迹 Huanji

[中文说明](README.zh-CN.md) · [Live site](https://ciqubeijiang.cn/3d-earth-travel-journal/)

A travel journal on a realistic 3D globe. Every place you have been is a light on the Earth; open one to see its photos and what you wrote.

![The globe with a timeline of places along the bottom](./screenshots/home.jpg)

## Features

- **A realistic Earth.** 8K satellite imagery, day and night on one globe, city lights, clouds, the Milky Way and the Moon. Landmarks rise from the places you open.
- **Write like in a diary.** Formatting shows as you type, date and place are read from your photos, and drafts save themselves.
- **Import a pile of photos.** They are sorted into trips by when and where they were taken. Nothing is saved until you agree.
- **Look back.** Play your journey along the timeline, or watch a trip as a full-screen film. Now and then it reminds you where you were on this day.
- **Search, places to visit and pictures to share.** In English and Chinese, on computers and phones.
- **Yours.** Without any setup, everything stays in your browser. An online copy is optional.

| A memory | Writing |
| --- | --- |
| ![A memory of Tokyo with photos and text](./screenshots/memory.jpg) | ![The writing panel](./screenshots/writing.jpg) |

## Run it

You need [Node.js](https://nodejs.org/) 20.19 or later (or 22.12 or later).

```bash
git clone https://github.com/CiQuBeiJiang/3d-earth-travel-journal.git
cd 3d-earth-travel-journal
npm install
npm run dev
```

Then open http://localhost:5173/. It starts with a few sample memories.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the website into `dist/` |
| `npm run lint` | Checks the code |
| `npm run dev:electron` | Runs the desktop app |
| `npm run build:electron` | Packages the desktop app into `release/` |

## Put your own online

Fork the repository, choose **GitHub Actions** under **Settings > Pages > Source**, and turn on workflows in the **Actions** tab. Every push to `main` then publishes the site.

At this point each browser keeps its own memories. To show yours to everyone and write from any device, add a [Supabase](https://supabase.com/) project:

1. In the Supabase dashboard, create one user for yourself under **Authentication > Users**, and turn off sign-ups.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor. It lets everyone read the memories and only you change them.
3. Add the project's URL and publishable key as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Settings > Secrets and variables > Actions > Variables**. On your computer, copy `.env.example` to `.env.local` and fill them in there.
4. Publish again, then sign in on the website under **Settings**.

Never use the secret or `service_role` key here: these values end up in the website. [`supabase/backup/`](supabase/backup/) holds scripts that copy the project to a private repository and bring it back.

## Where your data goes

- **Website without Supabase:** memories and photos stay in the browser's storage. Clearing the site's data removes them, and Safari may do so after 7 days without a visit, so export a backup now and then under **Settings**.
- **Website with Supabase:** everyone can see your memories. Drafts and places to visit stay private, visitors get positions rounded to about 1 km, and photos go online without their metadata.
- **Desktop app:** memories and photos are files in the app's data folder.
- **Place names** come from OpenStreetMap's Nominatim service. It receives what you type, or a photo's position rounded to about 100 m, never the photo.

## Code

```text
src/components/   interface; the globe and its shaders are in earth/
src/storage/      saving in the browser and syncing with Supabase
src/utils/        photos, places, trips, search
src/locales/      English and Chinese texts
electron/         desktop app
supabase/         database setup and backup scripts
public/           maps, flags and sample photos
```

Built with React, Vite, [react-globe.gl](https://github.com/vasturiano/react-globe.gl), three.js and Tiptap.

Found a problem or have an idea? Open an [issue](https://github.com/CiQuBeiJiang/3d-earth-travel-journal/issues). Run `npm run lint` and `npm run build` before sending a pull request.

## License

The code is under the [MIT License](LICENSE). Maps, sample photos, fonts and flags keep their own terms, listed in [CREDITS.md](CREDITS.md).
