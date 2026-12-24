import * as THREE from 'three';
import { SUN_IN_VIEW } from './createEarth';
import { createRoute } from './createRoute';

const FOV = 50;
const HALF_FOV_TAN = Math.tan(FOV / 2 * Math.PI / 180);
const RADIANS = Math.PI / 180;
const VIEW_STEP = 5; // degrees between the views that are tried
const EDGE = 0.35; // cosine; closer to the rim than this, a place is hard to read
const UP = new THREE.Vector3(0, 1, 0);
const MAX_LOAD_TIME = 8000; // ms to wait for the sharpest textures

const toUnit = ({ lat, lng }) => new THREE.Vector3(
    Math.cos(lat * RADIANS) * Math.sin(lng * RADIANS),
    Math.sin(lat * RADIANS),
    Math.cos(lat * RADIANS) * Math.cos(lng * RADIANS)
);

/** The direction to look from that shows the most places, in daylight and near the middle. */
function bestView(places) {
    if (places.length === 1) return toUnit({ lat: places[0].lat * 0.8, lng: places[0].lng });
    const units = places.map(toUnit);
    let best = null;
    let bestScore = -Infinity;
    for (let lat = -30; lat <= 45; lat += VIEW_STEP) {
        for (let lng = -180; lng < 180; lng += VIEW_STEP) {
            const view = toUnit({ lat, lng });
            const right = new THREE.Vector3().crossVectors(UP, view).normalize();
            const sun = right.clone().multiplyScalar(SUN_IN_VIEW.x)
                .addScaledVector(new THREE.Vector3().crossVectors(view, right), SUN_IN_VIEW.y)
                .addScaledVector(view, SUN_IN_VIEW.z);
            const score = units.reduce((sum, unit) => {
                const facing = unit.dot(view);
                return sum + (facing > EDGE ? 1 + facing + Math.min(0.3, unit.dot(sun)) : 0);
            }, 0);
            if (score > bestScore) {
                best = view;
                bestScore = score;
            }
        }
    }
    return best;
}

/**
 * Takes still pictures of the live globe with a camera of their own. It borrows the renderer and
 * the loaded textures for a moment and gives them back before the browser paints the next frame.
 */
export function createSnapshot({ globe, earth, earthReady, sky, borders }) {
    const radius = globe.getGlobeRadius();

    /**
     * `center` and `size` (the globe's radius) are in picture units, `scale` is pixels per unit.
     * Resolves to { canvas, points, countryCount }; `points` are the places on the visible side.
     */
    return async function takeSnapshot({ places, width, height, scale, center, size, withSky = true, withRoute = false }) {
        await Promise.race([
            Promise.all([earthReady, borders.ready()]),
            new Promise(resolve => { setTimeout(resolve, MAX_LOAD_TIME); })
        ]);

        // Everything below runs in one go, so the page never shows the borrowed state
        const renderer = globe.renderer();
        const oldSize = renderer.getSize(new THREE.Vector2());
        const oldRatio = renderer.getPixelRatio();
        const oldParents = [earth.group, borders.group, sky.group].map(group => [group, group.parent]);

        const scene = new THREE.Scene();
        const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 64), earth.surface);
        ball.rotation.y = -Math.PI / 2; // the same way round as three-globe
        const route = createRoute({ radius });
        scene.add(ball, earth.group, borders.group, route.group);
        if (withSky) scene.add(sky.group);
        if (withRoute) {
            route.setRoute(places);
            route.showAll();
        }

        const distance = radius / Math.sin(Math.atan(size * HALF_FOV_TAN / (height / 2)));
        const camera = new THREE.PerspectiveCamera(FOV, width / height, 1, distance * 10);
        camera.position.copy(bestView(places)).multiplyScalar(distance);
        camera.lookAt(0, 0, 0);
        camera.setViewOffset(width, height, width / 2 - center[0], height / 2 - center[1], width, height);
        camera.updateMatrixWorld();

        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        let countryCount = 0;
        try {
            renderer.setRenderTarget(null);
            renderer.setPixelRatio(scale);
            renderer.setSize(width, height, false);
            const seconds = performance.now() / 1000;
            earth.update(camera, seconds);
            sky.update(camera, seconds);
            sky.setSnapshot(scale);
            borders.withVisited(places, count => {
                countryCount = count;
                renderer.clear();
                renderer.render(scene, camera);
            });
            canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
        } finally {
            sky.setSnapshot(null);
            oldParents.forEach(([group, parent]) => parent.add(group));
            renderer.setPixelRatio(oldRatio);
            renderer.setSize(oldSize.x, oldSize.y, false);
            globe.postProcessingComposer().render();
            route.dispose();
            ball.geometry.dispose();
        }

        const points = places.flatMap(place => {
            const position = toUnit(place).multiplyScalar(radius);
            if (position.dot(camera.position) < radius * radius * 1.02) return []; // behind the rim
            position.project(camera);
            return [{ place, x: (position.x + 1) / 2 * width, y: (1 - position.y) / 2 * height }];
        });
        return { canvas, points, countryCount };
    };
}
