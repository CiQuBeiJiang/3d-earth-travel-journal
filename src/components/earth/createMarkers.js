import { dateValue, splitName } from '../../utils/locations';
import { passGestures } from './passGestures';
import { arrangePhotos } from './photoLayout';
import { createThumbnails } from './thumbnails';
import './markers.css';

// Warm light for untagged places; tagged places glow in their tag colour
const DEFAULT_COLOR = '#ffb45e';
const LAYOUT_INTERVAL = 0.1; // seconds between label layout passes
const LABEL_HEIGHT = 20;
const LABEL_OFFSET = 14; // from the centre of the light to the label
const LABEL_DROP = 48; // the opened place has a landmark on it, so its name goes below
const PADDING = 4;
const PHOTO_LABEL_GAP = 4; // below a photo; twice that beside it
const LIGHT_RADIUS = 7;
const LANDMARK = { rise: 30, radius: 72 }; // px around the model at the opened place
// Photos take over once the camera is this close, as a share of its distance from the whole globe.
// They go a little later than they come, so a small move does not flip them.
const PHOTOS_COME = 0.72;
const PHOTOS_GO = 0.78;
const PHOTOS_FULL = 0.3; // here they reach their largest size
const PHOTO_SIZE = { far: 42, near: 64 }; // px across
const OFF_SCREEN = 80; // px beyond the edges where photos are already loaded

const overlaps = (a, b) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Small points of light with place names, drawn as HTML on top of the globe.
 * Places still to visit are unlit rings, which burst into light once visited.
 * Close up, a place with photos shows the first one, round and small, where there is room for it.
 * Lights are always shown. A name is hidden while it would cover another light, photo or name.
 */
