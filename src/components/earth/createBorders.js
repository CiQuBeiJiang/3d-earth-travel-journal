import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import './borders.css';

const ALTITUDE = 0.002;
const MAX_STEP = 1; // degrees; longer segments are split so they follow the curve of the globe
const PICK_INTERVAL = 0.08; // seconds between checks of what is under the pointer
const TAP_DISTANCE = 8; // px a finger may move and still count as a tap
const MASK_SIZE = [1024, 512]; // one country
const VISITED_SIZE = [2048, 1024]; // the whole world
const GLOW_WIDTH = 5; // px on that map the light reaches into a country, less in small ones
const GLOW_SHARE = 0.09; // of the country's shorter side
const GLOW_STROKES = 9;
const GLOW_STEP = 0.11; // opacity of one stroke
const GLOW_FILL = 0.08;
const NEAR_COAST = 0.5; // degrees; a coastal city can fall just outside the simplified shoreline
const PART_OF = { HK: 'CN', MO: 'CN' }; // counted with the country they belong to
const HIGHLIGHT_COLOR = '#ffc27a';
const RADIANS = Math.PI / 180;
const WORLD = [-180, -90, 180, 90];

const toVector = (lng, lat, radius) => new THREE.Vector3(
    Math.cos(lat * RADIANS) * Math.sin(lng * RADIANS),
    Math.sin(lat * RADIANS),
    Math.cos(lat * RADIANS) * Math.cos(lng * RADIANS)
).multiplyScalar(radius);

const toLngLat = ({ x, y, z }) => [Math.atan2(x, z) / RADIANS, Math.atan2(y, Math.hypot(x, z)) / RADIANS];

/** The file stores hundredths of a degree, each point relative to the one before. */
function decode(line) {
    const points = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < line.length; i += 2) {
        x += line[i];
        y += line[i + 1];
        points.push([x / 100, y / 100]);
    }
    return points;
}

/** Calls `emit` with both ends of every short segment. */
function eachSegment(points, emit) {
    for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        const length = Math.hypot((x1 - x0) * Math.cos(y0 * RADIANS), y1 - y0);
        const steps = Math.max(1, Math.ceil(length / MAX_STEP));
        for (let s = 0; s < steps; s++) {
            const at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
            emit(at(s / steps), at((s + 1) / steps));
        }
    }
}

/** Line widths are in CSS pixels, so borders look the same on every screen. */
function createLines(lines, radius, materials, include = () => true) {
    const positions = [];
    lines.forEach(points => eachSegment(points, (...ends) => {
        if (include(ends)) ends.forEach(([lng, lat]) => positions.push(...toVector(lng, lat, radius)));
    }));
    const geometry = new LineSegmentsGeometry().setPositions(positions);
    return materials.map((material, i) => {
        const object = new LineSegments2(geometry, material);
        if (material.dashed) object.computeLineDistances();
        object.renderOrder = 2 + i * 0.1; // above the clouds
        object.raycast = () => {};
        return object;
    });
}

// The map data cuts countries straight along the 180° line and across the South Pole
const isMapCut = ends => ends.every(([lng]) => Math.abs(lng) > 179.99) || ends.every(([, lat]) => lat < -89.9);

function boundsOf(rings) {
    const bounds = [180, 90, -180, -90];
    rings.forEach(ring => ring.forEach(([x, y]) => {
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
    }));
    return bounds;
}

/** Even-odd test over all rings, so holes such as Lesotho are left out. */
function contains({ rings, bounds }, [x, y]) {
    if (x < bounds[0] || y < bounds[1] || x > bounds[2] || y > bounds[3]) return false;
    let inside = false;
    rings.forEach(ring => {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i];
            const [xj, yj] = ring[j];
            if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
    });
    return inside;
}

/** The country at a point, or the closest one within reach of the coast. */
function countryNear(countries, [x, y]) {
    const exact = countries.find(country => contains(country, [x, y]));
    if (exact) return exact;
    const scale = Math.cos(y * RADIANS);
    let best = null;
    let bestDistance = NEAR_COAST;
    countries.forEach(country => {
        const [west, south, east, north] = country.bounds;
        const reach = NEAR_COAST / Math.max(scale, 0.1);
        if (x < west - reach || x > east + reach || y < south - NEAR_COAST || y > north + NEAR_COAST) return;
        country.rings.forEach(ring => ring.forEach(([px, py]) => {
            const distance = Math.hypot((px - x) * scale, py - y);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = country;
            }
        }));
    });
    return best;
}

