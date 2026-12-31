// Stars, planets, asteroids and comets drawn by the graphics card, the same in every scene (D-v3-082, D-v3-086).
// A drawing: surfaces, clouds, flares and the grains of tails are made up. Computed are only the color of a body,
// the side its light comes from, how active a comet is, and where its two tails point. How fast bodies turn follows
// from measured times, see spin.js.
import { onScreen, worldToScreen } from "./camera.js";
import { build, listOf, register, rgb, surfaceFor } from "./surface.js";
import { COMPACT, COMPACT_REACH, compactShader } from "./compact-glow.js";
import { createSpin } from "./spin.js";
import { JUPITER_SHADER } from "./jupiter-look.js";
import { EARTH_SHADER, groundTexture } from "./earth-look.js";
import { REACH as RINGS_REACH, RINGS_SHADER } from "./rings-look.js";
import { SATURN_SHADER } from "./saturn-look.js";
import { NEPTUNE_REACH_ALL, NEPTUNE_SHADER } from "./neptune-look.js";
import { REACH_ALL, URANUS_SHADER } from "./uranus-look.js";
import { cloudsShader, isCloud, rowOf, shellRow } from "./clouds-glow.js";
import { lampsOf, tailOf } from "../simulation/starlight.js";

const KINDS = { star: 0, giant: 1, rocky: 2, ice: 3, gas: 4, ringed: 5, comet: 6, asteroid: 7, brown: 8, jupiter: 9, earth: 10, saturn: 11, uranus: 12, neptune: 13 };
const RARELY = new Set([KINDS.asteroid, KINDS.brown]); // drawn by a program of their own
// How far each drawing reaches, in radii. By name, because the graphics card reads past the end of a list that is too short.
export const FAR = {
  star: 4.2, giant: 3, rocky: 1.35, ice: 1.35, gas: 1.35, ringed: 2.5, comet: 1.3, asteroid: 1.35, brown: 2.2, jupiter: 1.35, earth: 1.35,
  saturn: RINGS_REACH + 0.1, uranus: REACH_ALL + 0.1, neptune: NEPTUNE_REACH_ALL + 0.1
};
export const reachList = (kinds, far) => Object.entries(kinds).sort(([, a], [, b]) => a - b).map(([name, place], i) => {
  if (place !== i || !(far[name] > 0)) throw new Error(`No size for the drawing of ${name}.`);
  return far[name];
});
const REACH = reachList(KINDS, FAR);
const HEIGHT = 0.8; // how far the light stands above the map, so that a planet is not half black. In the plane of the map only where the Sun is told apart, see drawBodies
const TAIL = 175; // pixels of the page for a fully active comet

const NOISE = `
float chance(uint n) {
  n = (n ^ 61u) ^ (n >> 16u); n *= 9u; n ^= n >> 4u; n *= 0x27d4eb2du; n ^= n >> 15u;
  return float(n & 0xffffffu) / 16777216.0;
}`;

export const PATTERNS = `${NOISE}
float cell(ivec3 p) { return chance(uint(p.x) * 73856093u ^ uint(p.y) * 19349663u ^ uint(p.z) * 83492791u); }
float noise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 a = vec4(cell(i), cell(i + ivec3(0, 1, 0)), cell(i + ivec3(0, 0, 1)), cell(i + ivec3(0, 1, 1)));
  vec4 b = vec4(cell(i + ivec3(1, 0, 0)), cell(i + ivec3(1, 1, 0)), cell(i + ivec3(1, 0, 1)), cell(i + ivec3(1, 1, 1)));
  vec4 x = mix(a, b, f.x);
  vec2 y = mix(x.xz, x.yw, f.y);
  return mix(y.x, y.y, f.z);
}
float rough(vec3 p) { return 0.5 * noise(p) + 0.26 * noise(2.1 * p + 7.0) + 0.15 * noise(4.3 * p + 3.0) + 0.09 * noise(8.7 * p + 1.0); }

vec2 turned(vec2 p, float angle) { return mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * p; }`;

