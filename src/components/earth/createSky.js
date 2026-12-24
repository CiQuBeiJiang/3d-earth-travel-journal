import * as THREE from 'three';
import { STAR_CATALOG } from './starCatalog';
import { loadTexture } from './loadTexture';
import {
    milkyWayVertex, milkyWayFragment, starVertex, starFragment, moonVertex, moonFragment
} from './skyShaders';

const FAINT_STARS = 9000;
const BAND_TILT = 0.52; // 银河在画面里的倾斜角（弧度）
const LATITUDE_PARALLAX = 0.35;

// 银经、银纬 -> 单位向量，银心在 -Z（画面正前方）
function direction(l, b) {
    return [-Math.sin(l) * Math.cos(b), Math.sin(b), -Math.cos(l) * Math.cos(b)];
}

// B-V 色指数 -> 近似星色（蓝白 -> 黄 -> 橙红），略微加强饱和度
const COLOR_STOPS = [
    [-0.4, 0.55, 0.70, 1.00], [0.0, 0.78, 0.87, 1.00], [0.4, 1.00, 0.98, 0.95],
    [0.8, 1.00, 0.90, 0.70], [1.4, 1.00, 0.72, 0.45], [2.2, 1.00, 0.55, 0.32]
];
function starColor(bv) {
    const i = Math.max(1, COLOR_STOPS.findIndex(stop => stop[0] >= bv));
    const [from, to] = [COLOR_STOPS[i - 1], COLOR_STOPS[i]];
    const k = Math.min(1, Math.max(0, (bv - from[0]) / (to[0] - from[0])));
    return [1, 2, 3].map(c => from[c] + (to[c] - from[c]) * k);
}

