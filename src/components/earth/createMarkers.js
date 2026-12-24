import { splitName } from '../../utils/locations';
import './markers.css';

// Warm light for untagged places; tagged places glow in their tag colour
const DEFAULT_COLOR = '#ffb45e';
const LAYOUT_INTERVAL = 0.1; // seconds between label layout passes
const LABEL_HEIGHT = 20;
const LABEL_OFFSET = 14; // from the centre of the light to the label
const LABEL_DROP = 48; // the opened place has a landmark on it, so its name goes below
const PADDING = 4;

const overlaps = (a, b) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Small points of light with place names, drawn as HTML on top of the globe.
 * Places still to visit are unlit rings, which burst into light once visited.
 * Lights are always shown. A name is hidden while it would cover another light or name.
 */
export function createMarkers({ onSelect, onHover }) {
    const markers = new Map(); // element -> marker
    const unlit = new Set(); // ids last seen as places still to visit
    let focusedId = null;
    let hovered = null;
    let lastLayout = -Infinity;

    const applyFocus = marker => {
        marker.element.classList.toggle(marker.data.wish ? 'is-chosen' : 'is-focused', marker.data.id === focusedId);
    };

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

        const marker = { data, element, label, visible: true, side: 'right' };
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
        button.addEventListener('click', () => onSelect(data, button));

        markers.set(element, marker);
        applyFocus(marker);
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

    /** Choose which names to show. `project` maps a location to screen coordinates. */
    const layout = (seconds, project) => {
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

        const taken = shown.map(marker => {
            const { x, y } = project(marker.data);
            marker.x = x;
            marker.y = y;
            return { left: x - 6, right: x + 6, top: y - 6, bottom: y + 6, owner: marker };
        });

        shown.sort((a, b) => rank(a) - rank(b));
        shown.forEach(marker => {
            const width = marker.label.offsetWidth;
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
                const left = side === 'right' ? marker.x + LABEL_OFFSET : marker.x - LABEL_OFFSET - width;
                return {
                    left: left - PADDING,
                    right: left + width + PADDING,
                    top: marker.y - LABEL_HEIGHT / 2,
                    bottom: marker.y + LABEL_HEIGHT / 2,
                    owner: marker
                };
            };
            // Try the current side first so names do not flicker between sides
            const sides = marker.side === 'right' ? ['right', 'left'] : ['left', 'right'];
            const free = sides.find(side => {
                const box = boxFor(side);
                return !taken.some(other => other.owner !== marker && overlaps(box, other));
            });
            // The hovered or opened place always keeps its name
            const side = free || (rank(marker) < 2 ? marker.side : null);

            marker.element.classList.toggle('has-label', side !== null);
            if (!side) return;
            marker.side = side;
            marker.element.classList.toggle('label-left', side === 'left');
            taken.push(boxFor(side));
        });
    };

    return { createElement, setVisible, setFocused, layout };
}
