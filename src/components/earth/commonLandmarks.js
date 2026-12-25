import * as THREE from 'three';
import { addBase, BRONZE, GOLD, IVORY, LAMP, lerp, SHADE } from './landmarkParts';
import { createModel } from './modelKit';

/*
 * Landmarks for any place, chosen by hand: they stand for a kind of place, not for one building.
 * Same rules as the others: on y = 0, facing +Z, about 10 units tall.
 */

const SNOW = { color: '#f1e8d6', shine: 0.05 };
const FULL = Math.PI * 2;

/** Loose triangles, each a list of three points, with flat faces. */
function facets(triangles) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3));
    geometry.computeVertexNormals();
    return geometry;
}

function snowMountain() {
    const model = createModel();
    addBase(model, 3.7);
    // [x, z, height, width, turn of its ridges]
    const peaks = [[-0.35, -0.3, 9.3, 3.7, 0.4], [1.6, 0.35, 5.6, 2.3, 1.7], [-1.9, 0.7, 4.0, 2.0, 2.6], [0.35, 1.7, 2.6, 1.9, 0.9]];
    // Runs out before the rim of the base
    const heightAt = (x, z) => THREE.MathUtils.smoothstep(3.6 - Math.hypot(x, z), 0, 1.3) * Math.max(0, ...peaks.map(([px, pz, height, width, turn]) => {
        const angle = Math.atan2(z - pz, x - px);
        const ridges = 1 + 0.17 * Math.cos(5 * angle + turn) + 0.07 * Math.cos(11 * angle + turn * 3);
        const away = Math.hypot(x - px, z - pz) / width * ridges;
        return height * Math.max(0, 1 - away) ** 1.5;
    }));
    const COUNT = 46;
    const REACH = 3.75;
    const point = (i, k) => {
        const x = (i / COUNT * 2 - 1) * REACH;
        const z = (k / COUNT * 2 - 1) * REACH;
        // Uneven spacing keeps the grid from showing
        const px = x + 0.045 * Math.sin(i * 12.9 + k * 78.2);
        const pz = z + 0.045 * Math.sin(i * 39.3 + k * 11.1);
        return [px, heightAt(px, pz), pz];
    };
    const [snow, light, dark] = [[], [], []];
    for (let i = 0; i < COUNT; i++) {
        for (let k = 0; k < COUNT; k++) {
            const [a, b, c, d] = [point(i, k), point(i, k + 1), point(i + 1, k + 1), point(i + 1, k)];
            ((i + k) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).forEach(triangle => {
                if (triangle.every(([, y]) => y <= 0)) return;
                const [x, y, z] = [0, 1, 2].map(axis => triangle.reduce((sum, corner) => sum + corner[axis], 0) / 3);
                const snowLine = 3.5 + 0.75 * Math.sin(x * 5.3 + z * 2.1) + 0.5 * Math.sin(z * 7.7 - x * 3.1);
                (y > snowLine ? snow : Math.sin(x * 3.7 + y * 2.3) > 0.1 ? light : dark).push(triangle);
            });
        }
    }
    model.add(facets(snow), SNOW);
    model.add(facets(light), IVORY);
    model.add(facets(dark), SHADE);
    // A flag for whoever made it to the top
    const top = heightAt(-0.35, -0.3);
    model.tube(0.03, 0.03, 1, GOLD, { at: [-0.35, top + 0.4, -0.3] }, 8);
    model.add(facets([[[-0.35, top + 0.88, -0.3], [-0.35, top + 0.48, -0.3], [0.35, top + 0.68, -0.3]]]), GOLD);
    return model.build();
}

