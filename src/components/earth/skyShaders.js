// 这里的坐标都在相机坐标系里，只用投影矩阵；z = w 让天空落在最远处。

export const milkyWayVertex = /* glsl */`
uniform mat3 skyRotation;
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = (projectionMatrix * vec4(skyRotation * position, 0.0)).xyww;
}
`;

export const milkyWayFragment = /* glsl */`
uniform sampler2D map;
uniform float fade;
varying vec3 vDirection;
const float PI = 3.141592653589793;
void main() {
  vec3 d = normalize(vDirection);
  float l = atan(-d.x, -d.z);
  vec2 uv = vec2(0.5 - l / (2.0 * PI), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / PI);
  // 显式指定 mip 级别：避免经度接缝处出现细线，稍低的一级还能抹掉照片里的颗粒
  vec3 color = mix(textureLod(map, uv, 1.0).rgb, textureLod(map, uv, 2.5).rgb, 0.35);

  // 压低亮度和橙色，让银河衬托地球而不是抢戏
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luma), color, 0.80);
  // 亮处保留银心的暖色，暗处偏蓝；去掉底灰，让尘埃带和星云之间有对比
  color *= mix(vec3(0.62, 0.82, 1.45), vec3(1.0, 0.92, 0.86), smoothstep(0.05, 0.55, luma));
  color *= smoothstep(0.004, 0.16, luma) / (1.0 + 2.2 * luma) * 0.24;
  vec3 base = vec3(0.0011, 0.0016, 0.0040);
  gl_FragColor = vec4(base + color * fade, 1.0);
  #include <colorspace_fragment>
}
`;

export const starVertex = /* glsl */`
uniform mat3 skyRotation;
uniform float time;
uniform float pixelRatio;
attribute vec3 color;
attribute float size;
attribute float strength;
varying vec3 vColor;
varying float vStrength;
void main() {
  vColor = color;
  // 很轻的闪烁，每颗星的相位不同
  float phase = dot(position, vec3(127.1, 311.7, 74.7));
  vStrength = strength * (0.90 + 0.10 * sin(time * 1.3 + phase));
  gl_Position = (projectionMatrix * vec4(skyRotation * position, 0.0)).xyww;
  gl_Position.z *= 0.99999;
  gl_PointSize = size * pixelRatio;
}
`;

export const starFragment = /* glsl */`
varying vec3 vColor;
varying float vStrength;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float glow = exp(-d * d * 4.5) * (1.0 - smoothstep(0.7, 1.0, d));
  vec3 color = mix(vColor, vec3(1.0), exp(-d * d * 14.0) * 0.6);
  gl_FragColor = vec4(color, glow * vStrength);
  #include <colorspace_fragment>
}
`;

export const moonVertex = /* glsl */`
uniform vec2 center;
uniform float radius;
uniform float sway;
varying vec2 vDisc;
void main() {
  vDisc = position.xy * 1.05;
  // center 是屏幕坐标，radius 相对屏幕高度，窗口怎么拉伸月球都是圆的
  float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 offset = vDisc * radius * vec2(1.0 / aspect, 1.0);
  gl_Position = vec4(center + vec2(sway, 0.0) + offset, 0.99998, 1.0);
}
`;

export const moonFragment = /* glsl */`
uniform sampler2D map;
uniform vec3 sunInView;
varying vec2 vDisc;
const float PI = 3.141592653589793;
void main() {
  float r = length(vDisc);
  float edge = fwidth(r);
  float alpha = 1.0 - smoothstep(1.0 - 1.5 * edge, 1.0, r);
  vec3 N = vec3(vDisc, sqrt(max(1.0 - r * r, 0.0)));
  vec2 uv = vec2(0.5 + atan(N.x, N.z) / (2.0 * PI), 0.5 + asin(clamp(N.y, -1.0, 1.0)) / PI);
  vec3 albedo = textureLod(map, uv, 0.0).rgb;
  float light = smoothstep(-0.02, 0.55, dot(N, sunInView));
  vec3 color = albedo * vec3(1.0, 0.97, 0.92) * (light * 1.25 + 0.012);
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;
