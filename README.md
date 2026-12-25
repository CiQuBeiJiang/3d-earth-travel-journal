# 寰迹 Huanji 🌍

A stunning, interactive 3D WebGL globe application built with React and Three.js to track, visualize, and present your travel memories in a highly immersive way.

![Space Theme](./screenshots/space_theme.png)

## ✨ Features

- **Interactive 3D Globe**: Rendered using `react-globe.gl` and `three.js`. Day and night share one planet: 8K satellite surface, relief shading, ocean glint, drifting clouds, city lights past the terminator, and a scattering-style atmosphere (custom shaders in `src/components/earth/`).
- **Space Backdrop**: The Milky Way, 5,000 catalogued stars, and a Moon that circles the Earth. A satellite and a space station orbit overhead, meteors streak past, and a UFO drops by now and then.
- **Landmarks**: Open a place and its landmark rises out of the globe: the Eiffel Tower, Tokyo Tower, the Empire State Building, or a giant panda in Chengdu. Anywhere else gets a flag in the colour of its tag. While writing, choose another one for any place: the flag of its country, a snowy peak, a palm island, a campsite, a lighthouse, a pagoda, a castle, a city or a Ferris wheel. City models are matched by coordinates in `src/components/earth/landmarkModels.js`; the ones to choose from are in `commonLandmarks.js`. Flags come from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- **Photos on the Globe**: Zoom in and the lights of places with photos turn into small round pictures; zoom out and they are lights again. Crowded places share the room, and where there is none they stay lights. Of several memories at one place, the latest shows.
- **Country Borders**: Faint border lines; point at a country (or tap it) to light it up and see its name. Countries with memories keep a gold tint. Disputed borders are dashed. Line width, and the globe's direction and speed, can be changed in Settings.
- **Memory Management (CMS)**: 
  - Write like in a diary: formatting shows as you type and photos can go between paragraphs. Text is stored as Markdown.
  - Date and place are read from the photos. The place name comes from OpenStreetMap (Nominatim), which receives the position rounded to about 100 m, never the photo.
  - An unfinished memory is kept as a draft on the device.
- **Photo Import**: Drop a pile of photos, or a whole folder, on the globe. They are sorted into trips and places by when and where they were taken. Move photos around, fill in what the photos do not tell, and nothing is saved until you agree. Positions are kept to about 1 km.
- **Time-Lapse Journey Playback**: Hit "Play Journey" to watch the camera automatically fly through your chronological travel history, drawing animated flight arcs between destinations.
- **Full-Screen Replay**: A trip, or everywhere you have been, as a film without the interface: the camera flies to each stop and its photos open across the screen. Pause, skip or leave at any time.
- **On This Day**: Now and then the journal mentions where you were on this day, or in this month, of an earlier year. Click the line to fly there. Visitors never see it, and it can be turned off in Settings.
- **Bilingual Support (i18n)**: Instantly switch between English and 中文 (Chinese) via the Settings panel.
- **Timeline**: Every place sits on a line along the bottom, ordered by date. Click one to fly there, or step to the previous and next stop from the details panel.
- **Background Music**: A quiet ambient piece made for this journal, playing from the first click. The speaker button turns it off, and the browser remembers that.
- **Immersive Mode**: Press `H` (or the eye button) to hide the interface and focus entirely on the globe.

## 💾 Where Your Memories Are Saved

- **Website**: memories and photos are saved in your own browser (IndexedDB). They survive a reload, but other visitors and your other devices do not see them, and clearing the site's data removes them. Large photos are shrunk to 2048 px on the long side.
- **Desktop app**: memories and photos are saved as files in the app's data folder.
- **Online copy (optional)**: with a Supabase project in `src/storage/cloudConfig.js`, the owner signs in under Settings and the website keeps the browser and the project in step. Everyone sees the memories, only the owner can change them; drafts and places to visit stay private. Visitors get places rounded to about 1 km, and photos go online without their metadata. `supabase/schema.sql` sets up the project and its access rules, `supabase/backup/` copies it to a private repository and brings it back.

Use **Settings > Export Backup** to keep a copy or move to another browser, and **Import Backup** to restore it. A website backup includes the photos you added. Importing replaces what is there. The website checks each backup by reading it back, and reminds you when changes have gone without one.