const quad = (reach) => `#version 300 es
precision highp float;
layout(location = 0) in vec4 place; // middle and radius in pixels, kind
layout(location = 1) in vec4 look;  // color, number of the body
layout(location = 2) in vec4 lamp;  // where light comes from, and the angle of the body
uniform vec2 size;
out vec2 at;
flat out vec4 body;
flat out vec4 own;
flat out vec4 sun;
flat out vec2 spin; // cosine and sine of that angle: once for a body, not for every pixel
const float reach[${reach.length}] = float[${reach.length}](${reach.map((value) => value.toFixed(2)).join(", ")});
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float far = reach[int(place.w)] + 1.5 / place.z;
  at = corner * far;
  body = place; own = look; sun = lamp; spin = vec2(cos(lamp.w), sin(lamp.w));
  vec2 pixels = place.xy + at * place.z;
  gl_Position = vec4(2.0 * pixels.x / size.x - 1.0, 1.0 - 2.0 * pixels.y / size.y, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
in vec2 at;
flat in vec4 body;
flat in vec4 own;
flat in vec4 sun; // where its light comes from
flat in vec2 spin; // how far the body has turned
uniform float time;
uniform float ratio;
uniform float detail; // 0 for the simple drawing
uniform float bare;   // 1 for stars without a glow around them
out vec4 color;
${PATTERNS}
vec2 spun(vec2 p) { return mat2(spin.x, spin.y, -spin.y, spin.x) * p; }`;