function palmIsland() {
    const model = createModel();
    addBase(model, 3.7);
    model.lathe([[3.7, 0.06], [3.35, 0.1], [2.7, 0.42], [1.8, 0.8], [0.9, 1.0], [0, 1.06]], IVORY, {}, 56);

    const palm = ([x, z], [topX, topZ], height, turn, size) => {
        const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(x, 0.6, z),
            new THREE.Vector3(lerp(x, topX, 0.15), height * 0.62, lerp(z, topZ, 0.15)),
            new THREE.Vector3(topX, height, topZ)
        );
        const RINGS = 17;
        for (let i = 0; i < RINGS; i++) {
            const from = curve.getPoint(i / RINGS);
            const along = curve.getPoint((i + 1) / RINGS).sub(from);
            const { x: tx, y: ty, z: tz } = new THREE.Euler().setFromQuaternion(
                new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize())
            );
            const width = lerp(0.3, 0.17, i / RINGS) * size;
            model.tube(width * 1.18, width * 0.92, along.length() * 1.04, i % 2 ? SHADE : IVORY,
                { at: from.addScaledVector(along, 0.5).toArray(), turn: [tx, ty, tz] }, 14);
        }

        const LEAVES = 10;
        const leaflets = [];
        for (let leaf = 0; leaf < LEAVES; leaf++) {
            const angle = turn + leaf / LEAVES * FULL;
            const reach = (leaf % 2 ? 2.35 : 2.75) * size;
            const rise = (leaf % 2 ? 1.15 : 0.55) * size;
            const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
            const rib = k => [topX + dx * reach * k, height + rise * Math.sin(k * 2.2) - 2.1 * size * k ** 2.4, topZ + dz * reach * k];
            const STEPS = 13;
            for (let i = 1; i <= STEPS; i++) {
                const from = rib((i - 1) / STEPS);
                const to = rib(i / STEPS);
                const length = 0.72 * size * Math.sin(Math.PI * (0.12 + 0.86 * i / STEPS)) ** 0.7;
                const tip = rib(Math.min(1.12, (i + 1.6) / STEPS));
                [-1, 1].forEach(side => leaflets.push([from, to,
                    [tip[0] - dz * length * side, tip[1] - length * 0.42, tip[2] + dx * length * side]]));
            }
        }
        model.add(facets(leaflets), GOLD);
        [0.3, 2.4, 4.5].forEach(angle => model.ball(0.23 * size, BRONZE,
            { at: [topX + Math.cos(angle) * 0.27 * size, height - 0.22 * size, topZ + Math.sin(angle) * 0.27 * size] }, 14));
    };
    palm([-0.5, -0.5], [0.75, -0.35], 8.9, 0.2, 1.12);
    palm([-0.9, -0.2], [-1.9, 0.35], 6.2, 0.5, 0.86);

    // A parasol with a lounger in its shade
    const lean = 0.16;
    model.tube(0.045, 0.045, 2.5, GOLD, { at: [1.55, 1.75, 1.35], turn: [0, 0, -lean] }, 8);
    for (let i = 0; i < 8; i++) {
        const cloth = new THREE.ConeGeometry(1.25, 0.6, 3, 1, true, i / 8 * FULL, FULL / 8);
        model.add(cloth, i % 2 ? SNOW : GOLD, { at: [1.76, 2.85, 1.35], turn: [0, 0, -lean] });
    }
    model.box([0.62, 0.09, 1.25], SNOW, { at: [0.7, 1.02, 2.0], turn: [0.16, 0.35, 0] });
    model.box([0.62, 0.09, 0.75], SNOW, { at: [0.42, 1.36, 1.2], turn: [0.85, 0.35, 0] });
    return model.build();
}

