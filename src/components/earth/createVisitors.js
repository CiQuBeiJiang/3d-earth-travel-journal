import * as THREE from 'three';
import { createModel, createModelMaterial } from './modelKit';

const METEORS = 3;
const TAU = Math.PI * 2;

/** Orbiters come in two parts: the body faces the Earth while the solar wings turn to the sun. */
function satelliteGeometry() {
    const model = createModel();
    const wings = createModel();
    const foil = { color: '#d79a3c', shine: 0.75 };
    const frame = { color: '#d5dae0', shine: 0.6 };
    const cell = { color: '#1c3c7c', shine: 0.7 };
    const dish = { color: '#eef0f2', shine: 0.25 };

    model.box([1.5, 1.9, 1.5], foil);
    [-0.96, 0.96].forEach(y => model.box([1.6, 0.1, 1.6], frame, { at: [0, y, 0] }));
    // Two solar wings of three panels each
    [-1, 1].forEach(side => {
        wings.beam([side * 0.7, 0, 0], [side * 1.6, 0, 0], 0.12, frame);
        [0, 1, 2].forEach(i => {
            const x = side * (2.6 + i * 2.05);
            wings.box([1.95, 0.07, 2.1], frame, { at: [x, 0, 0] });
            [-0.62, 0, 0.62].forEach(dx => [-0.5, 0.5].forEach(dz =>
                wings.box([0.56, 0.1, 0.92], cell, { at: [x + dx, 0, dz] })));
        });
    });
    // Dish pointing at the Earth
    model.lathe([[0.05, -1.3], [0.55, -1.42], [0.95, -1.68], [1.2, -2.05], [1.14, -2.05], [0.9, -1.75], [0.5, -1.5], [0, -1.4]], dish, {}, 36);
    model.beam([0, -1.3, 0], [0, -2.25, 0], 0.07, frame);
    model.ball(0.14, frame, { at: [0, -2.25, 0] }, 10);
    model.beam([0.4, 0.95, 0.4], [0.4, 2.1, 0.4], 0.06, frame);
    model.ball(0.16, { color: '#ff4030', glow: 4, blink: 0.4 }, { at: [0.4, 2.15, 0.4] }, 10);
    return { body: model.build(), wings: wings.build(), hinge: 0 };
}

function stationGeometry() {
    const model = createModel();
    const wings = createModel();
    const hull = { color: '#e9e7e1', shine: 0.3 };
    const dark = { color: '#8d949c', shine: 0.5 };
    const cell = { color: '#a3632a', shine: 0.7 };
    const along = [Math.PI / 2, 0, 0];

    // Pressurised modules
    model.tube(0.62, 0.62, 5.6, hull, { at: [0, 0, 0], turn: along });
    [-2.8, -0.9, 0.9, 2.8].forEach(z => model.tube(0.68, 0.68, 0.14, dark, { at: [0, 0, z], turn: along }));
    model.tube(0.3, 0.62, 0.5, dark, { at: [0, 0, 3.1], turn: along });
    model.tube(0.5, 0.5, 3.4, hull, { at: [0, 0, 1.6], turn: [0, 0, Math.PI / 2] });
    model.tube(0.45, 0.45, 1.5, hull, { at: [0, -0.9, -1.6] });
    model.ball(0.1, { color: '#ffe0a8', glow: 2.5 }, { at: [0.3, -0.45, 2.2] }, 8);

    // Truss with four pairs of solar arrays and two white radiators
    [[0.2, 0.2], [0.2, -0.2], [-0.2, 0.2], [-0.2, -0.2]].forEach(([y, z]) =>
        model.beam([-7.4, 0.95 + y, z], [7.4, 0.95 + y, z], 0.08, dark));
    for (let x = -7.4; x < 7.3; x += 0.74) {
        [0.2, -0.2].forEach(z => model.beam([x, 0.75, z], [x + 0.74, 1.15, z], 0.05, dark));
    }
    [-6.9, -5, 5, 6.9].forEach(x => [-1, 1].forEach(side => {
        wings.beam([x, 0, 0], [x, 0, side * 4.5], 0.09, dark);
        [-0.42, 0.42].forEach(dx => {
            for (let i = 0; i < 5; i++) wings.box([0.74, 0.05, 0.7], cell, { at: [x + dx, 0, side * (0.95 + i * 0.77)] });
        });
    }));
    [-2.4, 2.4].forEach(x => model.box([0.9, 0.05, 2.6], hull, { at: [x, 0.8, -1.8] }));
    model.ball(0.17, { color: '#ff4030', glow: 4, blink: 0.1 }, { at: [-7.5, 0.95, 0] }, 10);
    model.ball(0.17, { color: '#50ff90', glow: 4, blink: 0.1 }, { at: [7.5, 0.95, 0] }, 10);
    return { body: model.build(), wings: wings.build(), hinge: 0.95 };
}