function createStarGeometry() {
    const bytes = Uint8Array.from(atob(STAR_CATALOG), c => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    const positions = [];
    const colors = [];
    const sizes = [];
    const strengths = [];

    // 真实星表：亮星更大、更亮
    for (let i = 0; i < bytes.length; i += 6) {
        const l = view.getUint16(i, true) / 65535 * Math.PI * 2;
        const b = view.getInt16(i + 2, true) / 32767 * Math.PI / 2;
        const magnitude = bytes[i + 4] / 30 - 2;
        const brightness = Math.pow(10, -0.22 * (magnitude - 1.5));
        positions.push(...direction(l, b));
        colors.push(...starColor(bytes[i + 5] / 100 - 0.4));
        sizes.push(2.2 + 3.6 * Math.min(2, brightness));
        strengths.push(Math.min(1, 0.45 + 0.9 * brightness));
    }

    // 肉眼看不见的暗星只补密度，越靠近银道面越多。固定种子，每次打开都一样
    let seed = 7;
    const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    for (let i = 0; i < FAINT_STARS; i++) {
        const nearBand = random() < 0.6;
        const height = (random() * 2 - 1) * (nearBand ? 0.22 * random() : 1);
        positions.push(...direction(random() * Math.PI * 2, Math.asin(height)));
        colors.push(...starColor(random() * 1.3 - 0.2));
        sizes.push(1.5 + random() * 0.9);
        strengths.push(0.18 + 0.55 * random() * random());
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    geometry.setAttribute('strength', new THREE.Float32BufferAttribute(strengths, 1));
    return geometry;
}

// 长度单位是地球半径；数组依次对应竖屏和横屏
const MOON = {
    radius: 0.1,
    period: 180, // 秒
    startAngle: 1.9, // 打开页面时在地球右后方
    width: [1.45, 1.8],
    depth: 1.2,
    tilt: 0.5,
    roll: [-1.05, -0.3]
};

/**
 * 深空背景：银河、恒星和月球。
 * 全部直接在相机坐标系里绘制：转动地球时，天空沿银河的方向滑动，
 * 这样无论看向哪里，画面里始终有银河，不会转到一片空白。
 */
export function createSky({ sunInView, earthRadius }) {
    const skyRotation = { value: new THREE.Matrix3() };
    const time = { value: 0 };
    const group = new THREE.Group();

    const add = (object, order) => {
        object.renderOrder = order;
        object.frustumCulled = false; // 顶点不在世界坐标里，不能按包围球裁剪
        object.raycast = () => {};
        group.add(object);
        return object;
    };

    const milkyWay = add(new THREE.Mesh(
        new THREE.SphereGeometry(1, 64, 32),
        new THREE.ShaderMaterial({
            uniforms: { map: { value: null }, fade: { value: 0 }, skyRotation },
            vertexShader: milkyWayVertex,
            fragmentShader: milkyWayFragment,
            side: THREE.DoubleSide,
            depthTest: false,
            depthWrite: false
        })
    ), -10);

    const stars = add(new THREE.Points(
        createStarGeometry(),
        new THREE.ShaderMaterial({
            uniforms: { skyRotation, time, pixelRatio: { value: 1 } },
            vertexShader: starVertex,
            fragmentShader: starFragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
    ), -5);

    const moon = add(new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
            uniforms: {
                map: { value: null },
                center: { value: new THREE.Vector3() },
                radius: { value: earthRadius * MOON.radius },
                opacity: { value: 1 },
                sunInView: { value: sunInView }
            },
            vertexShader: moonVertex,
            fragmentShader: moonFragment,
            transparent: true,
            depthWrite: false
        })
    ), -4);
    moon.visible = false;

    let disposed = false;
    let loadedAt = null;

    async function load(renderer) {
        stars.material.uniforms.pixelRatio.value = renderer.getPixelRatio();
        const show = (name, options, apply) => loadTexture(name, options)
            .then(texture => (disposed ? texture.dispose() : apply(texture)))
            .catch(error => console.error(`Failed to load ${name}:`, error));
        await Promise.all([
            show('milky-way.jpg', { srgb: true }, texture => {
                milkyWay.material.uniforms.map.value = texture;
                loadedAt = time.value;
            }),
            show('moon-1k.webp', { srgb: true }, texture => {
                moon.material.uniforms.map.value = texture;
                moon.visible = true;
            })
        ]);
    }

    const rotation = new THREE.Matrix4();
    const step = new THREE.Matrix4();

    function update(camera, seconds) {
        time.value = seconds;
        if (loadedAt !== null) {
            milkyWay.material.uniforms.fade.value = Math.min(1, (seconds - loadedAt) / 1.2);
        }
        const { x, y, z } = camera.position;
        const longitude = Math.atan2(x, z);
        const latitude = Math.atan2(y, Math.hypot(x, z));
        rotation.makeRotationX(latitude * LATITUDE_PARALLAX);
        rotation.multiply(step.makeRotationZ(BAND_TILT));
        rotation.multiply(step.makeRotationY(-longitude));
        skyRotation.value.setFromMatrix4(rotation);
        moveMoon(camera, seconds);
    }

    /**
     * 月球绕地球慢慢转，轨道相对镜头固定：从地球前面由左向右经过，再从背后绕回来。
     * 距离和大小按画面需要缩放过，不是真实比例。
     */
    function moveMoon(camera, seconds) {
        const angle = MOON.startAngle + (seconds / MOON.period) * Math.PI * 2;
        const isPortrait = camera.aspect < 1;
        const width = isPortrait ? MOON.width[0] : MOON.width[1];
        const roll = isPortrait ? MOON.roll[0] : MOON.roll[1];
        const along = Math.sin(angle) * width;
        const across = -Math.cos(angle) * MOON.tilt;
        const toward = Math.cos(angle) * MOON.depth;

        const distance = camera.position.length() / earthRadius;
        const { center, opacity } = moon.material.uniforms;
        center.value.set(
            along * Math.cos(roll) - across * Math.sin(roll),
            along * Math.sin(roll) + across * Math.cos(roll),
            toward - distance
        ).multiplyScalar(earthRadius);

        // 在前半圈时画在云层和国界线之上，在后半圈时被地球和大气挡住
        moon.renderOrder = toward > 0 ? 5 : -4;
        // 镜头拉得很近时淡出，避免月球突然占满画面
        opacity.value = THREE.MathUtils.smoothstep(distance - toward, 0.8, 1.2);
    }

    /** For a still picture at `scale` pixels per unit: stars to match, and no moon. `null` goes back. */
    let shown = null;
    function setSnapshot(scale) {
        const { pixelRatio } = stars.material.uniforms;
        if (scale !== null) {
            shown = { pixelRatio: pixelRatio.value, moon: moon.visible };
            pixelRatio.value = scale;
            moon.visible = false;
        } else if (shown) {
            pixelRatio.value = shown.pixelRatio;
            moon.visible = shown.moon;
            shown = null;
        }
    }

    function dispose() {
        disposed = true;
        [milkyWay, stars, moon].forEach(object => {
            object.material.uniforms.map?.value?.dispose();
            object.geometry.dispose();
            object.material.dispose();
        });
        group.removeFromParent();
    }

    return { group, load, update, setSnapshot, dispose };
}
