// Gas around stars that are being born or have died, drawn by the graphics card (D-v3-085):
// the cloud before a star, the disc and jets of a protostar, the shell a dying star has thrown off, and an explosion.
// Thrown-off gas goes on glowing for a while around what is left of the star.
// A drawing: threads, knots and swirls are made up. From the object come its color, its size and how far its stage has gone.

import { EXPLODED } from "./glyphs.js";

const KINDS = { cloud: 0, protostar: 1, nebula: 2, supernova: 3 };
export const isCloud = (body) => body.glyph in KINDS;

// How far the drawing reaches in pixels, as large as the plain one. progress: from 0 to 1 through the stage.
const REACH = {
  cloud: (radius, ratio, progress) => radius * (1.95 - 0.55 * progress),
  protostar: (radius) => 4.4 * radius,
  nebula: (radius, ratio, progress) => 1.15 * (14 + 34 * progress) * ratio,
  supernova: (radius, ratio, progress) => 1.3 * (radius + 70 * ratio * Math.sqrt(progress))
};
export const reachOfCloud = (body, radius, ratio) => REACH[body.glyph](radius, ratio, body.progress ?? 0);

// One row of numbers for one body: middle, reach, kind; color, number; radius as a part of the reach, progress.
export const rowOf = (body, { x, y }, radius, ratio, color, number) => {
  const reach = reachOfCloud(body, radius, ratio);
  return [x, y, reach, KINDS[body.glyph], ...color, number, radius / reach, body.progress ?? 0, 1, 1];
};
// The same for gas thrown off earlier: a little wider and weaker with the years, and without the star in the middle.
export function shellRow({ shell: { glyph, left } }, { x, y }, ratio, number) {
  const reach = REACH[glyph](glyph === "supernova" ? EXPLODED * ratio : 0, ratio, 1) * (1.12 - 0.12 * left);
  return [x, y, reach, KINDS[glyph], 1, 1, 1, number, 0, 1, left, 0];
}

