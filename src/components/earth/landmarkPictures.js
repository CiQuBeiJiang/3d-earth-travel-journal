import * as THREE from 'three';
import { loadFlag } from './flags';
import { createModelMaterial } from './modelKit';

const WIDTH = 200; // px; sharp on dense screens
const HEIGHT = 220;
const pictures = new Map(); // key -> image URL

/**
 * Small pictures of the models themselves, drawn once and kept. Resolves to a Map of landmark id
 * to image URL. `color` is for the plain flag, `flagCode` for the flag of a country.
 */
export async function landmarkPictures(landmarks, { color, flagCode }) {
    const variant = { 'travel-flag': color, 'country-flag': flagCode };
    const keyOf = ({ id }) => `${id}|${variant[id] ?? ''}`;
    const isMissing = landmark => !pictures.has(keyOf(landmark));
    const needsFlag = landmarks.some(landmark => landmark.buildCloth && isMissing(landmark));
    const flag = needsFlag ? await loadFlag(flagCode) : null;

    const missing = landmarks.filter(isMissing); // after the wait, or two calls would draw the same
    if (missing.length) {
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setSize(WIDTH, HEIGHT, false);
        const light = {
            sunDirection: new THREE.Vector3(-0.55, 0.5, 0.67).normalize(),
            planetRadius: 0.001, // no planet in the way of the light
            time: { value: 0 },
            fill: 2.2
        };
        const material = createModelMaterial(light);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(25, WIDTH / HEIGHT, 1, 100);
        camera.position.set(0, 12, 27);
        camera.lookAt(0, 4.4, 0);
        missing.forEach(landmark => {
            const model = new THREE.Mesh(landmark.build(color), material);
            model.rotation.y = landmark.yaw;
            const cloth = landmark.buildCloth && new THREE.Mesh(landmark.buildCloth(), createModelMaterial({ ...light, picture: flag }));
            if (cloth) model.add(cloth);
            scene.add(model);
            renderer.render(scene, camera);
            pictures.set(keyOf(landmark), renderer.domElement.toDataURL('image/png'));
            scene.remove(model);
            model.geometry.dispose();
            cloth?.geometry.dispose();
            cloth?.material.dispose();
        });
        material.dispose();
        renderer.dispose();
        renderer.forceContextLoss(); // browsers allow only a few at a time
    }
    flag?.dispose();
    return new Map(landmarks.map(landmark => [landmark.id, pictures.get(keyOf(landmark))]));
}