/** Fill a country on a canvas that shows the area [west, south, east, north]. */
function fillCountry(context, { rings }, [west, south, east, north]) {
    const { width, height } = context.canvas;
    context.beginPath();
    rings.forEach(ring => {
        ring.forEach(([x, y], i) => context[i ? 'lineTo' : 'moveTo'](
            ((x - west) / (east - west)) * width,
            ((north - y) / (north - south)) * height
        ));
        context.closePath();
    });
    context.fill('evenodd');
}

/** Light that starts at a country's border and fades towards the middle, over a faint fill. */
function glowCountry(context, country) {
    const { width, height } = context.canvas;
    context.save();
    context.fillStyle = `rgba(255, 255, 255, ${GLOW_FILL})`;
    fillCountry(context, country, WORLD);
    context.clip('evenodd'); // still the path of the fill

    context.beginPath();
    country.rings.forEach(ring => {
        for (let i = 1; i < ring.length; i++) {
            if (isMapCut([ring[i - 1], ring[i]])) continue;
            [ring[i - 1], ring[i]].forEach(([x, y], end) => context[end ? 'lineTo' : 'moveTo'](
                ((x + 180) / 360) * width,
                ((90 - y) / 180) * height
            ));
        }
    });
    context.strokeStyle = `rgba(255, 255, 255, ${GLOW_STEP})`;
    context.lineCap = 'round';
    const [west, south, east, north] = country.bounds;
    const size = Math.min(east - west, north - south) * width / 360;
    const reach = Math.max(1, Math.min(GLOW_WIDTH, size * GLOW_SHARE));
    // Stacked strokes instead of a blur filter, which Safari lacks
    for (let i = 1; i <= GLOW_STROKES; i++) {
        context.lineWidth = 2 * reach * (i / GLOW_STROKES) ** 1.5;
        context.stroke();
    }
    context.restore();
}

function createMask([width, height]) {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    const context = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    const paint = draw => {
        context.fillStyle = '#000';
        context.fillRect(0, 0, width, height);
        context.fillStyle = '#fff';
        draw(context);
        texture.needsUpdate = true;
    };
    return { texture, paint };
}

/**
 * Faint country borders. The country under the pointer lights up and shows its name;
 * on touch screens, tap a country. Disputed borders are dashed. Visited countries
 * glow along the inside of their borders.
 */