export function createMarkers({ canvas, onSelect, onHover }) {
    const markers = new Map(); // element -> marker
    const unlit = new Set(); // ids last seen as places still to visit
    let focusedId = null;
    let hovered = null;
    let lastLayout = -Infinity;
    let isClose = false;
    const thumbnails = createThumbnails();
    const lastSizes = new Map(); // id -> px across, so a rebuilt marker keeps its photo

    /** `size` is the photo's px across, 0 for the light. */
    const setPhoto = (marker, size) => {
        if (size === marker.size) return;
        if (!size !== !marker.size) marker.side = size ? 'below' : 'right'; // where its name is tried first
        marker.size = size;
        if (size) {
            lastSizes.set(marker.data.id, size);
            marker.element.style.setProperty('--photo-size', size);
            if (!marker.photo) {
                marker.photo = thumbnails.copy(marker.data.photos[0]);
                marker.photo.className = 'marker-photo';
                marker.light.after(marker.photo);
                if (marker.attached) marker.photo.getBoundingClientRect(); // start small, then grow out of the light
            }
        } else {
            lastSizes.delete(marker.data.id);
        }
        marker.element.classList.toggle('is-photo', size > 0);
    };

    const applyFocus = marker => {
        marker.element.classList.toggle(marker.data.wish ? 'is-chosen' : 'is-focused', marker.data.id === focusedId);
    };

    /** The opened place has its landmark instead. */
    const canShowPhoto = ({ data }) =>
        !data.wish && data.id !== focusedId && Boolean(data.photos?.[0]) && !thumbnails.hasFailed(data.photos[0]);

    const createElement = (data, tag) => {
        const element = document.createElement('div');
        element.className = data.wish ? 'marker is-wish' : 'marker';
        if (data.wish) unlit.add(data.id);
        else if (unlit.delete(data.id)) element.classList.add('is-lighting');
        element.style.setProperty('--marker-color', tag?.color || DEFAULT_COLOR);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'marker-button';
        button.setAttribute('aria-label', data.name);

        const light = document.createElement('span');
        light.className = 'marker-light';
        const label = document.createElement('span');
        label.className = 'marker-label';
        label.textContent = splitName(data.name).city;
        button.append(light, label);
        element.append(button);

        const marker = { data, element, light, label, when: dateValue(data) ?? -Infinity, size: 0, visible: true, side: 'right' };
        button.addEventListener('pointerenter', event => {
            hovered = marker;
            lastLayout = -Infinity;
            onHover(data, button, event.pointerType);
        });
        button.addEventListener('pointerleave', event => {
            hovered = null;
            lastLayout = -Infinity;
            onHover(null, null, event.pointerType);
        });
        passGestures(button, canvas);
        button.addEventListener('click', () => onSelect(data, button));

        markers.set(element, marker);
        applyFocus(marker);
        if (canShowPhoto(marker) && thumbnails.isReady(data.photos[0])) setPhoto(marker, lastSizes.get(data.id) ?? 0);
        return element;
    };

    const setVisible = (element, visible) => {
        const marker = markers.get(element);
        if (!marker || marker.visible === visible) return;
        marker.visible = visible;
        element.classList.toggle('is-behind', !visible);
        lastLayout = -Infinity;
    };

    const setFocused = id => {
        focusedId = id;
        markers.forEach(applyFocus);
        lastLayout = -Infinity;
    };

    const rank = marker => {
        if (marker === hovered) return 0;
        return marker.data.id === focusedId ? 1 : 2;
    };

    /** Turn lights into photos where the camera is close enough and there is room, and back. */
    const layoutPhotos = (shown, { closeness, width, height }) => {
        isClose = closeness < (isClose ? PHOTOS_GO : PHOTOS_COME);
        const near = Math.max(0, Math.min(1, (PHOTOS_COME - closeness) / (PHOTOS_COME - PHOTOS_FULL)));
        const largest = PHOTO_SIZE.far + (PHOTO_SIZE.near - PHOTO_SIZE.far) * near;

        const spots = shown.map(marker => {
            const hasLandmark = marker.data.id === focusedId && !marker.data.wish;
            return {
                marker,
                x: marker.x,
                y: marker.y - (hasLandmark ? LANDMARK.rise : 0),
                lat: marker.data.lat,
                lng: marker.data.lng,
                when: marker.when,
                isShown: marker.size > 0,
                wantsPhoto: isClose && canShowPhoto(marker),
                radius: hasLandmark ? LANDMARK.radius : LIGHT_RADIUS
            };
        });
        const sizes = isClose ? arrangePhotos(spots, largest) : new Map();

        // Only what is on screen gets loaded, starting in the middle
        const fromMiddle = ({ x, y }) => Math.hypot(x - width / 2, y - height / 2);
        thumbnails.request([...sizes.keys()]
            .filter(spot => sizes.get(spot) && spot.x > -OFF_SCREEN && spot.x < width + OFF_SCREEN && spot.y > -OFF_SCREEN && spot.y < height + OFF_SCREEN)
            .sort((a, b) => fromMiddle(a) - fromMiddle(b))
            .map(({ marker }) => marker.data.photos[0]));

        spots.forEach(spot => {
            const { marker } = spot;
            const size = sizes.get(spot);
            const isReady = Boolean(size) && thumbnails.isReady(marker.data.photos[0]);
            setPhoto(marker, isReady ? 2 * Math.floor(size / 2) : 0); // whole steps, or it would resize all the time
            marker.element.classList.toggle('is-covered', size === 0);
        });
    };

    /**
     * Choose which photos and names to show. `project` maps a location to screen coordinates, `view` is
     * { closeness, width, height } with the camera's distance as a share of that to the whole globe.
     */
    const layout = (seconds, project, view) => {
        if (seconds - lastLayout < LAYOUT_INTERVAL) return;
        lastLayout = seconds;

        const shown = [];
        markers.forEach((marker, element) => {
            // Lights removed by the globe (filtered or deleted) are dropped here
            if (marker.attached && !element.isConnected) {
                markers.delete(element);
                if (hovered === marker) {
                    hovered = null;
                    onHover(null, null, 'mouse');
                }
                return;
            }
            if (!element.isConnected) return;
            marker.attached = true;
            if (marker.visible) shown.push(marker);
        });

        shown.forEach(marker => {
            Object.assign(marker, project(marker.data));
            marker.width = marker.label.offsetWidth; // all read before anything changes, which keeps this fast
        });
        layoutPhotos(shown, view);

        const taken = shown.map(marker => {
            const reach = marker.size / 2 || 6;
            return { left: marker.x - reach, right: marker.x + reach, top: marker.y - reach, bottom: marker.y + reach, owner: marker };
        });

        shown.sort((a, b) => rank(a) - rank(b));
        shown.forEach(marker => {
            const { width } = marker;
            const reach = marker.size / 2;
            const boxFor = side => {
                if (marker.data.id === focusedId && !marker.data.wish) {
                    return {
                        left: marker.x - width / 2 - PADDING,
                        right: marker.x + width / 2 + PADDING,
                        top: marker.y + LABEL_DROP - LABEL_HEIGHT / 2,
                        bottom: marker.y + LABEL_DROP + LABEL_HEIGHT / 2,
                        owner: marker
                    };
                }
                if (side === 'below') {
                    return {
                        left: marker.x - width / 2 - PADDING,
                        right: marker.x + width / 2 + PADDING,
                        top: marker.y + reach + PHOTO_LABEL_GAP,
                        bottom: marker.y + reach + PHOTO_LABEL_GAP + LABEL_HEIGHT,
                        owner: marker
                    };
                }
                const offset = reach ? reach + PHOTO_LABEL_GAP * 2 : LABEL_OFFSET;
                const left = side === 'right' ? marker.x + offset : marker.x - offset - width;
                return {
                    left: left - PADDING,
                    right: left + width + PADDING,
                    top: marker.y - LABEL_HEIGHT / 2,
                    bottom: marker.y + LABEL_HEIGHT / 2,
                    owner: marker
                };
            };
            // Try the current side first so names do not flicker between sides
            const choices = marker.size ? ['below', 'right', 'left'] : ['right', 'left'];
            const current = choices.includes(marker.side) ? marker.side : choices[0];
            const sides = [current, ...choices.filter(side => side !== current)];
            const free = sides.find(side => {
                const box = boxFor(side);
                return !taken.some(other => other.owner !== marker && overlaps(box, other));
            });
            // The hovered or opened place always keeps its name
            const side = free || (rank(marker) < 2 ? current : null);

            marker.element.classList.toggle('has-label', side !== null);
            if (!side) return;
            marker.side = side;
            marker.element.classList.toggle('label-left', side === 'left');
            marker.element.classList.toggle('label-below', side === 'below');
            taken.push(boxFor(side));
        });
    };

    return { createElement, setVisible, setFocused, layout };
}
