import * as THREE from 'three';

export function loadTexture(name, { srgb = false, anisotropy = 1 } = {}) {
    const url = `${import.meta.env.BASE_URL}textures/${name}`;
    return new THREE.TextureLoader().loadAsync(url).then(async texture => {
        // 先在后台解码，避免替换高清贴图的那一帧卡顿
        await texture.image.decode?.().catch(() => {});
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.anisotropy = anisotropy;
        return texture;
    });
}