function lighthouse() {
    const model = createModel();
    addBase(model, 2.9);
    // Rocks
    [[0, 0.3, 0, 2.0], [1.5, 0.25, 0.7, 0.95], [-1.5, 0.25, 0.6, 1.05], [0.5, 0.2, 1.75, 0.8], [-0.7, 0.2, 1.65, 0.75],
        [-1.2, 0.3, -1.2, 1.05], [1.2, 0.3, -1.2, 1.0], [2.15, 0.1, -0.2, 0.5], [-2.2, 0.1, -0.35, 0.5]].forEach(([x, y, z, size], i) =>
        model.add(new THREE.IcosahedronGeometry(size, 0), i % 3 === 1 ? IVORY : SHADE, { at: [x, y, z], turn: [i, i * 2.1, i * 0.7], scale: [1, 0.62, 1] }));

    // Tower: flared foot, then bands
    const width = y => 0.78 + 0.62 * (1 - (y - 1) / 6) ** 1.7;
    const BANDS = 7;
    for (let band = 0; band < BANDS; band++) {
        const [from, to] = [1, 2].map(end => 1 + 6 * (band + end - 1) / BANDS);
        const profile = Array.from({ length: 5 }, (_, i) => lerp(from, to, i / 4)).map(y => [width(y), y]);
        model.lathe(profile, band % 2 ? GOLD : SNOW, {}, 48);
    }
    [[2.35, 0], [4.05, 0.5], [5.75, 0]].forEach(([y, turn]) => {
        const out = width(y) - 0.02;
        model.box([0.36, 0.58, 0.1], BRONZE, { at: [Math.sin(turn) * out, y, Math.cos(turn) * out], turn: [0, turn, 0] });
        model.box([0.2, 0.38, 0.12], LAMP, { at: [Math.sin(turn) * out, y, Math.cos(turn) * out], turn: [0, turn, 0] });
    });

    // Gallery with a railing, lantern and dome
    model.lathe([[0.75, 6.85], [1.22, 7.1], [1.22, 7.22], [0, 7.22]], BRONZE, {}, 48);
    for (let i = 0; i < 16; i++) {
        const angle = i / 16 * FULL;
        model.tube(0.028, 0.028, 0.5, GOLD, { at: [Math.cos(angle) * 1.15, 7.45, Math.sin(angle) * 1.15] }, 6);
    }
    [7.5, 7.7].forEach(y => model.add(new THREE.TorusGeometry(1.15, 0.032, 6, 48), GOLD, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }));
    model.tube(0.66, 0.66, 0.24, SNOW, { at: [0, 7.33, 0] }, 24);
    model.tube(0.5, 0.5, 1.05, { ...LAMP, glow: 1.3 }, { at: [0, 7.95, 0] }, 24);
    for (let i = 0; i < 8; i++) {
        const angle = i / 8 * FULL;
        model.tube(0.035, 0.035, 1.1, BRONZE, { at: [Math.cos(angle) * 0.6, 7.95, Math.sin(angle) * 0.6] }, 6);
    }
    model.lathe([[0.82, 8.46], [0.8, 8.58], [0.62, 8.92], [0.34, 9.2], [0.1, 9.34], [0.06, 9.5], [0, 9.5]], GOLD, {}, 40);
    model.ball(0.13, GOLD, { at: [0, 9.6, 0] }, 14);
    model.tube(0.02, 0.03, 0.5, GOLD, { at: [0, 9.85, 0] }, 6);
    return model.build();
}

