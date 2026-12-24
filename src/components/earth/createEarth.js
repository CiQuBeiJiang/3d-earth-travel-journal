import * as THREE from 'three';
import {
    surfaceVertex, surfaceFragment, cloudFragment, atmosphereVertex, atmosphereFragment
} from './shaders';

const CLOUD_ALTITUDE = 0.006;
const ATMOSPHERE_ALTITUDE = 0.11;
const CLOUD_DRIFT = 0.00045; // 每秒转过的圈数

const textureUrl = name => `${import.meta.env.BASE_URL}textures/${name}`;

function loadTexture(name, { srgb = false, anisotropy = 1 } = {}) {
    return new THREE.TextureLoader().loadAsync(textureUrl(name)).then(async texture => {
        // 先在后台解码，避免替换高清贴图的那一帧卡顿
        await texture.image.decode?.().catch(() => {});
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.anisotropy = anisotropy;
        return texture;
    });
}

/**
 * 创建地表材质、云层和大气层。
 * 先加载约 0.5 MB 的低清贴图，再逐张换成高清。
 */
export function createEarth({ radius = 100 } = {}) {
    const sunDirection = new THREE.Vector3(0, 0, 1);
    // 贴图到位之前的占位：深海蓝、平坦、无灯光无云
    const pixel = (r, g, b) => {
        const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
        t.needsUpdate = true;
        return t;
    };
    const uniforms = {
        dayMap: { value: pixel(3, 8, 20) },
        surfaceMap: { value: pixel(128, 128, 0) },
        lightsMap: { value: pixel(0, 0, 0) },
        cloudsMap: { value: pixel(0, 0, 0) },
        sunDirection: { value: sunDirection }
    };

    const textureKeys = ['dayMap', 'surfaceMap', 'lightsMap', 'cloudsMap'];

    const surface = new THREE.ShaderMaterial({
        uniforms: { ...uniforms, cloudOffset: { value: 0 }, relief: { value: 0.75 } },
        vertexShader: surfaceVertex,
        fragmentShader: surfaceFragment
    });

    const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(radius * (1 + CLOUD_ALTITUDE), 128, 64),
        new THREE.ShaderMaterial({
            uniforms: { cloudsMap: uniforms.cloudsMap, sunDirection: uniforms.sunDirection },
            vertexShader: surfaceVertex,
            fragmentShader: cloudFragment,
            transparent: true,
            depthWrite: false
        })
    );
    clouds.renderOrder = 1;

    const shellRadius = radius * (1 + ATMOSPHERE_ALTITUDE);
    const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(shellRadius, 128, 64),
        new THREE.ShaderMaterial({
            uniforms: {
                sunDirection: uniforms.sunDirection,
                planetRadius: { value: radius },
                shellRadius: { value: shellRadius }
            },
            vertexShader: atmosphereVertex,
            fragmentShader: atmosphereFragment,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false
        })
    );

    const group = new THREE.Group();
    group.add(clouds, atmosphere);
    // 光晕和云不参与鼠标拾取，否则会挡住地球本身
    clouds.raycast = atmosphere.raycast = () => {};

    let disposed = false;
    const setTexture = (key, texture) => {
        if (disposed) return texture.dispose();
        uniforms[key].value.dispose();
        uniforms[key].value = texture;
    };

    async function load(renderer) {
        const { maxTextureSize } = renderer.capabilities;
        const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const step = (key, name, options) =>
            loadTexture(name, { anisotropy, ...options })
                .then(texture => setTexture(key, texture))
                .catch(error => console.error(`Failed to load ${name}:`, error));

        await Promise.all([
            step('dayMap', 'earth-day-2k.jpg', { srgb: true }),
            step('surfaceMap', 'earth-surface-1k.jpg'),
            step('lightsMap', 'earth-lights-1k.jpg'),
            step('cloudsMap', 'earth-clouds-1k.jpg')
        ]);
        if (disposed) return;

        // 8K 贴图约占 180 MB 显存，触屏设备用 4K
        const touchOnly = window.matchMedia('(pointer: coarse)').matches;
        const useLarge = maxTextureSize >= 8192 && !touchOnly;
        await step('dayMap', useLarge ? 'earth-day-8k.jpg' : 'earth-day-4k.jpg', { srgb: true });
        if (disposed || maxTextureSize < 4096) return;
        await step('surfaceMap', 'earth-surface-4k.jpg');
        if (disposed) return;
        await step('cloudsMap', 'earth-clouds-4k.jpg');
        if (disposed) return;
        await step('lightsMap', 'earth-lights-4k.jpg');
    }

    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const back = new THREE.Vector3();

    /** 每帧调用：太阳固定在镜头左上方，地球转动时各地依次经过白天和黑夜。 */
    function update(camera, seconds) {
        camera.matrixWorld.extractBasis(right, up, back);
        sunDirection.set(0, 0, 0)
            .addScaledVector(right, -0.80)
            .addScaledVector(up, 0.34)
            .addScaledVector(back, 0.50)
            .normalize();

        const turn = (seconds * CLOUD_DRIFT) % 1;
        // three-globe 把球面绕 Y 轴转了 -90°，云层用同样的朝向才能与地表对齐
        clouds.rotation.y = -Math.PI / 2 + turn * Math.PI * 2;
        surface.uniforms.cloudOffset.value = -turn;
    }

    function dispose() {
        disposed = true;
        surface.dispose();
        [clouds, atmosphere].forEach(mesh => {
            mesh.geometry.dispose();
            mesh.material.dispose();
        });
        textureKeys.forEach(key => uniforms[key].value.dispose());
        group.removeFromParent();
    }

    return { surface, group, load, update, dispose };
}