const SURFACE = `${HEAD}
${JUPITER_SHADER}
${EARTH_SHADER}
${RINGS_SHADER}
${SATURN_SHADER}
${URANUS_SHADER}
${NEPTUNE_SHADER}
// From above a planet that turns fast is a little wider than a ball of its size.
float wideOf(int kind) { return kind == 11 ? SATURN_WIDE : kind == 12 ? URANUS_WIDE : kind == 13 ? NEPTUNE_WIDE : 1.0; }

vec4 star(vec2 p, float d, float edge, float fine, bool giant) {
  // Deeper than the real color, so that a yellow, an orange and a blue star can be told apart.
  float least = min(own.r, min(own.g, own.b));
  float power = clamp(log(0.42) / log(min(least, 0.98)), 1.5, 7.0);
  vec3 deep = pow(own.rgb, vec3(power)) * vec3(1.0, 1.08, 0.94);
  vec3 dark = pow(own.rgb, vec3(2.0 * power)) * 0.75;
  float inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, d);
  float z = sqrt(max(0.0, 1.0 - d * d));
  vec3 n = vec3(p, z);
  n.xy = turned(n.xy, 0.12);
  n.xz = spun(n.xz);
  float heat = 0.78; // the average of the pattern below, for small stars and the simple drawing
  if (fine > 0.0 && inside > 0.0) {
    vec3 q = (giant ? 3.0 : 10.0) * n + vec3(own.w, 0.10 * time, 0.0);
    q += 1.1 * vec3(noise(0.6 * q + 5.0), noise(0.6 * q + 9.0), 0.0); // streams instead of spots
    float veins = 1.0 - abs(2.0 * noise(q) - 1.0);
    float patches = rough(1.6 * n + own.w + 0.02 * time);
    heat = mix(heat, clamp(0.22 + 0.55 * rough(q) + 0.45 * veins * veins + 0.8 * (patches - 0.5), 0.0, 1.0), fine);
  }
  float limb = pow(z, giant ? 0.75 : 0.45);
  float warmth = heat * (0.50 + 0.60 * limb) + 0.20 * limb;
  vec3 disc = mix(dark, deep, smoothstep(0.0, 0.55, warmth));
  disc = mix(disc, mix(own.rgb, vec3(1.0), 0.5), smoothstep(0.42, 1.0, warmth));
  disc += deep * 0.5 * pow(1.0 - z, 3.0); // the lower air shines at the edge
  if (bare > 0.5) return vec4(min(disc, 1.0), 1.0) * inside;
  // Around it: a glow with slow rays and small flames at the edge.
  float out_ = max(0.0, d - 1.0);
  vec2 way = p / max(d, 1e-3);
  float rays = 0.5;
  float flames = 0.5;
  if (detail > 0.0 && inside < 1.0) {
    rays = rough(vec3(3.2 * way, 0.06 * time + own.w) + vec3(0.0, 0.0, 0.3 * out_));
    flames = rough(vec3(8.0 * way, 0.25 * time + own.w) - vec3(0.0, 0.0, 1.5 * out_));
  }
  float fade = 1.0 - smoothstep(0.45, 1.0, out_ / (giant ? 1.9 : 3.1));
  vec3 halo = deep * (0.95 * exp(-(giant ? 3.2 : 3.0) * out_) + 0.42 * exp(-1.0 * out_) * smoothstep(0.25, 0.75, rays)) * fade;
  halo += mix(deep, own.rgb, 0.5) * 1.3 * exp(-(26.0 - 20.0 * smoothstep(0.42, 0.72, flames)) * out_);
  halo = 1.0 - exp(-1.25 * halo);
  float alpha = max(halo.r, max(halo.g, halo.b));
  return mix(vec4(halo, alpha), vec4(min(disc, 1.0), 1.0), inside);
}

vec4 planet(vec2 p, float d, float edge, float fine, int kind) {
  vec3 sunward = normalize(sun.xyz);
  float inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, d);
  vec3 n = vec3(p, sqrt(max(0.0, 1.0 - d * d)));
  if (d > 1.0) n = vec3(p / d, 0.0);
  vec3 skin = n;
  bool ringed = kind == 5;
  bool above = sun.z == 0.0; // day and night as they are: we look along the axis of the orbit, and bodies turn in the plane of the map
  skin.xy = turned(skin.xy, kind == 9 ? 0.0 : 0.3); // Jupiter leans already, see main
  if (above) skin.xy = turned(n.xy, sun.w);
  else if (kind > 10) skin.xy = turned(n.xy, sun.w); // from above it turns in the plane of the map
  else skin.xz = spun(skin.xz);
  vec3 tone = own.rgb;
  float gloss = 0.0;
  if (kind == 9) {
    tone = jupiter(skin, edge, fine);
  } else if (kind == 10) {
    tone = earth(n, sun.w, above, fine, body.z, gloss);
    gloss *= 0.22;
  } else if (ringed || kind == 11) {
    // Side by side with the rings we see the north pole a little, from above it is in the middle.
    vec3 pole = ringed ? vec3(0.0, -sqrt(1.0 - DOWN * DOWN), DOWN) : vec3(0.0, 0.0, 1.0);
    vec3 q = ringed ? vec3(turned(n.xy, -LEAN), n.z) : n;
    vec2 over = ringed ? spun(vec2(q.x, dot(q, vec3(0.0, DOWN, sqrt(1.0 - DOWN * DOWN))))) : skin.xy;
    tone = saturn(dot(q, pole), over, edge, fine);
  } else if (kind == 12) {
    tone = uranus(skin, length(n.xy), fine);
  } else if (kind == 13) {
    tone = neptune(skin, length(n.xy), fine);
  } else if (kind == 4) {
    float wind = 0.10 * (rough(vec3(3.0 * skin.x, 9.0 * skin.y, 3.0 * skin.z + 0.05 * time) + own.w) - 0.5);
    float lat = skin.y + fine * wind;
    float belt = noise(vec3(6.5 * lat, own.w, 2.0)) * 0.65 + noise(vec3(17.0 * lat, own.w, 5.0)) * 0.35;
    tone *= mix(1.0, mix(0.52, 1.28, smoothstep(0.2, 0.8, belt)), 0.95);
    tone = mix(tone, vec3(1.0, 0.95, 0.86) * dot(tone, vec3(0.4)), 0.25 * belt);
    vec2 storm = (skin.xy - vec2(0.35, 0.38)) / vec2(0.24, 0.12);
    tone = mix(tone, own.rgb * vec3(1.05, 0.62, 0.45), 0.7 * fine * step(0.0, skin.z) * exp(-2.0 * dot(storm, storm)));
  } else {
    float land = rough((kind == 3 ? 1.6 : 2.6) * skin + own.w);
    if (kind == 3) {
      tone *= mix(1.0, 0.86 + 0.28 * noise(vec3(1.0, 5.0 * skin.y, own.w)), fine);
      tone = mix(tone, vec3(1.0), 0.35 * fine * smoothstep(0.58, 0.75, rough(vec3(2.0 * skin.x, 9.0 * skin.y, 2.0 * skin.z) + own.w)));
      gloss = 0.25;
    } else {
      tone *= mix(1.0, mix(0.45, 1.35, smoothstep(0.32, 0.66, land)), fine);
      gloss = 0.18 * (1.0 - smoothstep(0.4, 0.5, land));
    }
  }
  float facing = dot(n, sunward);
  float day = above ? smoothstep(-0.05, 0.12, facing) * (0.62 + 0.38 * facing) : smoothstep(-0.22, 1.05, facing);
  if (ringed) {
    // The shadow of the rings on the planet.
    vec3 q = vec3(turned(n.xy, -LEAN), n.z);
    vec3 to = vec3(turned(sunward.xy, -LEAN), sunward.z);
    vec3 pole = vec3(0.0, -sqrt(1.0 - DOWN * DOWN), DOWN);
    float t = -dot(q, pole) / dot(to, pole);
    if (t > 0.0) day *= 1.0 - 0.75 * ringAt(SATURN * SATURN_WIDE * length(q + t * to), 0.01);
  }
  vec3 half_ = normalize(sunward + vec3(0.0, 0.0, 1.0));
  vec3 face = tone * ((above ? 0.09 : 0.24) + (above ? 1.1 : 0.92) * day) + gloss * pow(max(0.0, dot(n, half_)), 24.0) * day;
  // A thin shine of air at the edge that faces the light.
  float rim = pow(1.0 - n.z, 2.5);
  vec3 air = mix(own.rgb, vec3(0.62, 0.80, 1.0), kind == 3 || kind == 2 || kind == 10 || kind > 11 ? 0.55 : 0.15);
  face += air * rim * ((above ? 0.03 : 0.10) + 0.62 * day);
  face = 1.12 * face / (1.0 + 0.25 * face * face); // soft, so that nothing burns out
  vec4 result = vec4(min(face, 1.0), 1.0) * inside;
  float veil = exp(-9.0 * max(0.0, d - 1.0)) * smoothstep(-0.2, 0.9, facing) * 0.42 * (1.0 - smoothstep(0.2, 0.33, d - 1.0));
  result += vec4(air, 1.0) * veil * (1.0 - inside);
  if (ringed) {
    vec2 q = turned(p, -LEAN);
    float r = length(vec2(q.x, q.y / DOWN));
    float dense = ringAt(SATURN * SATURN_WIDE * r, 2.0 * SATURN * edge);
    vec3 spot = vec3(q, q.y / DOWN * sqrt(1.0 - DOWN * DOWN));
    vec3 to = vec3(turned(sunward.xy, -LEAN), sunward.z);
    float along = dot(spot, to);
    float lit = along < 0.0 ? mix(0.06, 1.0, smoothstep(0.93, 1.05, length(spot - along * to))) : 1.0;
    vec4 ring = vec4(mix(own.rgb, vec3(0.95, 0.86, 0.70), 0.5) * lit * 1.05, 1.0) * dense;
    result = q.y > 0.0 ? ring + result * (1.0 - ring.a) : result + ring * (1.0 - result.a);
  }
  if (kind > 10) {
    // p counts in widths of the planet here, own.w in 100,000 km for one radius.
    float behind = dot(p, sunward.xy);
    float lit = behind < 0.0 ? mix(0.08, 1.0, smoothstep(0.96, 1.04, length(vec3(p, 0.0) - behind * sunward))) : 1.0;
    float wide = wideOf(kind) * own.w;
    float pixel = ratio * own.w / body.z;
    vec4 ring = kind == 11 ? vec4(mix(own.rgb, vec3(0.95, 0.86, 0.70), 0.5) * 1.05, 1.0) * ringAt(length(p) * wide, edge * wide) : kind == 12 ? uranusRings(length(p) * wide, pixel) : neptuneRings(length(p) * wide, pixel);
    ring.rgb *= lit;
    result += ring * (1.0 - result.a);
  }
  return result;
}

vec4 nucleus(vec2 p, float edge, float fine) {
  p = spun(p);
  float angle = atan(p.y, p.x);
  float shape = 0.62 * (0.93 + 0.13 * sin(2.0 * angle + 0.6) + 0.07 * sin(3.0 * angle + 2.0));
  float d = length(p) / shape;
  vec3 n = vec3(p / shape, sqrt(max(0.0, 1.0 - d * d)));
  vec3 to = normalize(sun.xyz);
  to.xy = spun(to.xy);
  float day = smoothstep(-0.1, 0.9, dot(n, to) + fine * 0.6 * (rough(4.0 * n + own.w) - 0.5));
  return vec4(own.rgb * (0.75 + 0.75 * day), 1.0) * (1.0 - smoothstep(1.0 - edge, 1.0 + edge, d));
}

void main() {
  int kind = int(body.w);
  vec2 p = kind == 9 ? turned(at, JUPITER_LEAN) / PRESSED : at / wideOf(kind); // Jupiter is wider than it is tall
  if (kind == 5) p = turned(turned(at, -LEAN) / vec2(SATURN_WIDE, SATURN_TALL), LEAN); // and Saturn even more
  float d = length(p);
  float edge = 0.8 / body.z;
  float fine = detail * smoothstep(3.5, 11.0, body.z / ratio); // a small disc has no room for a pattern
  color = kind < 2 ? star(p, d, edge, fine, kind == 1) : kind == 6 ? nucleus(p, edge, fine) : planet(p, d, edge, fine, kind);
}`;