function ufoGeometry() {
    const model = createModel();
    const hull = { color: '#737c88', shine: 1 };
    const trim = { color: '#39404a', shine: 0.8 };

    model.lathe([
        [0, -0.62], [1.1, -0.6], [1.7, -0.48], [3.2, -0.16], [3.95, 0.02], [4.05, 0.1],
        [3.95, 0.18], [3.1, 0.4], [2.1, 0.68], [1.5, 0.84]
    ], hull, {}, 96);
    model.tube(4.07, 4.07, 0.07, trim, { at: [0, 0.1, 0] }, 96);
    model.tube(1.62, 1.75, 0.14, trim, { at: [0, 0.82, 0] }, 64);
    // Lit cabin under a glass dome
    model.add(new THREE.SphereGeometry(1.45, 48, 18, 0, TAU, 0, Math.PI / 2),
        { color: '#2f7f86', shine: 1, glow: 0.22 }, { at: [0, 0.86, 0], scale: [1, 0.86, 1] });
    // Lights chasing each other round the rim
    for (let i = 0; i < 16; i++) {
        const angle = i / 16 * TAU;
        model.ball(0.17, { color: '#ffc27a', glow: 3.4, blink: 1 + i / 8 },
            { at: [Math.cos(angle) * 3.35, -0.2, Math.sin(angle) * 3.35] }, 10);
        model.beam([Math.cos(angle) * 1.8, 0.79, Math.sin(angle) * 1.8], [Math.cos(angle) * 3.7, 0.27, Math.sin(angle) * 3.7], 0.05, trim);
    }
    model.tube(0.95, 0.85, 0.12, { color: '#9ff3ea', glow: 1.7 }, { at: [0, -0.64, 0] }, 40);
    return model.build();
}

const haloFragment = /* glsl */`
varying vec2 vUv;
uniform float strength;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float glow = pow(max(1.0 - d, 0.0), 2.6);
  gl_FragColor = vec4(vec3(0.42, 0.95, 0.90) * glow * strength, 1.0);
  #include <colorspace_fragment>
}
`;
const haloVertex = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Drawn straight in screen space, behind the globe. x runs from the head to the end of the tail.
const meteorVertex = /* glsl */`
uniform vec2 head;
uniform vec2 heading;
uniform float tail;
uniform float width;
varying vec2 vTrail;
void main() {
  vTrail = vec2(position.x, position.y);
  float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 across = vec2(-heading.y, heading.x);
  vec2 offset = -heading * position.x * tail + across * position.y * width;
  // A little room in front of the head for its glow
  offset += heading * (1.0 - position.x) * width;
  gl_Position = vec4(head + offset * vec2(1.0 / aspect, 1.0), 0.99997, 1.0);
}
`;
const meteorFragment = /* glsl */`
uniform float strength;
uniform float tail;
uniform float width;
varying vec2 vTrail;
void main() {
  float behind = vTrail.x * (tail + width) - width;
  float k = clamp(behind / tail, 0.0, 1.0);
  float across = abs(vTrail.y);
  float thin = mix(0.20, 0.04, k);
  float streak = exp(-pow(across / thin, 2.0)) * pow(1.0 - k, 1.8) * step(0.0, behind);
  float core = exp(-18.0 * (pow(behind / width, 2.0) + across * across));
  vec3 color = mix(vec3(1.0, 0.97, 0.9), vec3(0.45, 0.72, 1.0), smoothstep(0.0, 0.5, k)) * streak * 0.8 + core;
  gl_FragColor = vec4(color * strength, 1.0);
  #include <colorspace_fragment>
}
`;

const smooth = k => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

// One UFO visit: [seconds, x, y, size] in screen coordinates from -1 to 1.
// It drifts in, looks around, slips behind the globe and darts away.
const FLIGHTS = [
    [[0, 1.25, 0.62, 0.7], [4, 0.68, 0.36, 1], [12, 0.72, 0.4, 1], [17, -0.7, 0.24, 0.92], [25, -0.66, 0.2, 0.95], [25.9, -1.5, 0.95, 0.12]],
    [[0, -1.25, 0.1, 0.7], [4, -0.72, 0.02, 1], [12, -0.68, 0.06, 1], [17, 0.62, 0.52, 0.9], [25, 0.66, 0.48, 0.95], [25.9, 0.45, 1.5, 0.12]]
];
const FIRST_VISIT = 5; // seconds after opening
const VISIT_EVERY = 48;

