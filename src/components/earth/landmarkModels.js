import * as THREE from 'three';
import { COMMON_LANDMARKS } from './commonLandmarks';
import { addBase, BRONZE, GOLD, IVORY, LAMP, lerp, SHADE } from './landmarkParts';
import { createModel } from './modelKit';

/** Reads a [height, value] table with straight lines between the entries. */
const table = rows => height => {
    const i = Math.max(1, rows.findIndex(row => row[0] >= height));
    const [from, to] = [rows[i - 1], rows[i]];
    return lerp(from[1], to[1], (height - from[0]) / (to[0] - from[0]));
};

/** Four lattice legs that lean inwards. `half` and `leg` give outline and leg width at a height. */
function addLegs(model, { heights, half, leg, thickness, look }) {
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    corners.forEach(([sx, sz]) => {
        const ring = height => {
            const outer = half(height);
            const inner = outer - leg(height);
            return [[outer, outer], [inner, outer], [inner, inner], [outer, inner]]
                .map(([x, z]) => [x * sx, height, z * sz]);
        };
        heights.slice(1).forEach((top, i) => {
            const paint = look((heights[i] + top) / 2);
            const low = ring(heights[i]);
            const high = ring(top);
            low.forEach((point, side) => {
                const next = (side + 1) % 4;
                model.beam(point, high[side], thickness, paint);
                model.beam(point, high[next], thickness * 0.55, paint);
                model.beam(low[next], high[side], thickness * 0.55, paint);
                model.beam(high[side], high[next], thickness * 0.6, paint);
            });
        });
    });
}

/** A single square lattice mast. */
function addMast(model, { heights, half, thickness, look }) {
    const ring = height => {
        const w = half(height);
        return [[w, height, w], [-w, height, w], [-w, height, -w], [w, height, -w]];
    };
    heights.slice(1).forEach((top, i) => {
        const paint = look((heights[i] + top) / 2);
        const low = ring(heights[i]);
        const high = ring(top);
        low.forEach((point, side) => {
            const next = (side + 1) % 4;
            model.beam(point, high[side], thickness, paint);
            model.beam(point, high[next], thickness * 0.55, paint);
            model.beam(low[next], high[side], thickness * 0.55, paint);
            model.beam(high[side], high[next], thickness * 0.6, paint);
        });
    });
}

const steps = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => lerp(from, to, i / count));

function eiffelTower() {
    const model = createModel();
    const iron = IVORY;
    const deck = GOLD;
    const stone = SHADE;
    addBase(model, 2.75);
    const half = table([[0, 1.95], [0.9, 1.45], [1.76, 1.12], [2.6, 0.82], [3.55, 0.6], [4.6, 0.44], [6.2, 0.27], [8.5, 0.13]]);
    const leg = table([[0, 0.72], [1.76, 0.5], [3.55, 0.34]]);

    addLegs(model, { heights: [0.12, 0.65, 1.2, 1.76, 2.35, 2.95, 3.55], half, leg, thickness: 0.085, look: () => iron });
    addMast(model, { heights: steps(3.6, 8.5, 13), half, thickness: 0.085, look: () => iron });

    [[1.95, 1.95], [1.95, -1.95], [-1.95, 1.95], [-1.95, -1.95]].forEach(([x, z]) =>
        model.box([1, 0.26, 1], stone, { at: [x * 0.82, 0.1, z * 0.82] }));

    // Decks, with a lit gallery line under each
    [[1.76, 2.5, 0.17], [3.55, 1.42, 0.14]].forEach(([y, width, height]) => {
        model.box([width, height, width], deck, { at: [0, y, 0] });
        model.box([width * 1.05, 0.04, width * 1.05], iron, { at: [0, y + height * 0.9, 0] });
        model.box([width * 1.01, 0.035, width * 1.01], LAMP, { at: [0, y - height * 0.3, 0] });
    });

    // The arch under the first deck, on all four sides
    const arch = Array.from({ length: 13 }, (_, i) => {
        const angle = Math.PI * i / 12;
        return [Math.cos(angle) * 1.22, 0.42 + Math.sin(angle) * 1.12];
    });
    for (let side = 0; side < 4; side++) {
        const turned = ([x, y], lift) => {
            const out = half(y) - 0.04;
            const point = [x, y + lift, out];
            return [[point[0], point[1], point[2]], [point[2], point[1], -point[0]],
                [-point[0], point[1], -point[2]], [-point[2], point[1], point[0]]][side];
        };
        arch.slice(1).forEach((point, i) => {
            model.beam(turned(arch[i], 0), turned(point, 0), 0.07, iron);
            model.beam(turned(arch[i], 0.13), turned(point, 0.13), 0.05, iron);
        });
    }

    model.box([0.46, 0.2, 0.46], deck, { at: [0, 8.55, 0] });
    model.lathe([[0.2, 8.65], [0.2, 8.82], [0.08, 9.0], [0.04, 9.1], [0.025, 10], [0, 10]], iron, {}, 12);
    model.ball(0.07, LAMP, { at: [0, 9.1, 0] }, 10);
    return model.build();
}