export function createBorders({ radius, container, highlight, visitedMap }) {
    const group = new THREE.Group();
    const lineRadius = radius * (1 + ALTITUDE);

    const styles = {
        thin: { casing: { linewidth: 1.2, opacity: 0.16 }, core: { linewidth: 0.6, opacity: 0.4 } },
        thick: { casing: { linewidth: 2.4, opacity: 0.26 }, core: { linewidth: 1.1, opacity: 0.5 } }
    };
    // Lines are light with a soft dark edge, to stay readable over desert, snow and the night side
    const lineMaterial = options => new LineMaterial({ transparent: true, depthWrite: false, ...options });
    const casing = { color: '#1a1206' };
    const core = { color: '#fff6e6' };
    const dashes = { dashed: true, dashSize: 0.9, gapSize: 0.8 };
    const solidMaterials = [lineMaterial(casing), lineMaterial(core)];
    const disputedMaterials = [lineMaterial({ ...casing, ...dashes }), lineMaterial({ ...core, ...dashes })];
    const outlineMaterial = lineMaterial({ color: HIGHLIGHT_COLOR, linewidth: 1.4 });
    const visitedMaterial = lineMaterial({ color: HIGHLIGHT_COLOR, linewidth: 1, opacity: 0.55 });

    // Fills are painted flat and shaded with the ground: one country at full detail, and all visited ones
    const highlightMask = createMask(MASK_SIZE);
    highlight.map.value = highlightMask.texture;
    const visitedMask = createMask(VISITED_SIZE);
    visitedMask.paint(() => {});
    visitedMap.value.dispose();
    visitedMap.value = visitedMask.texture;

    const label = document.createElement('div');
    label.className = 'country-label';
    container.append(label);

    let countries = [];
    let borderLines = [];
    let outline = null;
    let current = null;
    let strength = 0;
    let names = null;
    let language = null;
    let disposed = false;

    // What the user points at: a mouse position, or a tapped place that turns with the globe
    let pointer = null;
    let tapped = null;
    let pressed = null;
    let lastPick = 0;
    let lastSeconds = 0;

    const nameOf = country => (country.code ? names.of(country.code) : country[language] || country.en);

    const paintHighlight = country => {
        const [west, south, east, north] = country.bounds;
        highlightMask.paint(context => fillCountry(context, country, country.bounds));
        highlight.area.value.set(
            (west + 180) / 360, (south + 90) / 180,
            (east + 180) / 360, (north + 90) / 180
        );
    };

    const clearOutline = () => {
        outline?.geometry.dispose();
        outline?.removeFromParent();
        outline = null;
    };

    const setCurrent = country => {
        if (country === current) return;
        current = country;
        label.classList.toggle('is-shown', country !== null);
        if (!country) return; // the last country fades out

        label.textContent = nameOf(country);
        paintHighlight(country);
        strength = Math.min(strength, 0.3);

        clearOutline();
        [outline] = createLines(country.rings, lineRadius, [outlineMaterial], ends => !isMapCut(ends));
        outline.renderOrder = 3;
        group.add(outline);
    };

    const local = event => {
        const { left, top } = container.getBoundingClientRect();
        return { x: event.clientX - left, y: event.clientY - top };
    };
    const isOnMarker = event => event.target.closest('.marker-button') !== null;

    const listeners = {
        pointermove: event => {
            if (event.pointerType !== 'mouse') return;
            pointer = event.buttons || isOnMarker(event) ? null : local(event);
        },
        pointerleave: () => { pointer = null; },
        pointerdown: event => {
            pointer = null;
            pressed = event.isPrimary && !isOnMarker(event) ? local(event) : null;
        },
        pointerup: event => {
            const point = local(event);
            if (event.pointerType === 'mouse') {
                if (!isOnMarker(event)) pointer = point;
            } else {
                const isTap = pressed && Math.hypot(point.x - pressed.x, point.y - pressed.y) < TAP_DISTANCE;
                if (isTap) tapped = { point, lngLat: null };
            }
            pressed = null;
        }
    };
    Object.entries(listeners).forEach(([type, listener]) => container.addEventListener(type, listener, true));

    async function fetchBorders() {
        const response = await fetch(`${import.meta.env.BASE_URL}data/borders.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (disposed) return;

        countries = data.countries.map(({ rings, ...country }) => {
            const decoded = rings.map(decode);
            return { ...country, rings: decoded, bounds: boundsOf(decoded) };
        });
        borderLines = [
            ...createLines(data.solid.map(decode), lineRadius, solidMaterials),
            ...createLines(data.disputed.map(decode), lineRadius, disputedMaterials)
        ];
        group.add(...borderLines);
        applyStyle();
    }

    let loading = null;
    /** Without the data the globe still works, just without borders. */
    function load() {
        loading = fetchBorders().catch(error => console.error('Failed to load borders:', error));
        return loading;
    }

    let style = 'thin';
    let visitedLines = null;
    function applyStyle() {
        const isShown = style !== 'off';
        borderLines.forEach(object => { object.visible = isShown; });
        if (visitedLines) visitedLines.visible = isShown;
        if (!isShown) return;
        [solidMaterials, disputedMaterials].forEach(([casingMaterial, coreMaterial]) => {
            Object.assign(casingMaterial, styles[style].casing);
            Object.assign(coreMaterial, styles[style].core);
        });
        visitedMaterial.linewidth = styles[style].core.linewidth * 1.6;
    }
    function setStyle(next) {
        style = next;
        applyStyle();
    }

    let visited = [];
    function showVisited(locations) {
        const found = new Set(locations.map(({ lng, lat }) => countryNear(countries, [lng, lat])).filter(Boolean));
        visitedMask.paint(context => found.forEach(country => glowCountry(context, country)));

        visitedLines?.geometry.dispose();
        visitedLines?.removeFromParent();
        visitedLines = null;
        if (found.size) {
            const rings = [...found].flatMap(country => country.rings);
            [visitedLines] = createLines(rings, lineRadius, [visitedMaterial], ends => !isMapCut(ends));
            visitedLines.renderOrder = 2.5;
            group.add(visitedLines);
            applyStyle();
        }
        return new Set([...found].map(({ code, en }) => PART_OF[code] || code || en)).size;
    }

    /** Light up the countries of these places. Resolves to how many countries there are. */
    async function setVisited(locations) {
        visited = locations;
        await loading;
        return disposed || visited !== locations ? 0 : showVisited(locations);
    }

    /** Calls `draw(countryCount)` with only the countries of these places lit, then puts back the rest. */
    function withVisited(locations, draw) {
        const pointedAt = highlight.strength.value;
        highlight.strength.value = 0;
        if (outline) outline.visible = false;
        try {
            draw(showVisited(locations));
        } finally {
            showVisited(visited);
            highlight.strength.value = pointedAt;
            if (outline) outline.visible = true;
        }
    }

    const raycaster = new THREE.Raycaster();
    const sphere = new THREE.Sphere(new THREE.Vector3(), radius);
    const hit = new THREE.Vector3();
    const pick = ({ x, y }, camera) => {
        const { clientWidth, clientHeight } = container;
        raycaster.setFromCamera(new THREE.Vector2((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2), camera);
        return raycaster.ray.intersectSphere(sphere, hit) && toLngLat(hit);
    };
    const find = lngLat => (lngLat && countries.find(country => contains(country, lngLat))) || null;

    const placeLabel = ({ x, y }) => {
        const flip = x + label.offsetWidth + 32 > container.clientWidth;
        label.style.transform = `translate(${x + (flip ? -16 : 16)}px, ${y + 14}px)${flip ? ' translateX(-100%)' : ''}`;
    };

    function update(camera, seconds) {
        if (tapped && !tapped.lngLat && countries.length) {
            const lngLat = pick(tapped.point, camera);
            const country = find(lngLat);
            tapped = country && country !== current ? { lngLat } : null; // tap again to clear
            setCurrent(country && tapped ? country : null);
        }

        if (tapped?.lngLat) {
            const place = toVector(...tapped.lngLat, radius);
            const isFacing = place.dot(camera.position) > radius * radius;
            if (isFacing) {
                place.project(camera);
                placeLabel({
                    x: ((place.x + 1) / 2) * container.clientWidth,
                    y: ((1 - place.y) / 2) * container.clientHeight
                });
            } else {
                tapped = null;
                setCurrent(null);
            }
        } else if (seconds - lastPick > PICK_INTERVAL) {
            // The globe turns under a resting pointer, so keep checking
            lastPick = seconds;
            setCurrent(pointer && find(pick(pointer, camera)));
        }
        if (pointer && current && !tapped) placeLabel(pointer);

        const ease = 1 - Math.exp(-10 * Math.min(0.1, seconds - lastSeconds));
        lastSeconds = seconds;
        strength += ((current ? 1 : 0) - strength) * ease;
        highlight.strength.value = strength;
        outlineMaterial.opacity = 0.9 * strength;
        if (outline && !current && strength < 0.01) clearOutline();
    }

    function setLanguage(next) {
        language = next;
        names = new Intl.DisplayNames([next], { type: 'region' });
        if (current) label.textContent = nameOf(current);
    }

    function dispose() {
        disposed = true;
        Object.entries(listeners).forEach(([type, listener]) => container.removeEventListener(type, listener, true));
        clearOutline();
        borderLines.forEach(object => object.geometry.dispose());
        [...solidMaterials, ...disputedMaterials, outlineMaterial, visitedMaterial].forEach(material => material.dispose());
        visitedLines?.geometry.dispose();
        highlightMask.texture.dispose();
        visitedMask.texture.dispose();
        label.remove();
        group.removeFromParent();
    }

    return { group, load, update, setLanguage, setStyle, setVisited, withVisited, ready: () => loading, dispose };
}