// Asteroids and brown dwarfs have a program of their own. A program is built when it is first used, and without a graphics
// card that takes a second or two, so a map without them does not have to wait for them.
const RARE = `${HEAD}
// A tumbling lump of rock with craters. Its outline changes as it turns.
vec4 stone(vec2 p, float d, float edge, float fine) {
  vec3 limb = vec3(p / max(d, 1e-3), 0.0);
  limb.xy = turned(limb.xy, 0.5);
  limb.xz = spun(limb.xz);
  float shape = inversesqrt(dot(limb * limb, vec3(1.0, 2.0, 1.5))) * (0.88 + 0.30 * noise(1.7 * limb + own.w));
  float far = d / shape;
  float inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, far);
  vec3 n = vec3(p / shape, sqrt(max(0.0, 1.0 - far * far)));
  vec3 skin = n;
  vec3 to = normalize(sun.xyz);
  skin.xy = turned(skin.xy, 0.5); to.xy = turned(to.xy, 0.5);
  skin.xz = spun(skin.xz); to.xz = spun(to.xz);
  float bumps = 0.0;
  vec3 lean = vec3(0.0);
  if (fine > 0.0 && inside > 0.0) {
    vec3 q = 3.4 * skin + own.w;
    float here = rough(q);
    lean += 1.6 * (here - vec3(rough(q + vec3(0.12, 0.0, 0.0)), rough(q + vec3(0.0, 0.12, 0.0)), rough(q + vec3(0.0, 0.0, 0.12))));
    bumps = here - 0.5;
    for (uint i = 0u; i < 12u; i++) {
      uint k = i * 7u + uint(own.w * 10.0) * 31u;
      vec3 middle = normalize(vec3(chance(k + 1u), chance(k + 2u), chance(k + 3u)) - 0.5);
      float wide = 0.13 + 0.30 * chance(k + 4u) * chance(k + 5u);
      vec3 from = skin - middle;
      float r = length(from) / wide;
      lean += from / max(length(from), 1e-3) * (0.9 * exp(-9.0 * (r - 1.12) * (r - 1.12)) - 0.95 * smoothstep(0.1, 0.8, r) * (1.0 - smoothstep(0.85, 1.05, r)));
      bumps -= 0.22 * (1.0 - smoothstep(0.7, 1.0, r));
    }
  }
  float day = smoothstep(-0.12, 1.0, dot(normalize(skin + fine * lean), to));
  vec3 face = own.rgb * (1.0 + 0.7 * fine * bumps) * (0.13 + 1.05 * day);
  return vec4(min(face, 1.0), 1.0) * inside;
}

// A brown dwarf glows by itself. Patchy clouds hide the hotter gas below them.
vec4 ember(vec2 p, float d, float edge, float fine) {
  float inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, d);
  float z = sqrt(max(0.0, 1.0 - d * d));
  vec3 skin = vec3(p, z);
  skin.xy = turned(skin.xy, 0.3);
  skin.xz = spun(skin.xz);
  float bend = fine * 0.22 * (rough(vec3(2.6 * skin.x, 6.0 * skin.y, 2.6 * skin.z + 0.04 * time) + own.w) - 0.5);
  float belt = noise(vec3(5.5 * (skin.y + bend), own.w, 2.0)) * 0.6 + noise(vec3(13.0 * (skin.y + bend), own.w, 5.0)) * 0.4;
  float patches = mix(0.5, rough(vec3(2.1 * skin.x, 4.6 * skin.y, 2.1 * skin.z + 0.03 * time) + own.w + 3.0), fine);
  float open = smoothstep(0.42, 0.72, 0.5 * belt + 0.6 * patches);
  vec3 deep = own.rgb * vec3(0.55, 0.30, 0.42);
  vec3 face = mix(deep, own.rgb * vec3(1.15, 1.0, 0.85), smoothstep(0.1, 0.8, belt));
  face = mix(face, vec3(1.0, 0.72, 0.42), 0.75 * open * dot(own.rgb, vec3(0.6)));
  face *= 0.35 + 0.80 * pow(z, 0.6);
  float out_ = max(0.0, d - 1.0);
  vec3 halo = own.rgb * own.rgb * (0.75 * exp(-5.0 * out_)) * (1.0 - smoothstep(0.6, 1.2, out_));
  return mix(vec4(halo, max(halo.r, max(halo.g, halo.b))), vec4(min(1.15 * face, 1.0), 1.0), inside);
}

void main() {
  float d = length(at);
  float edge = 0.8 / body.z;
  float fine = detail * smoothstep(3.5, 11.0, body.z / ratio);
  color = int(body.w) == 7 ? stone(at, d, edge, fine) : ember(at, d, edge, fine);
}`;