function pagoda() {
    const model = createModel();
    const SIDES = 8;
    const ring = (radius, y, turn = 0) => i => {
        const angle = (i / SIDES) * FULL + Math.PI / SIDES + turn;
        return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
    };
    addBase(model, 2.95);
    const prism = (radius, from, to, look) =>
        model.tube(radius, radius, to - from, look, { at: [0, (from + to) / 2, 0], turn: [0, Math.PI / SIDES, 0] }, SIDES);
    prism(2.4, 0.06, 0.34, SHADE);
    prism(2.1, 0.34, 0.6, IVORY);

    /** A tiled roof that sweeps up towards its corners. */
    const roof = (inner, outer, y, height) => {
        const STEPS = 6;
        const ROWS = 4;
        const triangles = [];
        for (let side = 0; side < SIDES; side++) {
            const point = (step, row) => {
                const across = step / STEPS;
                const out = row / ROWS;
                const radius = lerp(inner, outer, out);
                const corner = Math.abs(across * 2 - 1) ** 3;
                const [a, b] = [ring(radius, 0)(side), ring(radius, 0)(side + 1)];
                const stretch = 1 + 0.07 * corner * out;
                return [lerp(a[0], b[0], across) * stretch, y + height * (1 - out) ** 1.6 + 0.3 * corner * out ** 2, lerp(a[2], b[2], across) * stretch];
            };
            for (let step = 0; step < STEPS; step++) {
                for (let row = 0; row < ROWS; row++) {
                    const [a, b, c, d] = [point(step, row), point(step, row + 1), point(step + 1, row + 1), point(step + 1, row)];
                    triangles.push([a, b, c], [a, c, d]);
                }
                const [a, b] = [point(step, ROWS), point(step + 1, ROWS)];
                const drop = ([px, py, pz]) => [px, py - 0.1, pz];
                triangles.push([a, drop(a), drop(b)], [a, drop(b), b]);
            }
            // Ridge along the corner, ending in a small bell
            for (let row = 0; row < ROWS; row++) model.beam(point(0, row), point(0, row + 1), 0.09, BRONZE);
            const [x, tipY, z] = point(0, ROWS);
            model.ball(0.07, LAMP, { at: [x, tipY - 0.18, z] }, 8);
        }
        model.add(facets(triangles), GOLD);
    };

    let y = 0.6;
    const TIERS = 5;
    for (let tier = 0; tier < TIERS; tier++) {
        const k = tier / (TIERS - 1);
        const wall = lerp(1.55, 0.82, k);
        const tall = lerp(1.24, 0.9, k);
        prism(wall, y, y + tall, IVORY);
        for (let side = 0; side < SIDES; side++) {
            const angle = side / SIDES * FULL;
            const out = wall * Math.cos(Math.PI / SIDES);
            const at = [Math.sin(angle) * out, y + tall * 0.44, Math.cos(angle) * out];
            model.box([wall * 0.36, tall * 0.62, 0.07], BRONZE, { at, turn: [0, angle, 0] });
            if (side % 2 === 0) model.box([wall * 0.2, tall * 0.44, 0.1], LAMP, { at, turn: [0, angle, 0] });
        }
        const isTop = tier === TIERS - 1;
        roof(isTop ? 0.12 : lerp(1.55, 0.82, (tier + 1) / (TIERS - 1)) * 0.98, wall + lerp(0.66, 0.5, k), y + tall, isTop ? 0.95 : 0.42);
        y += tall + (isTop ? 0.9 : 0.36);
    }
    // Spire of stacked rings
    model.tube(0.05, 0.07, 1.6, GOLD, { at: [0, y + 0.75, 0] }, 10);
    [0, 1, 2, 3].forEach(i => model.ball(1, GOLD, { at: [0, y + 0.2 + i * 0.27, 0], scale: [0.24 - i * 0.035, 0.09, 0.24 - i * 0.035] }, 18));
    model.ball(0.12, LAMP, { at: [0, y + 1.6, 0] }, 12);
    return model.build();
}

