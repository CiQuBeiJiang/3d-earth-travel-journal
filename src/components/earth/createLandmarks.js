import * as THREE from 'three';
import { createModelMaterial } from './modelKit';
import { flagCodeAt, loadFlag } from './flags';
import { COUNTRY_FLAG, landmarkFor, TRAVEL_FLAG } from './landmarkModels';

const RAD = Math.PI / 180;
const VIEW_TILT = 34; // degrees between the camera and the place, so models are seen from the side
const MAX_CAMERA_LATITUDE = 80;
const MODEL_SCALE = 0.0185; // globe radii per model unit; models are about 10 units tall
const BURIED = 12; // model units below ground before it rises
const RISE_DELAY = 0.75; // seconds; the camera is most of the way there by then
const RISE_TIME = 1.5;
const SINK_TIME = 0.6;

/**
 * Where the camera should hover to see the model at a place from the side.
 * `lift` is how far above the screen centre the place then appears, as a share of
 * half the screen height.
 */
export function landmarkView(place, altitude, halfFov) {
    const lat = Math.max(-MAX_CAMERA_LATITUDE, place.lat - VIEW_TILT);
    const tilt = (place.lat - lat) * RAD;
    const lift = Math.sin(tilt) / (1 + altitude - Math.cos(tilt)) / Math.tan(halfFov);
    return { pointOfView: { lat, lng: place.lng, altitude }, lift };
}

// A soft streak on the ground, wide at the foot of the model and thinner towards its tip
const shadowVertex = /* glsl */`
varying vec2 vGround;
void main() {
  vGround = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const shadowFragment = /* glsl */`
