// 地表、云层、大气共用一个世界坐标系里的太阳方向，所以三层的明暗始终一致。

// ACES 近似曲线：高光柔和收敛，暗部保留颜色
const TONEMAP = /* glsl */`
vec3 filmic(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
`;

export const surfaceVertex = /* glsl */`
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vEastW;
void main() {
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  // 球面正东方向：绕 Y 轴的切线（两极退化，由片元里的权重处理）
  vEastW = mat3(modelMatrix) * vec3(normal.z, 0.0, -normal.x);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPosW = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const surfaceFragment = /* glsl */`
uniform sampler2D dayMap;
uniform sampler2D surfaceMap;      // RG 法线，B 水面
uniform sampler2D lightsMap;
uniform sampler2D cloudsMap;
uniform vec3 sunDirection;
uniform float cloudOffset;
uniform float relief;
uniform sampler2D highlightMap;
uniform sampler2D visitedMap;
uniform vec4 highlightArea;
uniform float highlightStrength;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vEastW;
${TONEMAP}
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  vec3 L = sunDirection;

  float eastLen = length(vEastW);
  vec3 E = eastLen > 1e-4 ? vEastW / eastLen : vec3(1.0, 0.0, 0.0);
  vec3 northDir = cross(N, E);
  vec3 surface = texture2D(surfaceMap, vUv).rgb;
  float water = surface.b;
  vec2 slope = (surface.rg * 2.0 - 1.0) * relief * (1.0 - water) * smoothstep(0.05, 0.2, eastLen);
  vec3 bumped = normalize(N + E * slope.x + northDir * slope.y);

  float sun = dot(N, L);
  // 晨昏线：大气散射让过渡有一定宽度
  float daylight = smoothstep(-0.10, 0.22, sun);
  float diffuse = max(dot(bumped, L), 0.0);

  // 低角度的阳光偏暖
  vec3 sunColor = mix(vec3(1.0, 0.50, 0.24), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.38, sun));

  vec3 albedo = texture2D(dayMap, vUv).rgb;
  // 云影：沿太阳方向错开一点取样
  vec2 shadowShift = vec2(dot(L, E), dot(L, northDir)) * 0.0016;
  float cloudShadow = texture2D(cloudsMap, vUv + vec2(cloudOffset, 0.0) + shadowShift).r;

  vec3 color = albedo * sunColor * diffuse * 1.55 * (1.0 - 0.55 * cloudShadow);
  color += albedo * vec3(0.06, 0.09, 0.15) * daylight;

  // 海面：宽而弱的反光带，加上中心较亮的太阳耀斑
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  float glint = pow(nh, 30.0) * 0.09 + pow(nh, 220.0) * 0.26;
  color += water * sunColor * glint * (1.0 + 5.0 * fresnel) * smoothstep(0.0, 0.25, sun) * (1.0 - cloudShadow);

  // 夜面：极暗的月光底色，城市灯光只在背光处亮起
  float night = 1.0 - smoothstep(-0.16, 0.06, sun);
  float lights = texture2D(lightsMap, vUv).r;
  float cloudCover = texture2D(cloudsMap, vUv + vec2(cloudOffset, 0.0)).r;
  color += albedo * vec3(0.020, 0.034, 0.065) * night;
  // 取更低一级的 mip 当作柔光，让灯光有晕开的感觉
  float glow = texture2D(lightsMap, vUv, 3.0).r;
  vec3 lamp = mix(vec3(1.0, 0.46, 0.14), vec3(1.0, 0.86, 0.62), smoothstep(0.25, 0.95, lights));
  color += lamp * (lights * 1.6 + lights * lights * 3.4 + glow * 0.55) * night * (1.0 - 0.75 * cloudCover);

  // 隔着大气看地表：越靠边缘越蓝，晨昏线处转为橙色
  float rim = 1.0 - max(dot(N, V), 0.0);
  vec3 haze = mix(vec3(0.55, 0.24, 0.12), vec3(0.20, 0.46, 0.95), smoothstep(-0.04, 0.20, sun));
  color = mix(color, haze * 0.95, daylight * (0.03 + 0.60 * pow(rim, 3.8)));

  // 去过的国家：边缘向内发出金色的光，里面只留一点暖色；夜面压暗，免得盖过城市灯光
  float visited = texture2D(visitedMap, vUv).r;
  color = mix(color, vec3(1.0, 0.60, 0.22) * mix(0.35, 1.0, daylight), visited * 0.6);

  // 鼠标指到的国家：叠一层很薄的暖光
  vec2 highlightUv = (vUv - highlightArea.xy) / (highlightArea.zw - highlightArea.xy);
  vec2 within = step(vec2(0.0), highlightUv) * step(highlightUv, vec2(1.0));
  float highlighted = texture2D(highlightMap, highlightUv).r * within.x * within.y * highlightStrength;
  color = mix(color, vec3(1.0, 0.62, 0.28), highlighted * 0.24);

  gl_FragColor = vec4(filmic(color), 1.0);
  #include <colorspace_fragment>
}
`;

export const cloudFragment = /* glsl */`
uniform sampler2D cloudsMap;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vEastW;
${TONEMAP}
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  float eastLen = max(length(vEastW), 1e-4);
  vec3 E = vEastW / eastLen;
  vec3 northDir = cross(N, E);

  float cover = texture2D(cloudsMap, vUv).r;
  // 朝太阳方向再取一次样，用厚度差做出云的体积感
  vec2 toSun = vec2(dot(sunDirection, E), dot(sunDirection, northDir)) * 0.0011;
  float toward = texture2D(cloudsMap, vUv + toSun).r;
  float shade = clamp(1.0 + (cover - toward) * 0.9, 0.55, 1.25);

  float sun = dot(N, sunDirection);
  float light = smoothstep(-0.10, 0.45, sun);
  vec3 tint = mix(vec3(1.0, 0.48, 0.24), vec3(1.0, 0.985, 0.96), smoothstep(0.0, 0.34, sun));
  vec3 color = tint * light * shade * 1.02 + vec3(0.006, 0.009, 0.016);

  // 夜面的云几乎看不见；边缘处淡出，交给大气层接管
  float facing = max(dot(N, V), 0.0);
  float alpha = smoothstep(0.03, 0.85, cover) * 0.94 * mix(0.30, 1.0, light) * smoothstep(0.0, 0.30, facing);
  gl_FragColor = vec4(filmic(color), alpha);
  #include <colorspace_fragment>
}
`;

export const atmosphereVertex = /* glsl */`
varying vec3 vPosW;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPosW = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

// 只画地球轮廓以外的光晕：视线离地面越近，穿过的空气越厚
export const atmosphereFragment = /* glsl */`
uniform vec3 sunDirection;
uniform float planetRadius;
uniform float shellRadius;
varying vec3 vPosW;
void main() {
  vec3 ray = normalize(vPosW - cameraPosition);
  vec3 closest = cameraPosition - ray * dot(cameraPosition, ray);
  float height = (length(closest) - planetRadius) / (shellRadius - planetRadius);
  if (height > 1.0) discard;
  height = max(height, 0.0);

  float sun = dot(normalize(closest), sunDirection);
  float density = exp(-height * 9.0) + 0.22 * exp(-height * 3.2);
  density *= smoothstep(1.0, 0.55, height);

  float lit = smoothstep(-0.22, 0.30, sun);
  vec3 blue = mix(vec3(0.45, 0.72, 1.0), vec3(0.10, 0.34, 1.0), smoothstep(0.0, 0.35, height));
  vec3 color = mix(vec3(1.0, 0.42, 0.16), blue, smoothstep(-0.08, 0.22, sun));

  float alpha = clamp(density * lit, 0.0, 1.0);
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;