function castle() {
    const model = createModel();
    addBase(model, 3.6);
    model.lathe([[3.35, 0.06], [3.1, 0.45], [2.75, 0.6], [0, 0.6]], SHADE, {}, 40);

    const teeth = (radius, y, count, look) => {
        for (let i = 0; i < count; i++) {
            const angle = i / count * FULL;
            model.box([radius * FULL / count * 0.55, 0.24, 0.14], look, { at: [Math.sin(angle) * radius, y, Math.cos(angle) * radius], turn: [0, angle, 0] });
        }
    };
    const windowAt = (x, z, radius, y, angle, size = 1) => model.box([0.17 * size, 0.42 * size, 0.08], LAMP,
        { at: [x + Math.sin(angle) * radius, y, z + Math.cos(angle) * radius], turn: [0, angle, 0] });
    /** A round tower: walls, a wider top and a steep roof with a pennant. */
    const tower = (x, z, radius, top, roofHeight, pennant) => {
        model.tube(radius, radius * 1.08, top - 0.5, IVORY, { at: [x, (top + 0.5) / 2, z] }, 28);
        model.lathe([[radius, top - 0.42], [radius * 1.22, top - 0.18], [radius * 1.22, top + 0.06], [0, top + 0.06]], SHADE, { at: [x, 0, z] }, 28);
        model.lathe([[radius * 1.36, top + 0.04], [radius * 0.72, top + roofHeight * 0.42], [radius * 0.3, top + roofHeight * 0.76], [0, top + roofHeight]], GOLD, { at: [x, 0, z] }, 28);
        [-0.5, 0.45].forEach((angle, i) => windowAt(x, z, radius * 1.01, top - 0.95 - i * 0.75, angle));
        if (pennant) {
            const tip = top + roofHeight;
            model.tube(0.025, 0.025, 0.75, GOLD, { at: [x, tip + 0.25, z] }, 6);
            model.add(facets([[[x, tip + 0.6, z], [x, tip + 0.26, z], [x + 0.6, tip + 0.43, z]]]), SNOW);
        }
    };

    // Curtain wall between the corner towers
    const corners = [[2, 1.75], [-2, 1.75], [-2, -1.6], [2, -1.6]];
    corners.forEach(([x, z], i) => {
        const [nx, nz] = corners[(i + 1) % 4];
        const length = Math.hypot(nx - x, nz - z);
        const turn = Math.atan2(-(nz - z), nx - x);
        model.box([length, 1.75, 0.34], IVORY, { at: [(x + nx) / 2, 1.45, (z + nz) / 2], turn: [0, turn, 0] });
        const count = Math.round(length / 0.42);
        for (let k = 0; k < count; k++) {
            const along = (k + 0.5) / count;
            model.box([0.22, 0.26, 0.36], IVORY, { at: [lerp(x, nx, along), 2.44, lerp(z, nz, along)], turn: [0, turn, 0] });
        }
    });
    tower(2, 1.75, 0.55, 3.35, 1.5, false);
    tower(-2, 1.75, 0.55, 3.35, 1.5, false);
    tower(2, -1.6, 0.6, 4.3, 1.7, false);
    tower(-2, -1.6, 0.6, 4.7, 1.8, true);

    // Gatehouse
    model.box([1.35, 2.35, 0.75], IVORY, { at: [0, 1.75, 1.85] });
    [-0.5, 0, 0.5].forEach(x => model.box([0.3, 0.26, 0.77], IVORY, { at: [x, 3.05, 1.85] }));
    model.box([0.66, 0.85, 0.08], BRONZE, { at: [0, 1.02, 2.21] });
    model.tube(0.33, 0.33, 0.08, BRONZE, { at: [0, 1.45, 2.21], turn: [Math.PI / 2, 0, 0] }, 24);
    model.box([0.2, 0.4, 0.08], LAMP, { at: [0, 2.35, 2.22] });

    // The keep and the great towers
    model.box([2.3, 4.3, 1.9], IVORY, { at: [0, 2.7, -0.45] });
    const hall = new THREE.CylinderGeometry(0.02, 1.62, 1.7, 4, 1);
    hall.rotateY(Math.PI / 4);
    model.add(hall, GOLD, { at: [0, 5.7, -0.45], scale: [1.08, 1, 0.92] });
    [-0.62, 0, 0.62].forEach(x => [3.5, 4.25].forEach(y => model.box([0.2, 0.44, 0.08], LAMP, { at: [x, y, 0.51] })));
    tower(-0.95, -0.95, 0.62, 6.9, 2.35, true);
    tower(1.05, -0.7, 0.5, 5.7, 1.9, false);
    model.tube(0.72, 0.72, 0.2, SHADE, { at: [-0.95, 5.35, -0.95] }, 28);
    teeth(0.72, 5.5, 12, IVORY);
    return model.build();
}

