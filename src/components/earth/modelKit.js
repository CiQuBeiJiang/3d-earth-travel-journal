import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Collects simple shapes into one geometry, so each model is a single draw call.
 * `look` is { color, shine, glow, blink, flutter }:
 * shine 0-1 is how metallic it is, glow makes it its own light source,
 * blink (above 0) is the phase of a flashing light, flutter makes it wave like cloth.
 */
export function createModel() {
    const parts = [];

    const add = (geometry, look, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] } = {}) => {
        const part = geometry.index ? geometry.toNonIndexed() : geometry;
        if (part !== geometry) geometry.dispose();
        part.applyMatrix4(new THREE.Matrix4().compose(
            new THREE.Vector3(...at),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
            new THREE.Vector3(...scale)
        ));
        const { color, shine = 0, glow = 0, blink = 0, flutter = 0 } = look;
        const { r, g, b } = new THREE.Color(color);
        const count = part.attributes.position.count;
        const fill = (name, values) => {
            const data = new Float32Array(count * values.length);
            for (let i = 0; i < data.length; i++) data[i] = values[i % values.length];
            part.setAttribute(name, new THREE.BufferAttribute(data, values.length));
        };
        part.deleteAttribute('uv');
        fill('color', [r, g, b]);
        fill('look', [shine, glow, blink, flutter]);
        parts.push(part);
    };

    const box = (size, look, place) => add(new THREE.BoxGeometry(...size), look, place);
    const ball = (radius, look, place, detail = 28) =>
        add(new THREE.SphereGeometry(radius, detail, Math.ceil(detail * 0.7)), look, place);
    const tube = (top, bottom, height, look, place, sides = 24) =>
        add(new THREE.CylinderGeometry(top, bottom, height, sides), look, place);
    const lathe = (profile, look, place, sides = 64) =>
        add(new THREE.LatheGeometry(profile.map(point => new THREE.Vector2(...point)), sides), look, place);

    /** A square strut between two points. */
    const beam = (from, to, thickness, look) => {
        const a = new THREE.Vector3(...from);
        const along = new THREE.Vector3(...to).sub(a);
        const geometry = new THREE.BoxGeometry(thickness, along.length(), thickness);
        geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()));
        add(geometry, look, { at: a.addScaledVector(along, 0.5).toArray() });
    };

    const build = () => {
        const merged = mergeGeometries(parts);
        parts.forEach(part => part.dispose());
        return merged;
    };

    return { add, box, ball, tube, lathe, beam, build };
}

const modelVertex = /* glsl */`
uniform float time;
attribute vec3 color;
attribute vec4 look;
varying vec3 vColor;
varying vec4 vLook;
varying vec3 vNormalW;
varying vec3 vPosW;
#ifdef HAS_PICTURE
varying vec2 vUv;
#endif
void main() {
  #ifdef HAS_PICTURE
  vUv = uv;
  #endif
  vColor = color;
  vLook = look;
  vec3 p = position;
  vec3 n = normal;
  float wave = p.x * 2.1 - time * 3.6;
  p.z += look.w * p.x * 0.085 * sin(wave);
  n.x -= look.w * 0.18 * p.x * cos(wave) * sign(n.z);
  vec4 world = modelMatrix * vec4(p, 1.0);
  vPosW = world.xyz;
  // Models are only ever scaled evenly, so the model matrix is safe for normals
  vNormalW = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const modelFragment = /* glsl */`
uniform vec3 sunDirection;
uniform float planetRadius;
uniform float time;
uniform float fill;
varying vec3 vColor;
varying vec4 vLook;
varying vec3 vNormalW;
varying vec3 vPosW;
#ifdef HAS_PICTURE
uniform sampler2D picture;
varying vec2 vUv;
#endif

vec3 filmic(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 baseColor = vColor;
  #ifdef HAS_PICTURE
  vec4 printed = texture2D(picture, vUv);
  if (printed.a < 0.5) discard;
  // Woven, slightly aged cloth: softer than the printed colours, to sit with ivory and gold
  float grey = dot(printed.rgb, vec3(0.2126, 0.7152, 0.0722));
  baseColor = mix(printed.rgb, vec3(1.0, 0.86, 0.66) * grey, 0.22) * 0.62;
  #endif
  vec3 N = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(cameraPosition - vPosW);
  vec3 up = normalize(vPosW);
  float shine = vLook.x;

  // Behind the planet there is no sunlight
  float along = dot(vPosW, sunDirection);
  float offAxis = length(vPosW - sunDirection * along);
  float lit = max(smoothstep(planetRadius * 0.96, planetRadius * 1.03, offAxis), step(0.0, along));

  float sun = max(dot(N, sunDirection), 0.0) * lit;
  #ifdef HAS_PICTURE
  sun = (0.42 + 0.58 * abs(dot(N, sunDirection))) * lit; // thin cloth lets light through
  #endif
  vec3 sunlight = vec3(1.0, 0.95, 0.87) * 2.1;
  vec3 earthshine = vec3(0.16, 0.24, 0.38) * (0.5 - 0.5 * dot(N, up)) * (0.25 + 0.75 * lit);
  vec3 ambient = vec3(0.10, 0.12, 0.16) * fill + earthshine;

  vec3 R = reflect(-V, N);
  vec3 H = normalize(V + sunDirection);
  float facing = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - facing, 4.0);
  // Metal mirrors the blue planet below and black space above
  vec3 mirrored = mix(vec3(0.03, 0.035, 0.05), vec3(0.22, 0.38, 0.62), smoothstep(0.15, -0.5, dot(R, up)));
  float glint = pow(max(dot(N, H), 0.0), 60.0) * lit;

  vec3 color = baseColor * (sunlight * sun * (1.0 - 0.45 * shine) + ambient);
  color += mix(vec3(1.0), baseColor, 0.6) * shine * (mirrored * (0.6 + fresnel) * (0.3 + 0.7 * lit) + sunlight * glint * 1.6);

  float blink = vLook.z > 0.0 ? 0.12 + 0.88 * pow(0.5 + 0.5 * sin(time * 3.2 - vLook.z * 6.2832), 6.0) : 1.0;
  color += baseColor * vLook.y * blink;

  gl_FragColor = vec4(filmic(color), 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * One material shared by every model; the sun is the same one that lights the globe.
 * With a `picture` texture it is for cloth printed with that, which needs `uv` coordinates.
 */
export function createModelMaterial({ sunDirection, planetRadius, time, fill = 1, picture = null }) {
    return new THREE.ShaderMaterial({
        defines: picture ? { HAS_PICTURE: '' } : {},
        uniforms: { picture: { value: picture }, sunDirection: { value: sunDirection }, planetRadius: { value: planetRadius }, time, fill: { value: fill } },
        vertexShader: modelVertex,
        fragmentShader: modelFragment,
        side: THREE.DoubleSide
    });
}