function tokyoTower() {
    const model = createModel();
    const orange = GOLD;
    const white = IVORY;
    addBase(model, 2.15);
    // Alternating bands, as aviation rules require
    const look = height => (Math.floor(height / 0.95) % 2 ? white : orange);
    const half = table([[0, 1.42], [1.2, 1.0], [2.4, 0.72], [4.3, 0.46], [7.4, 0.2], [8.6, 0.08]]);
    const leg = table([[0, 0.42], [2.4, 0.3]]);

    addLegs(model, { heights: [0, 0.5, 1, 1.45, 1.9, 2.4], half, leg, thickness: 0.09, look });
    addMast(model, { heights: steps(2.4, 4.3, 5), half, thickness: 0.09, look });
    addMast(model, { heights: steps(5, 7.4, 8), half, thickness: 0.08, look });
    addMast(model, { heights: steps(7.8, 8.6, 3), half, thickness: 0.055, look });

    // Foot building, main deck and top deck
    model.box([1.7, 0.5, 1.7], SHADE, { at: [0, 0.25, 0] });
    model.box([1.72, 0.09, 1.72], LAMP, { at: [0, 0.34, 0] });
    model.box([1.1, 0.7, 1.1], white, { at: [0, 4.65, 0] });
    [4.5, 4.82].forEach(y => model.box([1.13, 0.13, 1.13], BRONZE, { at: [0, y, 0] }));
    model.box([1.2, 0.05, 1.2], orange, { at: [0, 5.02, 0] });
    model.lathe([[0.2, 7.3], [0.36, 7.45], [0.36, 7.7], [0.2, 7.85]], white, {}, 20);
    model.tube(0.37, 0.37, 0.1, BRONZE, { at: [0, 7.58, 0] });
    [[8.6, 9.1, orange], [9.1, 9.55, white], [9.55, 10, orange]].forEach(([from, to, paint]) =>
        model.tube(0.045, 0.055, to - from, paint, { at: [0, (from + to) / 2, 0] }, 8));
    model.ball(0.08, LAMP, { at: [0, 10, 0] }, 10);
    return model.build();
}

function empireState() {
    const model = createModel();
    const stone = IVORY;
    const glass = BRONZE;
    const steel = GOLD;
    const lights = LAMP;
    addBase(model, 2.15);

    /** A block with limestone piers in front of dark window strips. */
    const tier = (width, depth, from, to, piers) => {
        const y = (from + to) / 2;
        const height = to - from;
        model.box([width - 0.08, height, depth - 0.08], glass, { at: [0, y, 0] });
        const face = (length, offset, alongX) => {
            const count = Math.max(2, Math.round(piers * length / width));
            for (let i = 0; i <= count; i++) {
                const p = -length / 2 + length * i / count;
                const edge = i === 0 || i === count;
                const size = edge ? 0.2 : length / count * 0.46;
                const spot = edge ? p - Math.sign(p) * 0.1 : p;
                [offset, -offset].forEach(o => model.box(
                    alongX ? [size, height, 0.09] : [0.09, height, size],
                    stone, { at: alongX ? [spot, y, o] : [o, y, spot] }
                ));
            }
        };
        face(width, depth / 2 - 0.045, true);
        face(depth, width / 2 - 0.045, false);
        model.box([width, 0.08, depth], stone, { at: [0, to, 0] });
    };

    tier(3.1, 1.9, 0, 0.55, 18);
    tier(2.55, 1.65, 0.55, 1.9, 15);
    tier(2.2, 1.45, 1.9, 2.5, 13);
    tier(1.75, 1.3, 2.5, 6.7, 11);
    tier(1.45, 1.1, 6.7, 7.3, 9);
    tier(1.1, 0.88, 7.3, 7.7, 7);

    // Floodlit crown and the old airship mast
    model.box([0.72, 0.22, 0.72], lights, { at: [0, 7.82, 0] });
    model.tube(0.25, 0.29, 0.85, steel, { at: [0, 8.3, 0] }, 16);
    [0, 1, 2, 3].forEach(i => model.box([0.09, 0.8, 0.68], steel, { at: [0, 8.25, 0], turn: [0, i * Math.PI / 4, 0] }));
    model.lathe([[0.31, 8.7], [0.31, 8.8], [0.2, 8.95], [0.06, 9.08]], steel, {}, 20);
    model.tube(0.26, 0.26, 0.09, lights, { at: [0, 8.68, 0] }, 20);
    model.tube(0.02, 0.05, 1, steel, { at: [0, 9.5, 0] }, 8);
    model.ball(0.07, LAMP, { at: [0, 10, 0] }, 10);
    return model.build();
}