function skyline() {
    const model = createModel();
    addBase(model, 3.6);

    /** Windows wrap around as dark bands between floors, with a few rooms lit. */
    const tower = (x, z, width, depth, height, floors, turn = 0) => {
        const place = (px, y, pz) => [x + Math.cos(turn) * px + Math.sin(turn) * pz, y, z - Math.sin(turn) * px + Math.cos(turn) * pz];
        model.box([width * 0.95, height, depth * 0.95], BRONZE, { at: [x, height / 2, z], turn: [0, turn, 0] });
        for (let floor = 0; floor <= floors; floor++) {
            model.box([width, height / floors * 0.42, depth], IVORY, { at: [x, height * floor / floors, z], turn: [0, turn, 0] });
        }
        for (let floor = 0; floor < floors; floor++) {
            const pick = Math.abs(Math.sin(floor * 12.9 + x * 7.7)) * 1.4 - 0.7;
            const y = height * (floor + 0.5) / floors;
            if (floor % 3 !== 1) model.box([width * 0.2, height / floors * 0.5, 0.03], LAMP, { at: place(pick * width * 0.52, y, depth * 0.48), turn: [0, turn, 0] });
            if (floor % 4 !== 2) model.box([0.03, height / floors * 0.5, depth * 0.24], LAMP, { at: place(width * 0.48, y, -pick * depth * 0.45), turn: [0, turn, 0] });
        }
        [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) =>
            model.box([width * 0.13, height, depth * 0.13], IVORY, { at: place(sx * width * 0.45, height / 2, sz * depth * 0.45), turn: [0, turn, 0] }));
    };
    /** Round, with gold fins from bottom to top. */
    const roundTower = (x, z, radius, height) => {
        model.tube(radius * 0.94, radius * 0.94, height, BRONZE, { at: [x, height / 2, z] }, 32);
        for (let i = 0; i < 18; i++) {
            const angle = i / 18 * FULL;
            model.box([0.09, height, 0.12], i % 3 ? IVORY : GOLD, { at: [x + Math.sin(angle) * radius, height / 2, z + Math.cos(angle) * radius], turn: [0, angle, 0] });
        }
        [0.02, 0.34, 0.67, 1].forEach(k => model.tube(radius * 1.05, radius * 1.05, 0.13, GOLD, { at: [x, height * k, z] }, 32));
        model.lathe([[radius * 0.95, height], [radius * 0.7, height + 0.4], [0, height + 0.62]], IVORY, { at: [x, 0, z] }, 32);
    };

    // The tallest narrows step by step up to its mast
    tower(-0.15, -0.65, 1.5, 1.5, 5.4, 17);
    model.box([1.3, 0.12, 1.3], GOLD, { at: [-0.15, 5.52, -0.65] });
    tower(-0.15, -0.65, 1.14, 1.14, 7.3, 23);
    model.box([0.95, 0.12, 0.95], GOLD, { at: [-0.15, 7.42, -0.65] });
    model.box([0.7, 0.75, 0.7], IVORY, { at: [-0.15, 7.75, -0.65] });
    model.box([0.72, 0.12, 0.72], LAMP, { at: [-0.15, 7.95, -0.65] });
    const mast = new THREE.CylinderGeometry(0.05, 0.42, 0.9, 4);
    mast.rotateY(Math.PI / 4);
    model.add(mast, GOLD, { at: [-0.15, 8.55, -0.65] });
    model.tube(0.02, 0.045, 1.2, GOLD, { at: [-0.15, 9.5, -0.65] }, 8);
    model.ball(0.07, LAMP, { at: [-0.15, 10.1, -0.65] }, 10);

    roundTower(1.65, 0.2, 0.72, 5.5);
    tower(-1.95, -0.2, 1.05, 1.05, 4.5, 14, 0.12);
    // Slanted roof
    const wedge = new THREE.CylinderGeometry(0.62, 0.62, 1.05, 3);
    wedge.rotateX(Math.PI / 2);
    model.add(wedge, GOLD, { at: [-1.95, 4.72, -0.2], turn: [0, 0.12, 0], scale: [0.98, 0.62, 1] });
    tower(0.3, 1.35, 1.0, 0.85, 3.1, 10);
    tower(-1.05, 1.6, 0.95, 0.8, 2.1, 7, 0.1);
    tower(1.5, 1.85, 0.85, 0.7, 1.7, 6, -0.2);
    tower(1.35, -1.75, 1.0, 0.9, 3.8, 12);
    tower(-1.5, -1.8, 1.0, 0.95, 3.3, 11);
    // Street trees
    [[-2.3, 1.45], [0.35, 2.55], [-0.4, 2.6], [2.65, 1.05], [-2.95, 0.55], [2.45, -1.1]].forEach(([x, z]) => {
        model.tube(0.04, 0.05, 0.4, SHADE, { at: [x, 0.25, z] }, 6);
        model.ball(0.26, GOLD, { at: [x, 0.62, z] }, 12);
    });
    return model.build();
}