// at: from -1 to 1 across the drawing. noise and rough are those of the surfaces of bodies.
export const cloudsShader = (tools) => `#version 300 es
precision highp float;
precision highp int;
in vec2 at;
flat in vec4 body;
flat in vec4 own;
flat in vec4 sun; // radius, progress, light that is left, and 0 if there is no star in the middle
uniform float time;
uniform float ratio;
uniform float detail;
out vec4 color;
${tools}
// Bright threads instead of soft swirls.
float threads(vec3 p) {
  float a = 1.0 - abs(2.0 * noise(p) - 1.0);
  float b = 1.0 - abs(2.0 * noise(2.3 * p + 4.0) - 1.0);
  return a * a * (0.55 + 0.6 * b * b);
}
// A star in the middle, seen through its own glow.
vec3 spark(float d, float size, vec3 tint) {
  float core = 1.0 - smoothstep(0.88 * size, 1.06 * size, d);
  float limb = sqrt(max(0.0, 1.0 - min(1.0, d * d / (size * size))));
  vec3 deep = tint * tint * tint;
  return deep * (1.1 * exp(-1.6 * d / size) + 0.35 * exp(-0.7 * d / size)) + mix(deep, vec3(1.0), 0.25 + 0.6 * limb) * core * (0.9 + 1.6 * limb);
}

// Falls together slowly. Only a slight swirl, or it would look like a galaxy.
vec4 cloud(vec2 p, float d, float progress) {
  float turn = (0.03 + 0.05 * progress) * time + 0.7 * (1.0 - d);
  vec2 q = turned(p, turn);
  vec3 r = vec3(2.3 * q * (1.0 - 0.25 * progress), 0.03 * time + own.w);
  vec2 bend = detail > 0.0 ? vec2(rough(r + 3.0), rough(r + 11.0)) - 0.5 : vec2(0.0);
  float soft = rough(r + vec3(1.9 * bend, 0.0));
  float fine = detail > 0.0 ? threads(1.7 * r + vec3(2.6 * bend, 1.0)) : 0.4;
  float edge = (1.0 - smoothstep(0.30, 0.98, d + 0.75 * (0.5 - soft))) * (1.0 - smoothstep(0.75, 1.0, d));
  float dense = edge * smoothstep(0.22, 0.72, soft);
  float dust = smoothstep(0.50, 0.68, rough(1.4 * r + vec3(bend, 6.0))) * edge; // dark lanes in front
  vec3 cold = mix(own.rgb, vec3(0.30, 0.42, 0.85), 0.35);
  vec3 lit = mix(own.rgb, vec3(1.0, 0.62, 0.62), 0.45);
  vec3 light = mix(cold, lit, smoothstep(0.3, 0.75, soft)) * dense * (0.55 + 0.75 * fine);
  float warm = exp(-(7.5 - 3.0 * progress) * d);
  light += vec3(1.0, 0.72, 0.45) * warm * (0.25 + 1.3 * progress) * (0.6 + 0.6 * soft);
  light *= 1.0 - 0.6 * dust * (1.0 - 0.7 * warm);
  return vec4(light, min(1.0, 0.75 * dense + 0.35 * dust + warm * progress));
}

float streaks(float r, float angle, float age, float number) {
  float spin = angle - 14.0 * (age - 0.5) * pow(max(r, 0.8), -1.5) - 1.6 * log(max(r, 0.5));
  vec2 way = vec2(cos(spin), sin(spin));
  return 0.6 * noise(vec3(2.6 * way, 1.6 * r + number)) + 0.4 * noise(vec3(6.0 * way, 3.2 * r + number));
}

// Seen from the side: a disc of gas and dust, and jets out of its poles that are strong at first.
vec4 protostar(vec2 p, float d, float size, float progress) {
  float young = 1.0 - progress;
  vec2 q = turned(p, -0.35) / size; // in radii of the star
  vec2 flat_ = vec2(q.x, q.y / 0.27);
  float r = length(flat_);
  float angle = atan(flat_.y, flat_.x);
  // The inside turns faster. Two patterns take turns, each for a few seconds, or all would wind up into thin rings.
  float first = fract(time / 9.0);
  float lanes = mix(streaks(r, angle, first, 0.0), streaks(r, angle, fract(first + 0.5), 7.0), abs(2.0 * first - 1.0));
  float inside = smoothstep(1.15, 1.6, r) * (1.0 - smoothstep(2.3, 3.5, r + 0.9 * (0.5 - lanes)));
  vec3 disc = mix(vec3(1.0, 0.74, 0.42), vec3(0.72, 0.30, 0.16), smoothstep(1.2, 3.1, r)) * inside * (0.35 + 1.15 * lanes) * (0.35 + 0.75 * young);
  float up = abs(q.y);
  float wide = 0.10 + 0.075 * up + 0.05 * sin(3.0 * up - 4.0 * time);
  float knots = 0.45 + 0.9 * pow(noise(vec3(1.6 * up - 2.4 * time, sign(q.y) * 3.0, own.w)), 2.0);
  float jet = exp(-pow(q.x / wide, 2.0)) * smoothstep(0.7, 1.3, up) * (1.0 - smoothstep(2.0, 4.2, up)) * knots * young;
  vec3 light = vec3(0.45, 0.72, 1.0) * 1.5 * jet;
  vec3 star = spark(length(q), 1.0, own.rgb * vec3(1.0, 0.92, 0.82));
  bool front = q.y > 0.0;
  float cover = inside * (0.45 + 0.5 * lanes) * (0.4 + 0.6 * young);
  light += front ? star * (1.0 - 0.8 * cover) + disc : disc * (1.0 - smoothstep(0.2, 0.9, star.r)) + star;
  light *= 1.0 - smoothstep(0.3, 1.0, d) * (1.0 - min(1.0, 3.0 * jet + cover));
  return vec4(light, min(1.0, max(cover, max(light.r, light.b))));
}

// Glowing oxygen inside, hydrogen and nitrogen outside. It thins out as it grows.
vec4 shell(vec2 p, float d, float size, float progress) {
  vec2 way = p / max(d, 1e-3);
  float uneven = 0.09 * (noise(vec3(2.0 * way, own.w)) - 0.5) + 0.03 * sin(2.0 * atan(p.y, p.x) + own.w);
  float r = d + uneven;
  vec3 q = vec3(5.0 * way, 3.0 * r - 0.05 * time + own.w);
  float fine = detail > 0.0 ? threads(q) : 0.45;
  float rays = noise(vec3(11.0 * way, 1.2 * r + own.w));
  float inner = exp(-pow((r - 0.52) / 0.15, 2.0));
  float outer = exp(-pow((r - 0.74) / 0.10, 2.0));
  vec3 light = vec3(0.20, 0.86, 0.78) * (inner * (0.45 + 0.9 * fine) + 0.16 * (1.0 - smoothstep(0.35, 0.6, r)));
  light += vec3(0.95, 0.30, 0.36) * outer * (0.35 + 0.8 * fine + 0.5 * rays);
  light += vec3(0.75, 0.22, 0.30) * 0.35 * rays * smoothstep(0.7, 0.8, r) * (1.0 - smoothstep(0.8, 1.0, r));
  light *= 0.95 * (1.0 - 0.65 * progress);
  light *= sun.z;
  light += spark(d, max(0.7 * size, 2.0 * ratio / body.z), own.rgb) * sun.w;
  light *= 1.0 - smoothstep(0.92, 1.0, d);
  return vec4(light, 0.6 * max(light.r, light.g));
}

// A shell torn into threads, with the shock ahead of it and a flash that dies away.
vec4 explosion(vec2 p, float d, float size, float progress) {
  float left = 1.0 - progress;
  vec2 way = p / max(d, 1e-3);
  float bumps = noise(vec3(4.0 * way, own.w)) + 0.5 * noise(vec3(9.0 * way, own.w + 2.0));
  float r = d / 0.77 + 0.13 * (0.75 - bumps);
  float fine = detail > 0.0 ? threads(vec3(6.5 * way * (0.5 + 0.5 * r), 2.2 * r - 0.12 * time + own.w)) : 0.45;
  float fill = smoothstep(0.25, 0.92, r) * (1.0 - smoothstep(0.94, 1.02, r));
  float shock = exp(-pow((r - 1.0) / 0.05, 2.0));
  vec3 light = mix(vec3(1.0, 0.36, 0.16), vec3(1.0, 0.80, 0.45), fine) * fill * (0.18 + 1.15 * fine);
  light += vec3(0.42, 0.62, 1.0) * shock * 0.42 * smoothstep(0.45, 1.05, bumps);
  light *= (0.35 + 0.85 * left) * sun.z;
  float flash = exp(-d * (3.0 + 16.0 * progress)) * left * left;
  light += mix(own.rgb, vec3(1.0), 0.6) * 2.2 * flash;
  light += vec3(0.8, 0.9, 1.0) * exp(-pow(d / max(0.10 * left, 2.0 * ratio / body.z), 2.0)) * sun.w;
  light *= 1.0 - smoothstep(0.86, 1.0, d);
  return vec4(light, 0.7 * max(light.r, light.b));
}

void main() {
  float d = length(at);
  if (d > 1.0) discard;
  int kind = int(body.w);
  vec4 found = kind == 0 ? cloud(at, d, sun.y) : kind == 1 ? protostar(at, d, sun.x, sun.y) : kind == 2 ? shell(at, d, sun.x, sun.y) : explosion(at, d, sun.x, sun.y);
  vec3 light = 1.0 - exp(-1.35 * found.rgb); // soft, so that nothing burns out
  color = vec4(light, clamp(max(found.a, max(light.r, max(light.g, light.b)) * 0.55), 0.0, 1.0));
}`;