function giantPanda() {
    const model = createModel();
    const white = IVORY;
    const black = BRONZE;
    const pad = SHADE;
    const bamboo = GOLD;
    const leaf = GOLD;
    addBase(model, 3.4);

    // Sitting body, with the black band over the shoulders
    model.ball(1, white, { at: [0, 2.35, 0], scale: [2.35, 2.5, 2.05] }, 40);
    model.ball(1, black, { at: [0, 3.78, -0.03], scale: [1.98, 1.0, 1.76] }, 40);

    // Legs stretched out towards the viewer
    [-1, 1].forEach(side => {
        model.ball(1, black, { at: [side * 1.62, 0.92, 1.35], turn: [0, side * 0.35, 0], scale: [0.88, 0.86, 1.6] });
        model.ball(1, black, { at: [side * 2.08, 1.12, 2.62], turn: [-0.15, side * 0.35, 0], scale: [0.8, 0.98, 0.42] });
        model.ball(1, pad, { at: [side * 2.17, 1.0, 2.88], turn: [-0.15, side * 0.35, 0], scale: [0.42, 0.42, 0.2] }, 16);
        [-0.42, 0, 0.42].forEach(x => model.ball(1, pad, {
            at: [side * 2.17 + x, 1.62 - Math.abs(x) * 0.35, 2.86 - side * x * 0.35], scale: [0.15, 0.17, 0.13]
        }, 12));
    });

    // Head
    model.ball(1, white, { at: [0, 5.75, 0.35], scale: [1.95, 1.68, 1.62] }, 40);
    model.ball(1, white, { at: [0, 5.28, 1.62], scale: [0.82, 0.6, 0.62] });
    [-1, 1].forEach(side => {
        model.ball(1, white, { at: [side * 1.05, 5.2, 0.95], scale: [0.85, 0.75, 0.8] });
        model.ball(1, black, { at: [side * 1.42, 7.12, 0.1], scale: [0.66, 0.66, 0.38] });
        model.ball(1, black, { at: [side * 0.8, 5.92, 1.63], turn: [-0.1, side * 0.45, side * 0.6], scale: [0.36, 0.52, 0.22] });
        model.ball(0.15, { color: '#0a0a0c', shine: 0.9 }, { at: [side * 0.76, 5.98, 1.83] }, 14);
        model.ball(0.045, { color: '#ffffff', glow: 0.8 }, { at: [side * 0.76 - 0.05, 6.05, 1.97] }, 8);
    });
    model.ball(1, BRONZE, { at: [0, 5.52, 2.2], scale: [0.27, 0.18, 0.15] }, 16);

    // Arms holding a stem of bamboo
    const arm = (side, elbow, hand) => {
        const limb = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(side * 1.6, 3.95, 0.4), new THREE.Vector3(...elbow), new THREE.Vector3(...hand)
        ), 20, 0.58, 18);
        model.add(limb, black);
        model.ball(0.62, black, { at: hand });
    };
    arm(1, [2.7, 2.7, 1.6], [0.95, 3.45, 2.25]);
    arm(-1, [-2.7, 2.2, 1.6], [-0.7, 2.65, 2.35]);
    model.beam([-1.6, 1.85, 2.75], [1.95, 4.65, 2.6], 0.24, bamboo);
    [0.25, 0.5, 0.75].forEach(k => model.ball(0.17, leaf, {
        at: [lerp(-1.6, 1.95, k), lerp(1.85, 4.65, k), lerp(2.75, 2.6, k)]
    }, 10));
    [[0.2, 0.9], [0.75, 0.2], [1.3, -0.5], [-0.35, 1.3]].forEach(([tilt, twist]) => model.ball(1, leaf, {
        at: [1.95 + Math.sin(tilt) * 0.62, 4.65 + Math.cos(tilt) * 0.62, 2.6 + twist * 0.2],
        turn: [0, twist, -tilt], scale: [0.17, 0.72, 0.05]
    }, 12));
    return model.build();
}