function campsite() {
    const model = createModel();
    addBase(model, 3.7);
    model.lathe([[3.6, 0.06], [3.2, 0.22], [1.8, 0.36], [0, 0.4]], SHADE, {}, 48);

    const pine = (x, z, height, turn) => {
        const width = height * 0.2;
        model.tube(0.09, 0.15, height * 0.25, BRONZE, { at: [x, 0.3 + height * 0.1, z] }, 10);
        const LAYERS = 5;
        for (let layer = 0; layer < LAYERS; layer++) {
            const k = layer / LAYERS;
            const [bottom, top] = [height * (0.16 + k * 0.72), height * (0.16 + k * 0.72 + 0.32 * (1 - k * 0.35))];
            const reach = width * (1 - k * 0.78);
            const POINTS = 9;
            const triangles = [];
            for (let i = 0; i < POINTS * 2; i++) {
                const rim = n => {
                    const angle = turn + layer * 0.4 + n / (POINTS * 2) * FULL;
                    const out = n % 2 ? reach * 0.72 : reach;
                    return [x + Math.sin(angle) * out, 0.3 + bottom + (n % 2 ? 0.16 : 0) * reach, z + Math.cos(angle) * out];
                };
                triangles.push([[x, 0.3 + top, z], rim(i), rim(i + 1)], [[x, 0.3 + bottom + reach * 0.3, z], rim(i + 1), rim(i)]);
            }
            model.add(facets(triangles), layer % 2 ? GOLD : { ...GOLD, color: '#96601f' });
        }
    };
    pine(-1.75, -1.35, 8.6, 0.2);
    pine(1.05, -2.0, 7.0, 0.9);
    pine(2.45, -0.85, 5.0, 1.4);
    pine(-2.75, 0.15, 3.9, 0.6);

    // Ridge tent, its door open towards the viewer
    const [half, ridge, front, back] = [1.4, 2.75, 1.35, -1.25];
    const at = (x, y, z) => [x - 0.1, y + 0.36, z + 0.1];
    const [topFront, topBack] = [at(0, ridge, front + 0.3), at(0, ridge * 0.94, back)];
    const [leftFront, rightFront] = [at(-half, 0, front), at(half, 0, front)];
    const [leftBack, rightBack] = [at(-half, 0, back), at(half, 0, back)];
    model.add(facets([
        [topFront, topBack, leftBack], [topFront, leftBack, leftFront],
        [topFront, rightBack, topBack], [topFront, rightFront, rightBack],
        [topBack, rightBack, leftBack]
    ]), SNOW);
    const door = z => at(0, ridge * 0.93, z);
    model.add(facets([
        [door(front + 0.2), leftFront, at(-0.72, 0, front + 0.02)],
        [door(front + 0.2), at(0.72, 0, front + 0.02), rightFront]
    ]), IVORY);
    model.add(facets([[at(0, ridge * 0.85, front - 0.25), at(-0.95, 0.02, front - 0.25), at(0.95, 0.02, front - 0.25)]]), { ...LAMP, glow: 0.55 });
    [[topFront, leftFront], [topFront, rightFront], [topFront, topBack]].forEach(([from, to]) => model.beam(from, to, 0.085, GOLD));
    [[-half - 0.55, front + 0.5], [half + 0.55, front + 0.5]].forEach(([x, z]) => model.beam(at(0, ridge * 0.97, front + 0.25), at(x, -0.05, z), 0.03, GOLD));

    // Campfire
    const fire = [1.7, 0.36, 2.0];
    for (let i = 0; i < 9; i++) {
        const angle = i / 9 * FULL;
        model.ball(0.13, IVORY, { at: [fire[0] + Math.cos(angle) * 0.52, 0.33, fire[2] + Math.sin(angle) * 0.52] }, 8);
    }
    [0, 1, 2].forEach(i => {
        const angle = i / 3 * Math.PI;
        const [x, z] = [Math.cos(angle) * 0.4, Math.sin(angle) * 0.4];
        model.beam([fire[0] - x, 0.34, fire[2] - z], [fire[0] + x, 0.52, fire[2] + z], 0.13, BRONZE);
    });
    [[0, 0.95, 0.24, '#ffb04a'], [0.15, 0.62, 0.17, '#ff8a2c'], [-0.15, 0.7, 0.16, '#ffd08a']].forEach(([x, height, width, color]) =>
        model.add(new THREE.ConeGeometry(width, height, 7), { color, glow: 1.2 }, { at: [fire[0] + x, 0.45 + height / 2, fire[2] + x * 0.4] }));
    return model.build();
}