![Time-Lapse Journey](./screenshots/journey_playback.png)
![Add Memory Form](./screenshots/add_memory.png)

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/3d-earth-travel-log.git
   cd 3d-earth-travel-log
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:5173/`.

## 🛠️ Technology Stack

- **Frontend Framework**: [React 18](https://reactjs.org/) (Vite)
- **3D Rendering**: [react-globe.gl](https://globe.gl/react/) / [Three.js](https://threejs.org/)
- **Styling**: Vanilla CSS (CSS Variables, Flexbox, Glassmorphism UI)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Markdown Parsing**: [react-markdown](https://github.com/remarkjs/react-markdown) + rehype-raw
- **Geocoding API**: OpenStreetMap Nominatim API (Free Forward Geocoding)

## 📁 Project Structure

```text
├── public/                 
│   └── textures/           # Local Earth maps, low-res first then up to 8K (day, relief + water, lights, clouds)
├── src/
│   ├── components/         # React components (Earth, Settings, Forms, Detail Panels)
│   ├── contexts/           # Global Contexts (Language, Tags, Font size)
│   ├── data/               # Local mock database for initial load
│   ├── locales/            # i18n translation dictionaries
│   ├── App.jsx             # Main application orchestrator
│   └── index.css           # Global style variables and resets
└── screenshots/            # Showcase images for the README
```

## 🛰️ Imagery Credits

The Earth textures are derived from:

- Land: [Sentinel-2 L2A 120m Mosaic](https://registry.opendata.aws/sentinel-s2-l2a-mosaic-120/) by Sinergise. Contains modified Copernicus Sentinel data (2019).
- Relief and sea depth: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen and its data sources).
- Polar regions and city lights: NASA Blue Marble and Black Marble.
- Milky Way: [render by Kevinmloch](https://commons.wikimedia.org/wiki/File:Milky_Way_360_equirectangular_rendering_with_foreground_stars_removed.png) from Gaia EDR3 (ESA/Gaia/DPAC), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), resized and re-encoded as JPEG.
- Country borders: [Natural Earth](https://www.naturalearthdata.com/) 5.1.1, 1:50m, public domain. Shows de facto control by default. Country names come from the browser's own CLDR data.
- City names in Chinese and English: Natural Earth 5.1.1 populated places, 1:10m, public domain.
- Moon: NASA Scientific Visualization Studio, CGI Moon Kit (LROC).
- Stars: Yale Bright Star Catalogue, 5th revised edition (Hoffleit and Warren).
- Clouds: cloud map from the [three-globe](https://github.com/vasturiano/three-globe) examples.

The sample memories use these photos, all under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), found through [Open Images](https://storage.googleapis.com/openimages/web/index.html) and resized (the Akihabara photo is also cropped):

- `chengdu-panda`: [Matt Spurr](https://www.flickr.com/photos/50548240@N06/5563670625/)
- `chengdu-mapo-tofu`: [Prince Roy](https://www.flickr.com/photos/princeroy/423725713/)
- `chengdu-red-wall`: [Prince Roy](https://www.flickr.com/photos/princeroy/423725392/)
- `tokyo-blossoms`: [Guilhem Vellut](https://www.flickr.com/photos/o_0/13593860795/)
- `tokyo-meiji-shrine`: [Yasuyuki HIRATA](https://www.flickr.com/photos/hirata_yasuyuki/3914972131/)
- `tokyo-akihabara`: [Jon Rawlinson](https://www.flickr.com/photos/london/354784734/)
- `paris-eiffel`: [Selena N. B. H.](https://www.flickr.com/photos/moonlightbulb/2625422225/)
- `paris-louvre`: [David O'Hare](https://www.flickr.com/photos/30884177@N08/5079091912/)
- `paris-montmartre`: [Gon LH](https://www.flickr.com/photos/gonzalolha/15489191128/)
- `newyork-central-park`: [Matt Robinson](https://www.flickr.com/photos/fumauk/11390092333/)
- `newyork-skyline`: [MK Feeney](https://www.flickr.com/photos/feeney1982/12482680215/)
- `newyork-lights`: [Rob Young](https://www.flickr.com/photos/rob-young/11655069286/)

The background music is an original piece, generated from code without any recordings or samples.

Fonts: [Inter](https://github.com/rsms/inter) and [Noto Serif SC](https://github.com/notofonts/noto-cjk), both under the SIL Open Font License 1.1, bundled through Fontsource.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! 
Feel free to check [issues page](https://github.com/CiQuBeiJiang/3d-earth-travel-journal/issues).

## 📝 License

This project is open-source and available under the [MIT License](LICENSE).