uniform vec2 tip;
uniform vec2 widths;
uniform float strength;
varying vec2 vGround;
void main() {
  float along = clamp(dot(vGround, tip) / max(dot(tip, tip), 1e-4), 0.0, 1.0);
  float width = mix(widths.x, widths.y, along);
  float away = length(vGround - tip * along);
  float dark = 1.0 - smoothstep(width * 0.55, width * 1.35 + 0.3 * along, away);
  gl_FragColor = vec4(0.0, 0.004, 0.012, dark * strength * (1.0 - 0.6 * along));
}
`;
const SHADOW_REACH = 14; // model units

const easeOut = k => 1 - (1 - k) ** 3;

/** Small models that rise out of the globe at the opened place and sink again afterwards. */
export function createLandmarks({ radius, sunInView }) {
    const group = new THREE.Group();
    const sunDirection = new THREE.Vector3(0, 0, 1);
    const time = { value: 0 };
    const light = { sunDirection, planetRadius: radius, time, fill: 1.6 };
    const material = createModelMaterial(light);
    const shadowPlane = new THREE.PlaneGeometry(SHADOW_REACH * 2, SHADOW_REACH * 2);
    const standing = new Map(); // place key -> landmark on the globe
    let focused = null;

    const keyOf = (place, color) => `${place.id}|${place.lat}|${place.lng}|${place.landmark}|${color}`;

    const raise = (place, color, scale) => {
        const landmark = landmarkFor(place);

        // Local axes at the place: x east, y up, z south (towards the camera)
        const site = new THREE.Group();
        const phi = place.lat * RAD;
        const theta = (90 - place.lng) * RAD;
        const up = new THREE.Vector3(Math.cos(phi) * Math.cos(theta), Math.sin(phi), Math.cos(phi) * Math.sin(theta));
        const east = new THREE.Vector3(Math.sin(theta), 0, -Math.cos(theta));
        const south = new THREE.Vector3().crossVectors(east, up);
        site.matrixAutoUpdate = false;
        site.matrix.makeBasis(east, up, south);
        site.matrix.scale(new THREE.Vector3().setScalar(radius * MODEL_SCALE * landmark.size * scale));
        site.matrix.setPosition(up.clone().multiplyScalar(radius * 1.001));

        const model = new THREE.Mesh(landmark.build(color), material);
        model.rotation.y = landmark.yaw;
        model.raycast = () => {}; // the globe below stays clickable
        site.add(model);

        const shadow = new THREE.Mesh(shadowPlane, new THREE.ShaderMaterial({
            uniforms: {
                tip: { value: new THREE.Vector2() },
                widths: { value: new THREE.Vector2(...landmark.shadow) },
                strength: { value: 0 }
            },
            vertexShader: shadowVertex,
            fragmentShader: shadowFragment,
            transparent: true,
            depthWrite: false
        }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.3; // clear of the curve of the globe
        shadow.renderOrder = 2; // over the clouds
        shadow.raycast = () => {};
        site.add(shadow);
        group.add(site);
        const item = { site, model, shadow, cloth: null, east, south, up, progress: 0, wait: RISE_DELAY };
        if (landmark === COUNTRY_FLAG) hoist(item, place, color);
        return item;
    };

    /** Puts the flag of the country on its pole, or the ordinary flag when there is none to show. */
    const hoist = async (item, place, color) => {
        item.isWaiting = true;
        let picture = null;
        try {
            const code = await flagCodeAt(place);
            picture = code && await loadFlag(code);
        } catch (error) {
            console.error('Failed to load the flag:', error);
        }
        item.isWaiting = false;
        if (!item.site.parent) { // closed again meanwhile
            picture?.dispose();
        } else if (picture) {
            item.cloth = new THREE.Mesh(COUNTRY_FLAG.buildCloth(), createModelMaterial({ ...light, picture }));
            item.cloth.raycast = () => {};
            item.model.add(item.cloth);
        } else {
            item.model.geometry.dispose();
            item.model.geometry = TRAVEL_FLAG.build(color);
        }
    };

    const remove = (key, item) => {
        item.site.removeFromParent();
        item.model.geometry.dispose();
        if (item.cloth) {
            item.cloth.material.uniforms.picture.value.dispose();
            item.cloth.material.dispose();
            item.cloth.geometry.dispose();
        }
        item.shadow.material.dispose();
        standing.delete(key);
    };

    /** Pass null to clear. `color` is used by the flag shown where there is no landmark. */
    function setFocused(place, color, scale = 1) {
        focused = place && keyOf(place, color);
        if (place && !standing.has(focused)) standing.set(focused, raise(place, color, scale));
    }

    let last = null;
    function update(camera, seconds) {
        const elapsed = last === null ? 0 : Math.min(0.1, seconds - last);
        last = seconds;
        time.value = seconds;
        sunDirection.copy(sunInView).transformDirection(camera.matrixWorld);

        standing.forEach((item, key) => {
            if (key === focused) {
                item.wait -= elapsed;
                if (item.wait <= 0 && !item.isWaiting) item.progress = Math.min(1, item.progress + elapsed / RISE_TIME);
            } else {
                item.progress -= elapsed / SINK_TIME;
                if (item.progress <= 0) return remove(key, item);
            }
            item.model.position.y = -BURIED * (1 - easeOut(item.progress));
            item.site.visible = item.progress > 0;

            const { tip, strength } = item.shadow.material.uniforms;
            const risen = easeOut(item.progress);
            const sunHeight = sunDirection.dot(item.up);
            const length = -Math.min(1.1, 1 / Math.max(sunHeight, 0.1)) * 9 * risen;
            // The plane is seen from above, so its second axis points north
            tip.value.set(sunDirection.dot(item.east) * length, -sunDirection.dot(item.south) * length);
            strength.value = 0.62 * risen * THREE.MathUtils.smoothstep(sunHeight, 0, 0.25);
        });
        // Runs after the scene has settled its matrices for this frame
        group.updateMatrixWorld(true);
    }

    function dispose() {
        standing.forEach((item, key) => remove(key, item));
        material.dispose();
        shadowPlane.dispose();
        group.removeFromParent();
    }

    return { group, setFocused, update, dispose };
}