function ferrisWheel() {
    const model = createModel();
    addBase(model, 3.3);
    const hub = 5.35;
    const radius = 3.95;
    const CABINS = 14;
    const spot = (angle, out, z) => [Math.sin(angle) * out, hub + Math.cos(angle) * out, z];

    [-0.42, 0.42].forEach(z => {
        model.add(new THREE.TorusGeometry(radius, 0.075, 8, 84), GOLD, { at: [0, hub, z] });
        model.add(new THREE.TorusGeometry(radius * 0.86, 0.045, 6, 84), IVORY, { at: [0, hub, z] });
        for (let i = 0; i < CABINS * 2; i++) {
            const angle = i / (CABINS * 2) * FULL;
            const next = (i + 1) / (CABINS * 2) * FULL;
            model.beam(spot(angle, radius, z), spot(next, radius * 0.86, z), 0.035, IVORY);
            model.beam(spot(angle, radius * 0.86, z), spot(next, radius, z), 0.035, IVORY);
            if (i % 2 === 0) model.beam(spot(angle, 0.3, z * 0.8), spot(angle, radius, z), 0.05, IVORY);
            model.ball(0.075, LAMP, { at: spot(angle + 0.11, radius + 0.03, z * 1.2) }, 8);
        }
    });

    // Cabins hang from the rim
    for (let i = 0; i < CABINS; i++) {
        const angle = i / CABINS * FULL;
        const [x, y] = spot(angle, radius, 0);
        model.beam([x, y, -0.45], [x, y, 0.45], 0.07, GOLD);
        const look = i % 2 ? GOLD : SNOW;
        model.box([0.05, 0.3, 0.05], GOLD, { at: [x, y - 0.14, 0] });
        model.lathe([[0.36, 0], [0.33, 0.08], [0.12, 0.17], [0, 0.18]], look, { at: [x, y - 0.38, 0] }, 16);
        model.tube(0.29, 0.29, 0.24, LAMP, { at: [x, y - 0.5, 0] }, 16);
        model.lathe([[0, -0.32], [0.22, -0.3], [0.34, -0.16], [0.35, 0]], look, { at: [x, y - 0.6, 0] }, 16);
    }

    // Axle, legs and the platform
    model.tube(0.3, 0.3, 1.9, GOLD, { at: [0, hub, 0], turn: [Math.PI / 2, 0, 0] }, 24);
    [-0.97, 0.97].forEach(z => {
        model.tube(0.42, 0.42, 0.1, BRONZE, { at: [0, hub, z], turn: [Math.PI / 2, 0, 0] }, 24);
        model.ball(0.17, LAMP, { at: [0, hub, z * 1.05] }, 14);
        [-1, 1].forEach(side => model.beam([0, hub, z * 0.9], [side * 2.0, 0.2, z * 1.75], 0.21, IVORY));
        model.beam([-1.08, 2.55, z * 1.36], [1.08, 2.55, z * 1.36], 0.12, IVORY);
    });
    model.box([4.7, 0.32, 3.7], SHADE, { at: [0, 0.18, 0] });
    model.box([2.1, 0.3, 1.4], IVORY, { at: [0, 0.45, 0] });
    return model.build();
}

export const COMMON_LANDMARKS = [
    { id: 'snow-mountain', yaw: 0.2, size: 0.9, shadow: [3.0, 0.6], build: snowMountain },
    { id: 'palm-island', yaw: 0.1, size: 0.92, shadow: [2.2, 1.8], build: palmIsland },
    { id: 'campsite', yaw: -0.35, size: 0.92, shadow: [2.8, 0.7], build: campsite },
    { id: 'lighthouse', yaw: 0.2, size: 1.02, shadow: [1.8, 0.6], build: lighthouse },
    { id: 'pagoda', yaw: 0.2, size: 1.02, shadow: [2.2, 0.5], build: pagoda },
    { id: 'castle', yaw: 0.4, size: 0.95, shadow: [2.8, 0.7], build: castle },
    { id: 'skyline', yaw: 0.5, size: 0.95, shadow: [2.8, 0.6], build: skyline },
    { id: 'ferris-wheel', yaw: 0.5, size: 0.98, shadow: [1.6, 2.2], build: ferrisWheel }
];
