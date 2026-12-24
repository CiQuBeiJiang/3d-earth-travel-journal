import { formatDate, parseDate, splitName } from '../../utils/locations';
import { fitText, toPlainText, wrapText } from './canvasText';

/*
 * Draws the pictures people share. All of it happens on a canvas in the browser:
 * photos are read from where they already are and never sent anywhere.
 */
const WIDTH = 540; // picture units; 3:4 fills a phone screen without being cropped in a feed
const HEIGHT = 720;
const SCALE = 3; // pixels per unit
const MARGIN = 36;
const INNER = WIDTH - 2 * MARGIN;
const QUALITY = 0.92;

const WHITE = '#fff';
const SOFT = 'rgba(255, 255, 255, 0.76)';
const GOLD = '#ffc27a';
const LIGHT = '255, 180, 94';
const SPACE = '4, 5, 11';
const SERIF = '"Noto Serif SC Variable", "Songti SC", serif';
const SANS = '"Inter Variable", system-ui, -apple-system, sans-serif';

const MAX_PHOTOS = 4;
const ORB = 62; // radius of the small globe beside a photo
const MIN_PHOTO = 330;
const LINE = 25;

/** A picture travels further than the journal, so it never says the day, only the month. */
function formatMonth(text, language) {
    const date = parseDate(text);
    return formatDate(date?.exact ? `${date.year}-${String(date.month).padStart(2, '0')}` : text, language);
}

/** Only the city and the country, without any address between them. */
function publicName(name) {
    const { city, region } = splitName(name);
    return { city, region: region.split(', ').pop() };
}

function createPicture() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH * SCALE;
    canvas.height = HEIGHT * SCALE;
    const context = canvas.getContext('2d');
    context.scale(SCALE, SCALE);
    context.imageSmoothingQuality = 'high';
    return { canvas, context };
}

/** The web fonts come in pieces by character, so ask for exactly what will be written. */
async function loadFonts(text) {
    await Promise.all([`600 40px ${SERIF}`, `400 15px ${SANS}`, `600 15px ${SANS}`]
        .map(font => document.fonts.load(font, text)))
        .catch(error => console.error('Failed to load fonts:', error)); // the system fonts still work
}

async function loadPhoto(src) {
    try {
        const response = await fetch(src);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await createImageBitmap(await response.blob());
    } catch (error) {
        console.error('Failed to read a photo:', error);
        return null;
    }
}

function write(context, text, x, y, { font, color = WHITE, align = 'left', spacing = 0, shadow = false }) {
    context.save();
    context.font = font;
    context.fillStyle = color;
    context.textAlign = align;
    if ('letterSpacing' in context) context.letterSpacing = `${spacing}px`;
    if (shadow) {
        context.shadowColor = 'rgba(0, 0, 0, 0.85)';
        context.shadowBlur = 5 * SCALE; // shadows ignore the scale
    }
    context.fillText(text, x, y);
    context.restore();
}

/** Like object-fit: cover. */
function drawCover(context, image, x, y, width, height) {
    const zoom = Math.max(width / image.width, height / image.height);
    const w = width / zoom;
    const h = height / zoom;
    context.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, y, width, height);
}

function drawLight(context, x, y, size) {
    const glow = context.createRadialGradient(x, y, size * 0.6, x, y, size * 3.6);
    glow.addColorStop(0, `rgba(${LIGHT}, 0.85)`);
    glow.addColorStop(0.4, `rgba(${LIGHT}, 0.28)`);
    glow.addColorStop(1, `rgba(${LIGHT}, 0)`);
    context.fillStyle = glow;
    context.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fillStyle = WHITE;
    context.fill();
    context.lineWidth = size * 0.4;
    context.strokeStyle = `rgb(${LIGHT})`;
    context.stroke();
}

/** Names beside their lights. One that would cover another light or name is left out. */
function drawPlaces(context, points) {
    const places = [...new Map(points.map(point => [splitName(point.place.name).city, point]))];
    const size = places.length > 14 ? 3 : 3.8;
    const taken = places.map(([, { x, y }]) => [x - size * 1.6, y - size * 1.6, x + size * 1.6, y + size * 1.6]);
    points.forEach(({ x, y }) => drawLight(context, x, y, size));

    const font = `500 13px ${SANS}`;
    context.font = font;
    places.forEach(([name, { x, y }]) => {
        const width = context.measureText(name).width;
        const gap = size * 2.6;
        const box = [
            [x + gap, y - 8], [x - gap - width, y - 8], [x - width / 2, y - gap - 14], [x - width / 2, y + gap]
        ].map(([left, top]) => [left, top, left + width, top + 16]).find(([left, top, right, bottom]) =>
            left > 10 && right < WIDTH - 10
            && !taken.some(other => left < other[2] + 2 && right > other[0] - 2 && top < other[3] && bottom > other[1]));
        if (!box) return;
        taken.push(box);
        write(context, name, box[0], box[1] + 12.5, { font, shadow: true });
    });
}

