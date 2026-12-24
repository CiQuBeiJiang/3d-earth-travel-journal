import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

const COLOR = '#ffcf8f';
const STEPS = 64; // straight pieces per arc
const BASE_ALTITUDE = 0.005; // where the lights are
const MAX_HEIGHT = 0.32; // of the globe radius
const DRAW_TIME = 1.6; // seconds for a new arc to reach the next stop
const LOOKS = {
    idle: { opacity: 0.5, linewidth: 1.1 },
    quiet: { opacity: 0.2, linewidth: 1.1 }, // a place is open
    ahead: { opacity: 0.12, linewidth: 1.1 },
    travelled: { opacity: 0.95, linewidth: 1.8 }
};
const RADIANS = Math.PI / 180;

const toUnit = ({ lat, lng }) => new THREE.Vector3(
    Math.cos(lat * RADIANS) * Math.sin(lng * RADIANS),
    Math.sin(lat * RADIANS),
    Math.cos(lat * RADIANS) * Math.cos(lng * RADIANS)
);

/** Along the shortest way, higher for longer trips. */
function arcPositions(from, to, radius) {
    const start = toUnit(from);
    const angle = start.angleTo(toUnit(to));
    if (angle < 0.002) return null; // the same place again
    const turn = new THREE.Quaternion();
    const whole = new THREE.Quaternion().setFromUnitVectors(start, toUnit(to));
    const height = Math.min(MAX_HEIGHT, angle * 0.2);
    const pointAt = t => start.clone()
        .applyQuaternion(turn.identity().slerp(whole, t))
        .multiplyScalar(radius * (1 + BASE_ALTITUDE + height * Math.sin(Math.PI * t)));

    const positions = [];
    for (let i = 0; i < STEPS; i++) positions.push(...pointAt(i / STEPS), ...pointAt((i + 1) / STEPS));
    return positions;
}

/** Thin golden arcs from each stop to the next. While a journey plays they light up one by one. */
export function createRoute({ radius }) {
    const group = new THREE.Group();
    let arcs = [];
    let stop = null; // index of the current stop while playing
    let isQuiet = false;
    let drawnAt = 0;
    let lastSeconds = 0;

    const clear = () => {
        arcs.forEach(({ line }) => {
            line.geometry.dispose();
            line.material.dispose();
            line.removeFromParent();
        });
        arcs = [];
    };

    function setRoute(places) {
        clear();
        places.slice(1).forEach((place, i) => {
            const positions = arcPositions(places[i], place, radius);
            if (!positions) return;
            const material = new LineMaterial({ color: COLOR, transparent: true, depthWrite: false, opacity: 0, linewidth: 1.1 });
            const line = new LineSegments2(new LineSegmentsGeometry().setPositions(positions), material);
            line.renderOrder = 4; // above the clouds and borders
            line.raycast = () => {};
            group.add(line);
            arcs.push({ line, end: i + 1 });
        });
    }

    /** `nextStop` is null when no journey is playing. */
    function setState(nextStop, quiet) {
        if (nextStop !== stop) drawnAt = lastSeconds;
        stop = nextStop;
        isQuiet = quiet;
    }

    const lookOf = end => {
        if (stop === null) return isQuiet ? LOOKS.quiet : LOOKS.idle;
        return end <= stop ? LOOKS.travelled : LOOKS.ahead;
    };

    function update(seconds) {
        const ease = 1 - Math.exp(-4 * Math.min(0.1, seconds - lastSeconds));
        lastSeconds = seconds;
        arcs.forEach(({ line, end }) => {
            const { material, geometry } = line;
            const look = lookOf(end);
            const isDrawing = end === stop;
            const drawn = isDrawing ? Math.min(1, (seconds - drawnAt) / DRAW_TIME) : 1;
            geometry.instanceCount = Math.ceil(STEPS * (1 - (1 - drawn) ** 2));
            // The arc being drawn is bright from its first piece
            material.opacity = isDrawing ? look.opacity : material.opacity + (look.opacity - material.opacity) * ease;
            material.linewidth = look.linewidth;
        });
    }

    function dispose() {
        clear();
        group.removeFromParent();
    }

    return { group, setRoute, setState, update, dispose };
}