function flightAt(flight, seconds) {
    const next = flight.findIndex(stop => stop[0] > seconds);
    if (next < 1) return null;
    const [from, to] = [flight[next - 1], flight[next]];
    const linear = (seconds - from[0]) / (to[0] - from[0]);
    const k = next === flight.length - 1 ? linear ** 3 : smooth(linear);
    return { x: mix(from[1], to[1], k), y: mix(from[2], to[2], k), size: mix(from[3], to[3], k) };
}

/** Things passing by in space: a satellite and a station in orbit, a UFO, and meteors. */
export function createVisitors({ radius, sunInView }) {
    const group = new THREE.Group();
    const sunDirection = new THREE.Vector3(0, 0, 1);
    const time = { value: 0 };
    const material = createModelMaterial({ sunDirection, planetRadius: radius, time });
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const quiet = object => {
        object.raycast = () => {};
        return object;
    };

    // Orbits are circles tilted by `incline`, starting `offset` radians along
    const orbiters = [
        { parts: satelliteGeometry(), distance: 1.36, period: 75, incline: 0.95, node: 0.6, offset: 0.9, size: 0.013 },
        { parts: stationGeometry(), distance: 1.19, period: 58, incline: -0.55, node: 2.2, offset: 3.6, size: 0.0135 }
    ].map(({ parts, ...orbit }) => {
        const mesh = quiet(new THREE.Mesh(parts.body, material));
        const wings = quiet(new THREE.Mesh(parts.wings, material));
        wings.position.y = parts.hinge;
        mesh.add(wings);
        mesh.matrixAutoUpdate = false;
        const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(orbit.incline, orbit.node, 0, 'YXZ'));
        const pole = new THREE.Vector3(0, 1, 0).applyQuaternion(tilt);
        group.add(mesh);
        return { ...orbit, mesh, wings, tilt, pole };
    });

    const ufo = new THREE.Group();
    const ufoBody = quiet(new THREE.Mesh(ufoGeometry(), material));
    const halo = quiet(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        uniforms: { strength: { value: 0.5 } },
        vertexShader: haloVertex,
        fragmentShader: haloFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    })));
    halo.scale.set(8.5, 4.5, 1);
    halo.position.set(0, -0.9, 0);
    ufo.add(ufoBody, halo);
    ufo.visible = false;
    group.add(ufo);

    const meteorShape = new THREE.PlaneGeometry(1, 2).translate(0.5, 0, 0);
    const meteors = Array.from({ length: METEORS }, () => {
        const mesh = quiet(new THREE.Mesh(meteorShape, new THREE.ShaderMaterial({
            uniforms: {
                head: { value: new THREE.Vector2() },
                heading: { value: new THREE.Vector2() },
                tail: { value: 0.4 },
                width: { value: 0.012 },
                strength: { value: 0 }
            },
            vertexShader: meteorVertex,
            fragmentShader: meteorFragment,
            side: THREE.DoubleSide,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })));
        mesh.frustumCulled = false; // placed in screen space
        mesh.renderOrder = -3;
        mesh.visible = false;
        group.add(mesh);
        return { mesh, start: 0, life: 1, from: new THREE.Vector2(), speed: 1 };
    });

    let startedAt = null;
    let nextMeteor = 2.5;

    const launchMeteor = age => {
        const meteor = meteors.find(item => !item.mesh.visible);
        if (!meteor) return;
        const { heading, tail, width } = meteor.mesh.material.uniforms;
        const side = Math.random() < 0.5 ? -1 : 1;
        const angle = mix(0.35, 0.8, Math.random());
        heading.value.set(-side * Math.cos(angle), -Math.sin(angle));
        meteor.from.set(side * mix(0.15, 1.05, Math.random()), mix(0.55, 1.05, Math.random()));
        meteor.start = age;
        meteor.life = mix(0.8, 1.5, Math.random());
        meteor.speed = mix(0.7, 1.2, Math.random());
        meteor.peak = mix(0.45, 1, Math.random());
        tail.value = mix(0.3, 0.65, Math.random());
        width.value = mix(0.008, 0.014, meteor.peak);
        meteor.mesh.visible = true;
    };

    const updateMeteors = (camera, age) => {
        if (!calm.matches && age > nextMeteor) {
            launchMeteor(age);
            // Now and then two in quick succession
            nextMeteor = age + (Math.random() < 0.2 ? 0.5 : mix(4, 11, Math.random()));
        }
        const aspect = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0];
        meteors.forEach(({ mesh, start, life, from, speed, peak }) => {
            if (!mesh.visible) return;
            const k = (age - start) / life;
            if (k >= 1) {
                mesh.visible = false;
                return;
            }
            const { head, heading, strength } = mesh.material.uniforms;
            const travelled = (age - start) * speed;
            head.value.set(from.x + heading.value.x * travelled / aspect, from.y + heading.value.y * travelled);
            strength.value = peak * smooth(k / 0.2) * (1 - smooth((k - 0.55) / 0.45));
        });
    };

    const position = new THREE.Vector3();
    const sideways = new THREE.Vector3();
    const forwards = new THREE.Vector3();
    const upwards = new THREE.Vector3();
    const updateOrbiters = (camera, age) => {
        orbiters.forEach(({ mesh, wings, tilt, pole, distance, period, offset, size }) => {
            const angle = offset + age / period * TAU;
            position.set(Math.cos(angle), 0, -Math.sin(angle)).applyQuaternion(tilt);
            upwards.copy(position);
            sideways.copy(pole);
            forwards.crossVectors(sideways, upwards);
            wings.rotation.x = Math.atan2(sunDirection.dot(forwards), sunDirection.dot(upwards));
            position.multiplyScalar(radius * distance);
            // Keeps roughly the same size on screen, so nothing looms over an opened place
            const scale = radius * size * THREE.MathUtils.clamp(camera.position.distanceTo(position) / (radius * 2.6), 0.3, 1.7);
            mesh.matrix.makeBasis(sideways, upwards, forwards).scale(forwards.setScalar(scale)).setPosition(position);
            mesh.matrixWorldNeedsUpdate = true;
        });
    };

    const corner = new THREE.Vector3();
    const tilt = new THREE.Quaternion();
    const lean = new THREE.Euler();
    let lastX = null;
    let bank = 0;
    const updateUfo = (camera, age, elapsed) => {
        const since = age - FIRST_VISIT;
        const visit = Math.floor(since / VISIT_EVERY);
        const seconds = since - visit * VISIT_EVERY;
        const spot = since < 0 ? null
            : calm.matches ? { x: 0.7, y: 0.4, size: 1 }
                : flightAt(FLIGHTS[visit % FLIGHTS.length], seconds);
        ufo.visible = spot !== null;
        if (!spot) {
            lastX = null;
            return;
        }

        // Always further away than the globe, so it can pass behind it
        const depth = camera.position.length() + radius * 1.5;
        const aspect = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0];
        const raise = aspect < 1 ? 0.3 : 0; // the globe fills narrow screens, so fly above it
        const bob = calm.matches ? 0 : Math.sin(age * 1.5) * 0.012;
        position.set(spot.x, spot.y + raise + bob, 0.5).applyMatrix4(camera.projectionMatrixInverse);
        position.multiplyScalar(depth / -position.z);
        const halfHeight = depth / camera.projectionMatrix.elements[5];
        const scale = halfHeight * 0.0215 * spot.size * Math.min(1, 0.55 + aspect * 0.4);

        const drift = lastX === null || !elapsed ? 0 : (spot.x - lastX) / elapsed;
        lastX = spot.x;
        bank += (THREE.MathUtils.clamp(-drift * 1.1, -0.5, 0.5) - bank) * (1 - Math.exp(-4 * elapsed));

        corner.copy(position).applyMatrix4(camera.matrixWorld);
        ufo.position.copy(corner);
        ufo.quaternion.copy(camera.quaternion).multiply(tilt.setFromEuler(lean.set(0.3, 0, bank + Math.sin(age * 0.9) * 0.05)));
        ufo.scale.setScalar(scale);
        ufoBody.rotation.y = calm.matches ? 0 : age * 0.5;
        halo.material.uniforms.strength.value = 0.3 + 0.08 * Math.sin(age * 2.3);
    };

    let last = null;
    function update(camera, seconds) {
        startedAt ??= seconds;
        const age = seconds - startedAt;
        const elapsed = last === null ? 0 : Math.min(0.1, seconds - last);
        last = seconds;
        time.value = seconds;
        sunDirection.copy(sunInView).transformDirection(camera.matrixWorld);
        updateOrbiters(camera, age);
        updateUfo(camera, age, elapsed);
        updateMeteors(camera, age);
        // Runs after the scene has settled its matrices for this frame
        group.updateMatrixWorld(true);
    }

    function dispose() {
        orbiters.forEach(({ mesh, wings }) => {
            mesh.geometry.dispose();
            wings.geometry.dispose();
        });
        ufoBody.geometry.dispose();
        halo.geometry.dispose();
        halo.material.dispose();
        meteorShape.dispose();
        meteors.forEach(({ mesh }) => mesh.material.dispose());
        material.dispose();
        group.removeFromParent();
    }

    return { group, update, dispose };
}