function fade(context, from, to, stops) {
    const gradient = context.createLinearGradient(0, from, 0, to);
    stops.forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(${SPACE}, ${alpha})`));
    context.fillStyle = gradient;
    context.fillRect(0, Math.min(from, to), WIDTH, Math.abs(to - from));
}

const finish = async (canvas, details) => {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw new Error('The browser could not save the canvas');
    return { blob, ...details };
};

/** One memory: its photo and a small globe with the place lit. The title and story only `withText`. */
export async function drawMemory({ memory, photo, withText, takeSnapshot, t, language }) {
    const { city, region } = publicName(memory.name);
    const date = formatMonth(memory.date, language);
    const title = withText && memory.title && memory.title !== memory.name ? memory.title : '';
    const story = withText ? toPlainText(memory.description) : '';
    const brand = t('app.title');
    const [image] = await Promise.all([
        photo ? loadPhoto(photo) : null,
        loadFonts([city, region, date, title, story, brand, '…'].join(''))
    ]);
    const { canvas, context } = createPicture();

    // Measure the words first; the photo gets the room they leave
    const cityFont = `600 40px ${SERIF}`;
    const titleFont = `600 17px ${SANS}`;
    const storyFont = `400 15px ${SANS}`;
    const headWidth = image ? INNER - ORB * 2 - 12 : INNER;
    context.font = cityFont;
    const cityLines = wrapText(context, city, headWidth, 2);
    context.font = titleFont;
    const titleLines = wrapText(context, title, INNER, 2);
    const headHeight = 34 + cityLines.length * 48 + (titleLines.length ? 8 + titleLines.length * 25 : 0);
    const bottom = HEIGHT - 58;
    context.font = storyFont;
    const maxLines = Math.max(0, Math.floor((bottom - MIN_PHOTO - headHeight - 14) / LINE));
    const storyLines = wrapText(context, story, INNER, maxLines);
    const top = bottom - headHeight - (storyLines.length ? 14 + storyLines.length * LINE : 0);

    const picture = { places: [memory], width: WIDTH, height: HEIGHT, scale: SCALE };
    if (image) {
        // The sky comes from behind a globe that is out of sight
        const sky = await takeSnapshot({ ...picture, center: [WIDTH / 2, HEIGHT * 4], size: 200 });
        context.drawImage(sky.canvas, 0, 0, WIDTH, HEIGHT);
        drawCover(context, image, 0, 0, WIDTH, top);
        image.close();
        fade(context, top - 130, top + 0.5, [[0, 0], [0.6, 0.5], [1, 1]]);
        fade(context, top, top + 90, [[0, 1], [1, 0]]);
        const orb = await takeSnapshot({
            ...picture, center: [WIDTH - MARGIN - ORB, top + 22], size: ORB, withSky: false
        });
        context.drawImage(orb.canvas, 0, 0, WIDTH, HEIGHT);
        orb.points.forEach(({ x, y }) => drawLight(context, x, y, 3.4));
    } else {
        const globe = await takeSnapshot({ ...picture, center: [WIDTH / 2, top / 2 + 12], size: Math.min(215, top / 2 - 34) });
        context.drawImage(globe.canvas, 0, 0, WIDTH, HEIGHT);
        globe.points.forEach(({ x, y }) => drawLight(context, x, y, 5));
    }

    let y = top + 24;
    context.font = `500 14px ${SANS}`;
    const dateWidth = date ? context.measureText(date).width + 14 : 0;
    write(context, date, MARGIN, y, { font: context.font, color: GOLD });
    write(context, fitText(context, region, headWidth - dateWidth), MARGIN + dateWidth, y, { font: context.font, color: SOFT });
    y += 2;
    cityLines.forEach(line => write(context, line, MARGIN - 1, y += 48, { font: cityFont }));
    if (titleLines.length) y += 8;
    titleLines.forEach(line => write(context, line, MARGIN, y += 25, { font: titleFont }));
    y += 14;
    storyLines.forEach(line => write(context, line, MARGIN, y += LINE, { font: storyFont, color: SOFT }));
    write(context, brand, WIDTH - MARGIN, HEIGHT - 28, { font: `600 15px ${SERIF}`, color: SOFT, align: 'right', spacing: 2 });

    return finish(canvas, { skippedPhotos: Boolean(photo) && !image });
}

/** One photo per place, spread over the whole period. */
function choosePhotos(locations) {
    const own = locations.filter(({ photos }) => photos?.length);
    const byCity = [...new Map(own.map(location => [splitName(location.name).city, location])).values()];
    if (byCity.length <= MAX_PHOTOS) return byCity;
    return Array.from({ length: MAX_PHOTOS }, (_, i) => byCity[Math.round(i * (byCity.length - 1) / (MAX_PHOTOS - 1))]);
}

/** Several memories on one globe, joined by the golden route. `locations` are in date order. */
export async function drawFootprints({ title, locations, withPhotos, showYears, takeSnapshot, t, language }) {
    const brand = t('app.title');
    const cities = [...new Set(locations.map(location => splitName(location.name).city))];
    const chosen = withPhotos ? choosePhotos(locations) : [];
    const [images] = await Promise.all([
        Promise.all(chosen.map(({ photos }) => loadPhoto(photos[0]))),
        loadFonts([title, brand, ...cities, t('app.countries'), t('app.cities'), t('app.yearRange'), '0123456789…'].join(''))
    ]);
    const cards = chosen.map((location, i) => ({ location, image: images[i] })).filter(({ image }) => image);

    const { canvas, context } = createPicture();
    const globe = await takeSnapshot({
        places: locations,
        width: WIDTH,
        height: HEIGHT,
        scale: SCALE,
        center: [WIDTH / 2, cards.length ? 346 : 372],
        size: cards.length ? 198 : 218,
        withRoute: true
    });
    context.drawImage(globe.canvas, 0, 0, WIDTH, HEIGHT);
    fade(context, 0, 150, [[0, 0.8], [0.68, 0.72], [1, 0]]);
    fade(context, HEIGHT - 190, HEIGHT, [[0, 0], [0.45, 0.72], [1, 0.92]]);
    drawPlaces(context, globe.points);

    const { countryCount } = globe;
    const years = locations.map(location => parseDate(location.date)?.year).filter(Boolean);
    const [from, to] = [years[0], years[years.length - 1]];
    const summary = (countryCount ? t(countryCount === 1 ? 'app.oneCountry' : 'app.countries', { count: countryCount }) : '')
        + t(cities.length === 1 ? 'app.oneCity' : 'app.cities', { count: cities.length })
        + (showYears && from ? t(from === to ? 'app.inYear' : 'app.yearRange', { from, to }) : '');
    const titleFont = `600 38px ${SERIF}`;
    const brandFont = `600 15px ${SERIF}`;
    context.font = titleFont;
    write(context, fitText(context, title, INNER - 80), MARGIN - 1, 74, { font: titleFont, shadow: true });
    write(context, brand, WIDTH - MARGIN, 72, { font: brandFont, color: SOFT, align: 'right', spacing: 2 });
    write(context, summary, MARGIN, 102, { font: `400 15px ${SANS}`, color: GOLD, shadow: true });

    if (cards.length) {
        const gap = 10;
        const width = Math.min(229, (INNER - gap * (cards.length - 1)) / cards.length);
        const height = 88;
        const top = HEIGHT - 36 - 40 - height;
        cards.forEach(({ location, image }, i) => {
            const x = MARGIN + i * (width + gap);
            context.save();
            context.beginPath();
            context.roundRect(x, top, width, height, 4);
            context.clip();
            drawCover(context, image, x, top, width, height);
            context.restore();
            image.close();
            const nameFont = `500 13px ${SANS}`;
            const dateFont = `400 12px ${SANS}`;
            context.font = nameFont;
            write(context, fitText(context, splitName(location.name).city, width), x, top + height + 20, { font: nameFont });
            context.font = dateFont;
            write(context, fitText(context, formatMonth(location.date, language), width), x, top + height + 37, { font: dateFont, color: SOFT });
        });
    } else {
        const font = `400 14px ${SANS}`;
        context.font = font;
        const lines = wrapText(context, cities.join(language === 'zh' ? '、' : ', '), INNER, 3);
        lines.forEach((line, i) => write(context, line, MARGIN, HEIGHT - 36 - (lines.length - 1 - i) * 23, { font, color: SOFT }));
    }

    return finish(canvas, { skippedPhotos: cards.length < chosen.length });
}