// Two tails of drifting grains: dust spread out in a fan that falls behind, gas in thin straight rays.
const TAILS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 size;
uniform float share; // pixels of the surface for one of the map
uniform vec2 head;
uniform vec2 away;     // straight away from the light
uniform float lean;    // to which side the dust falls back
uniform float reach;   // pixels
uniform float radius;  // pixels
uniform float ratio;
uniform float time;
uniform float awake;
uniform float kind;    // 0 dust, 1 gas, 2 the cloud around the nucleus
uniform float number;
uniform float grain;
uniform float strength;
out vec3 light;
${NOISE}
float bell(uint n) { return chance(n) + chance(n + 1u) + chance(n + 2u) - 1.5; }
void main() {
  uint id = uint(gl_VertexID) + uint(number) * 100003u;
  float pace = 0.05 + 0.05 * chance(id * 5u + 1u);
  float age = fract(time * pace * (kind == 1.0 ? 2.2 : 1.0) + chance(id * 5u + 2u));
  vec2 side = vec2(-away.y, away.x);
  vec2 at;
  float width = grain;
  if (kind == 0.0) {
    float s = pow(age, 1.25);
    float push = 0.45 + 0.55 * chance(id * 7u + 3u);           // light pushes small grains harder than large ones
    float stripe = floor(9.0 * chance(id * 7u + 4u)) / 9.0;
    push = mix(push, 0.45 + 0.55 * stripe, 0.55);
    float along = s * push;
    float fall = lean * (0.62 * pow(s, 1.5) * (1.55 - push) + 0.05 * s);
    float spread = (0.35 * radius + 0.085 * reach * s) * bell(id * 11u + 5u);
    at = away * along * reach + side * (fall * reach + spread);
    float fade = smoothstep(0.0, 0.05, age) * pow(1.0 - age, 1.4);
    light = mix(vec3(1.0, 0.90, 0.70), vec3(0.95, 0.62, 0.38), s) * fade * (0.6 + 0.8 * chance(id + 17u));
    width *= 1.0 + 1.6 * s;
    light /= (1.0 + 1.6 * s);
  } else if (kind == 1.0) {
    float ray = floor(7.0 * chance(id * 13u + 1u)) - 3.0;
    float s = age;
    float wave = sin(9.0 * s - 1.3 * time + ray) * 0.012 + sin(21.0 * s - 2.1 * time + 2.0 * ray) * 0.005;
    float across = ray * (0.10 * radius + 0.013 * reach * s) + bell(id * 11u + 9u) * (0.16 * radius + 0.010 * reach * s);
    at = away * s * reach * 1.25 + side * (across + wave * reach * s);
    float knots = 0.55 + 0.75 * pow(0.5 + 0.5 * sin(16.0 * s - 2.6 * time + 1.7 * ray), 2.0);
    light = mix(vec3(0.62, 0.84, 1.0), vec3(0.22, 0.42, 1.0), smoothstep(0.0, 0.8, s)) * pow(1.0 - s, 1.2) * smoothstep(0.0, 0.03, s) * knots;
  } else {
    float far = pow(chance(id * 3u + 7u), 2.2) * radius * (1.6 + 2.2 * awake);
    float turn = 6.2831853 * chance(id * 3u + 8u);
    // Pushed back by the light, so that the front is round and sharp.
    at = far * vec2(cos(turn), sin(turn));
    at += away * 0.30 * far * (1.0 + dot(at, away) / max(far, 1e-3));
    light = mix(vec3(0.95, 1.0, 0.95), vec3(0.50, 0.88, 0.76), smoothstep(0.0, 1.0, far / (3.0 * radius))) * (1.0 - smoothstep(1.2, 3.9, far / radius)) * (0.7 + 0.3 * sin(2.0 * time + 6.28 * chance(id)));
  }
  light *= strength * awake;
  vec2 pixels = head + at;
  gl_Position = vec4(2.0 * pixels.x / size.x - 1.0, 1.0 - 2.0 * pixels.y / size.y, 0.0, 1.0);
  gl_PointSize = width * share;
}`;

const GRAIN = `#version 300 es
precision mediump float;
in vec3 light;
out vec4 color;
void main() {
  vec2 from = 2.0 * gl_PointCoord - 1.0;
  float far = dot(from, from);
  if (far > 1.0) discard;
  vec3 shine = light * exp(-3.0 * far) * (1.0 - far);
  color = vec4(shine, max(shine.r, max(shine.g, shine.b)));
}`;

register("bodies", (gl) => {
  const made = { faces: build(gl, quad(REACH), SURFACE), rare: build(gl, quad(REACH), RARE), gas: build(gl, quad([1, 1, 1, 1]), cloudsShader(PATTERNS)),
    compact: build(gl, quad(COMPACT_REACH), compactShader(PATTERNS)), tails: build(gl, TAILS, GRAIN), empty: gl.createVertexArray(), ground: groundTexture(gl) };
  return { ...made, list: listOf(gl, [4, 4, 4]) };
});

const numberOf = (id) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 997, 7);

const glyphOf = (body) => body.glyph ?? (body.mass >= 0.1 ? "star" : "rocky");
const isCompact = (body) => glyphOf(body) in COMPACT;
export const glows = (body) => glyphOf(body) in KINDS || isCompact(body) || isCloud(body);

const spin = createSpin();
// Red giants swell and shrink, Betelgeuse in about 400 days. Here by a few percent.
const swell = (body, time) => (glyphOf(body) === "giant" ? 1 + 0.035 * Math.sin(0.7 * time + numberOf(body.id)) : 1);

// Grains of a comet: which tail, how many, how wide in pixels of the page, and how bright. The wide ones are a soft glow.
const GRAINS = [[0, 9000, 1.6, 0.22], [0, 700, 13, 0.05], [1, 4200, 1.4, 0.34], [1, 420, 9, 0.055], [2, 2600, 1.8, 0.13], [2, 90, 12, 0.11], [2, 14, 26, 0.10]];
const FEWER = 4; // times fewer grains in the simple drawing, each twice as wide

// Quads of one kind of drawing, in rows of numbers.
function drawRows(gl, program, list, rows, values) {
  if (!rows.length) return;
  gl.bindVertexArray(list.array);
  gl.bindBuffer(gl.ARRAY_BUFFER, list.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows.flat()), gl.STREAM_DRAW);
  program.use(values);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rows.length);
}

// Gas that a star threw off before it became a black hole. It lies under the hole, so it is drawn before it.
const underHole = (body) => body.shell && body.glyph === "black-hole";
export function drawShells(context, bodies, camera, { ratio, time, scaleOf = () => ratio, simple = false }) {
  const shells = bodies.filter(underHole);
  if (!shells.length) return;
  const { gl, size, show, tools } = surfaceFor(context.canvas, "bodies", { cover: 0, simple });
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  drawRows(gl, tools.gas, tools.list, shells.map((body) => shellRow(body, worldToScreen(body.position, camera, size), scaleOf(body, true), numberOf(body.id) / 10)), { size: [size.width, size.height], time, ratio, detail: simple ? 0 : 1 });
  show(context);
}

// sun: the place of a Sun far outside the map, which then lights exactly the half of a body that faces it.
// scaleOf: pixels for one of the drawing where it is not as large as its body, for tails and thrown-off gas (second argument true).
// days: the clock of the map, where bodies turn by it. lit: whether stars light the other bodies. simple: for a slow device, with fewer pixels, fewer grains and without patterns.
// bare: every star exactly as wide as asked for, without a glow and without swelling, where widths are compared.
export function drawBodies(context, bodies, camera, { ratio, time, radiusOf, scaleOf = () => ratio, lit = true, days = null, sun = null, simple = false, bare = false }) {
  const clouds = bodies.filter(isCloud);
  const compact = bodies.filter(isCompact);
  const mine = bodies.filter((body) => glyphOf(body) in KINDS);
  const shells = bodies.filter((body) => body.shell && !underHole(body));
  if (!mine.length && !compact.length && !clouds.length && !shells.length) return;
  const { gl, share, size, show, tools } = surfaceFor(context.canvas, "bodies", { cover: 0, simple });
  const { faces, rare, gas, compact: remnants, tails, empty, ground, list } = tools;
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const area = [size.width, size.height];
  const angleOf = spin([...mine, ...compact], time, days);
  const lamps = lit ? lampsOf(bodies) : [];

  const rows = mine.map((body) => {
    const { x, y } = worldToScreen(body.position, camera, size);
    const glyph = glyphOf(body);
    const shines = KINDS[glyph] < 2;
    const others = shines ? [] : lamps.filter(({ id }) => id !== body.id);
    const blown = others.length ? tailOf(others, body) : null;
    const found = blown && { away: onScreen(blown.away), lean: -blown.lean };
    const radius = radiusOf(body) * (bare ? 1 : swell(body, time));
    // Without a star on the map the light comes from the upper left, as in the plain drawing.
    const light = found ? [-found.away.x, -found.away.y, HEIGHT] : [-0.6, -0.6, 0.7];
    const facing = sun && !shines && !found ? [sun.x - body.position.x, body.position.y - sun.y, 0] : light;
    const row = [x, y, radius, KINDS[glyph], ...rgb(body.color ?? "#e6edf5"), body.km ? body.km / 1e5 : numberOf(body.id) / 10, ...facing, angleOf(body)];
    if (glyph !== "comet" || !(body.progress > 0)) return row;
    const { away, lean } = found ?? { away: { x: 0.83, y: -0.56 }, lean: 0.8 };
    const base = {
      size: area, share, head: [x, y], away: [away.x, away.y], lean, radius, ratio, time, number: numberOf(body.id),
      reach: TAIL * scaleOf(body) * body.progress ** 0.6, awake: Math.min(1, 0.35 + body.progress)
    };
    gl.bindVertexArray(empty);
    for (const [kind, count, grain, strength] of GRAINS) {
      const thin = simple && count > 1000;
      tails.use({ ...base, kind, grain: grain * ratio * (thin ? 2 : 1), strength });
      gl.drawArrays(gl.POINTS, 0, thin ? count / FEWER : count);
    }
    return row;
  });
  const values = { size: area, time, ratio, detail: simple ? 0 : 1, bare: bare ? 1 : 0 };
  const at = (body) => worldToScreen(body.position, camera, size);
  drawRows(gl, gas, list, [
    ...shells.map((body) => shellRow(body, at(body), scaleOf(body, true), numberOf(body.id) / 10)),
    ...clouds.map((body) => rowOf(body, at(body), radiusOf(body), scaleOf(body), rgb(body.color), numberOf(body.id) / 10))
  ], values);
  gl.bindTexture(gl.TEXTURE_2D, ground);
  drawRows(gl, faces, list, rows.filter((row) => !RARELY.has(row[3])), values);
  drawRows(gl, rare, list, rows.filter((row) => RARELY.has(row[3])), values);
  drawRows(gl, remnants, list, compact.map((body) => {
    const { x, y } = at(body);
    return [x, y, radiusOf(body), COMPACT[glyphOf(body)], ...rgb(body.color), numberOf(body.id) / 10, 0, 0, 1, angleOf(body)];
  }), values);
  show(context);
}