/** A flagpole on a small cairn. */
function addFlagpole(model) {
    addBase(model, 1.7);
    [[0, 0.32, 0, 0.95], [0.85, 0.2, 0.35, 0.6], [-0.75, 0.22, 0.45, 0.62], [-0.35, 0.2, -0.75, 0.62],
        [0.55, 0.2, -0.65, 0.55], [0.1, 0.18, 0.95, 0.48], [0.12, 0.72, 0.08, 0.5]].forEach(([x, y, z, size], i) =>
        model.add(new THREE.IcosahedronGeometry(size, 0), i % 3 ? SHADE : IVORY,
            { at: [x, y, z], turn: [i, i * 2.1, i * 0.7], scale: [1, 0.7, 1] }));
    model.tube(0.075, 0.1, 8.6, GOLD, { at: [0, 4.3, 0] }, 14);
    model.ball(0.2, LAMP, { at: [0, 8.7, 0] }, 16);
}

/** For places without a model of their own: a flag in the colour of the place. */
function travelFlag(color) {
    const model = createModel();
    // The tag colour, softened towards ivory
    const tint = `#${new THREE.Color(color).lerp(new THREE.Color(IVORY.color), 0.45).getHexString()}`;
    addFlagpole(model);

    const cloth = (width, from, to, look) =>
        model.add(new THREE.PlaneGeometry(width, 2.7, 28, 1), { flutter: 1, ...look }, { at: [(from + to) / 2, 7.05, 0] });
    cloth(0.45, 0.06, 0.51, IVORY);
    cloth(3.75, 0.51, 4.26, { color: tint });
    return model.build();
}

function flagpole() {
    const model = createModel();
    addFlagpole(model);
    return model.build();
}

/** The cloth for `flagpole`, to be printed with a national flag. */
function flagCloth() {
    const sheet = () => new THREE.PlaneGeometry(3.9, 2.925, 32, 1);
    const model = createModel();
    model.add(sheet(), { color: '#ffffff', flutter: 1 }, { at: [2.02, 6.95, 0] });
    const cloth = model.build();
    cloth.setAttribute('uv', sheet().toNonIndexed().attributes.uv);
    return cloth;
}

/**
 * Landmarks are matched by position, not by name, so they work however the place is
 * spelled. `reach` is how far from the centre a memory may be, in km.
 * `yaw` turns the model to its best side, `size` evens out how large they look,
 * `shadow` is how wide its shadow is at the foot and at the tip.
 */
export const LANDMARKS = [
    { id: 'eiffel-tower', lat: 48.8566, lng: 2.3522, reach: 40, yaw: 0.42, size: 1.08, shadow: [1.9, 0.25], build: eiffelTower },
    { id: 'tokyo-tower', lat: 35.6762, lng: 139.6503, reach: 45, yaw: 0.5, size: 1.08, shadow: [1.5, 0.25], build: tokyoTower },
    { id: 'empire-state', lat: 40.7128, lng: -74.006, reach: 40, yaw: 0.5, size: 1.05, shadow: [1.6, 0.4], build: empireState },
    { id: 'giant-panda', lat: 30.5728, lng: 104.0668, reach: 75, yaw: -0.18, size: 0.9, shadow: [2.9, 1.7], build: giantPanda }
];

export const TRAVEL_FLAG = { id: 'travel-flag', yaw: 0.25, size: 0.82, shadow: [1.1, 0.5], build: travelFlag };

/** The flag of the country the place is in. Its cloth is a mesh of its own, as it shows a picture. */
export const COUNTRY_FLAG = { ...TRAVEL_FLAG, id: 'country-flag', build: flagpole, buildCloth: flagCloth };

const EARTH_KM = 6371;
const RAD = Math.PI / 180;

function distanceKm(a, b) {
    const h = Math.sin((b.lat - a.lat) * RAD / 2) ** 2
        + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((b.lng - a.lng) * RAD / 2) ** 2;
    return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The landmark a place gets by itself: the one of its city, or a flag. */
export function ownLandmark(place) {
    return (place && LANDMARKS.find(landmark => distanceKm(landmark, place) <= landmark.reach)) || TRAVEL_FLAG;
}

/** What can be chosen instead, for any place. Memories store the `id` as `landmark`, so ids must not change. */
export const CHOICES = [COUNTRY_FLAG, TRAVEL_FLAG, ...COMMON_LANDMARKS];

export function landmarkFor(place) {
    return CHOICES.find(landmark => landmark.id === place.landmark) || ownLandmark(place);
}
