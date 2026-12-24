// The five nebulae drawn by the graphics card. Their size, brightness and age come from simulation/nebulae.js.
// A drawing: shapes and colors roughly follow the known pictures, every thread, swirl and small star is invented,
// and so is the slow shimmer. Real gas needs years to move that far.
import { NEBULAE } from "../simulation/nebulae.js";
import { PATTERNS } from "./bodies-glow.js";
import { build, register, surfaceFor } from "./surface.js";

// How far each drawing reaches, in radii of the nebula.
export const REACH = { crab: 1.12, ring: 2.1, orion: 1.7, tarantula: 1.6, pillars: 2.2 };

const WHOLE = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec2 middle;
uniform float unit; // pixels for one radius of the nebula
uniform float reach;
out vec2 at;
void main() {
  at = reach * (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0);
  vec2 pixels = middle + at * unit;
  gl_Position = vec4(2.0 * pixels.x / size.x - 1.0, 1.0 - 2.0 * pixels.y / size.y, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
in vec2 at;
uniform float time;
uniform float detail; // 0 for the simple drawing
uniform float light;
uniform float left; // of the pillars, from 1 to 0
uniform float front; // 1 for the dust in front of the stars
out vec4 color;
${PATTERNS}
float spot(ivec2 p) { return chance(uint(p.x) * 73856093u ^ uint(p.y) * 19349663u); }
float flatNoise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(spot(i), spot(i + ivec2(1, 0)), f.x), mix(spot(i + ivec2(0, 1)), spot(i + ivec2(1, 1)), f.x), f.y);
}
const mat2 NEXT = mat2(1.62, 1.22, -1.22, 1.62); // each layer is twice as fine and turned, so that no grid is seen
float swirls(vec2 p, int layers) {
  float sum = 0.0, weight = 0.5, total = 0.0;
  for (int i = 0; i < layers; i++) { sum += weight * flatNoise(p); total += weight; weight *= 0.52; p = NEXT * p + 7.3; }
  return sum / total;
}
// Bright threads instead of soft swirls.
float ridges(vec2 p, int layers) {
  float sum = 0.0, weight = 0.5, total = 0.0, before = 1.0;
  for (int i = 0; i < layers; i++) {
    float a = 1.0 - abs(2.0 * flatNoise(p) - 1.0); a *= a;
    sum += weight * a * before; total += weight; before = 0.35 + 0.65 * a; weight *= 0.55; p = NEXT * p + 3.1;
  }
  return sum / total;
}
int fine(int layers) { return detail > 0.0 ? layers : max(2, layers - 2); }
void show(vec3 sum, float cover) {
  vec3 seen = 1.0 - exp(-sum * light); // soft, so that nothing burns out
  color = vec4(seen, clamp(max(cover * light, max(seen.r, max(seen.g, seen.b)) * 0.6), 0.0, 1.0));
}`;

const DRAWINGS = {
  // Shells of threads around a blue glow. Each point of the sky looks through the front and the back of three shells.
  crab: `
float web(vec3 p) {
  vec3 bent = p + 0.55 * vec3(noise(1.7 * p + 3.0), noise(1.7 * p + 9.0), noise(1.7 * p + 15.0));
  float a = 1.0 - abs(2.0 * noise(1.5 * bent) - 1.0);
  float b = 1.0 - abs(2.0 * noise(3.3 * bent + 5.0) - 1.0);
  float c = detail > 0.0 ? 1.0 - abs(2.0 * noise(7.1 * bent + 1.0) - 1.0) : 0.6;
  float where = smoothstep(0.38, 0.66, noise(1.1 * p + 30.0)); // in bunches, not everywhere
  return (pow(a, 12.0) * (0.25 + 1.1 * b * c) + 0.7 * pow(b, 10.0) * a * (0.3 + c) + 0.35 * pow(c, 8.0) * a * b) * (0.18 + 1.15 * where);
}
void main() {
  vec2 q = turned(at, 0.65);
  q.y /= 0.68;
  float d = length(q);
  vec2 way = q / max(d, 1e-3);
  float edge = 0.86 + 0.22 * (noise(vec3(2.2 * way, 4.0)) - 0.3) + 0.07 * noise(vec3(7.0 * way, 2.0));
  float r = d / edge;
  if (r > 1.0) discard;
  float fibres = ridges(vec2(3.2 * q.x + 1.4 * q.y, 5.0 * q.y - q.x) + 0.6 * swirls(3.0 * q, 2) + 0.02 * time, fine(4));
  float inside = 1.0 - smoothstep(0.45, 1.0, r);
  vec3 sum = mix(vec3(0.15, 0.30, 0.74), vec3(0.55, 0.74, 1.0), exp(-4.0 * r * r)) * inside * (0.5 + 1.0 * fibres);
  for (int shell = 0; shell < 3; shell++) {
    float far = 1.0 - 0.2 * float(shell);
    if (r > far) break;
    float deep = sqrt(far * far - r * r);
    float limb = min(2.0, far / (deep + 0.35 * far)) * smoothstep(0.12, 0.45, deep / far);
    for (int side = -1; side < 2; side += 2) {
      vec3 place = vec3(way * r, float(side) * deep) * 2.6 / far + 11.0 * float(shell);
      float thread = web(place);
      float kind = noise(1.3 * place + 21.0);
      vec3 tint = mix(vec3(1.0, 0.34, 0.16), vec3(1.0, 0.66, 0.34), smoothstep(0.3, 0.6, kind));
      tint = mix(tint, vec3(0.42, 0.86, 0.66), 0.75 * smoothstep(0.62, 0.78, kind));
      sum += tint * thread * limb * (side > 0 ? 1.25 : 0.7) * (1.0 - 0.18 * float(shell)) * (1.0 - smoothstep(0.93, 1.0, r));
    }
  }
  // Around the pulsar: rings of light that run outwards, and a jet. In the sky a new wave leaves about once a year.
  vec2 near = turned(at, -0.9);
  float oval = length(vec2(near.x, near.y / 0.42));
  float waves = pow(0.5 + 0.5 * sin(95.0 * oval - 1.3 * time + 2.0 * noise(vec3(9.0 * near, 1.0))), 3.0);
  sum += vec3(0.65, 0.82, 1.0) * smoothstep(0.03, 0.07, oval) * exp(-pow(oval / 0.15, 2.0)) * (0.25 + 0.8 * waves);
  float jet = exp(-pow((near.x + 0.02 * sin(22.0 * near.y)) / (0.008 + 0.06 * abs(near.y)), 2.0)) * smoothstep(0.26, 0.03, abs(near.y));
  sum += vec3(0.6, 0.8, 1.0) * 0.6 * jet;
  show(1.35 * sum, 0.35 * inside);
}`,
  // A thick barrel seen from its end: oxygen inside, nitrogen and hydrogen outside, small dark knots, and an old faint halo.
  ring: `
void main() {
  vec2 q = turned(at, -0.5);
  q.y /= 0.76;
  float d = length(q);
  if (d > 2.0) discard;
  vec2 way = q / max(d, 1e-3);
  float uneven = 0.12 * (noise(vec3(1.6 * way, 3.0)) - 0.5) + 0.05 * (noise(vec3(5.0 * way, 8.0)) - 0.5) + 0.05 * way.x * way.x;
  float r = d + uneven;
  float rays = noise(vec3(15.0 * way, 1.5 * r)) * 0.6 + 0.4 * noise(vec3(34.0 * way, 2.0 * r + 5.0));
  float strands = ridges(vec2(4.0 * q) + 0.9 * swirls(3.0 * q + 4.0, 3), fine(5));
  float mist = swirls(3.2 * q + 0.015 * time, fine(4));
  vec3 sum = vec3(0.10, 0.34, 0.62) * (1.0 - smoothstep(0.35, 0.8, r)) * (0.35 + 0.75 * mist);
  sum += vec3(0.16, 0.66, 0.62) * exp(-pow((r - 0.56) / 0.17, 2.0)) * (0.35 + 0.9 * strands + 0.3 * mist);
  sum += vec3(0.86, 0.84, 0.42) * exp(-pow((r - 0.72) / 0.085, 2.0)) * (0.25 + 1.1 * strands + 0.35 * rays);
  sum += vec3(1.0, 0.46, 0.16) * exp(-pow((r - 0.86) / 0.085, 2.0)) * (0.3 + 1.0 * strands + 0.7 * rays);
  sum += vec3(0.86, 0.16, 0.12) * exp(-pow((r - 0.98) / 0.075, 2.0)) * (0.25 + 1.0 * rays + 0.5 * strands);
  // Dark knots, mostly in the bright part, with tails that point away from the star.
  if (detail > 0.0) {
    vec2 polar = vec2(atan(q.y, q.x) * 17.0, 13.0 * r);
    ivec2 home = ivec2(floor(polar));
    vec2 inner = fract(polar) - 0.5;
    float own = spot(home + 40);
    vec2 off = inner - 0.5 * vec2(spot(home + 7) - 0.5, spot(home + 19) - 0.5);
    float knot = exp(-pow(off.x / 0.09, 2.0) - pow(off.y / (off.y > 0.0 ? 0.3 : 0.08), 2.0)) * step(0.62, own);
    sum *= 1.0 - 0.42 * knot * smoothstep(0.5, 0.62, r) * (1.0 - smoothstep(0.92, 1.0, r));
  }
  // The halo: gas the star let go earlier, in loops.
  float loops = 0.0;
  for (int i = 0; i < 2; i++) {
    float far = 1.28 + 0.3 * float(i);
    float wave = far + 0.14 * (noise(vec3((4.0 + 2.0 * float(i)) * way, 12.0 + float(i))) - 0.5) + 0.05 * abs(sin(4.0 * atan(q.y, q.x) + float(i)));
    loops += (1.0 - 0.4 * float(i)) * (0.5 * exp(-pow((d - wave) / 0.05, 2.0)) + 0.6 * smoothstep(wave - 0.5, wave, d) * step(d, wave));
  }
  sum += vec3(0.62, 0.13, 0.13) * loops * (0.04 + 0.75 * rays * strands + 0.25 * mist * mist) * smoothstep(0.95, 1.1, r);
  show(1.35 * sum, 0.3 * (1.0 - smoothstep(0.9, 1.1, r)));
}`,
  // A bowl lit from inside: the star shows the relief of its walls. A dark bay reaches in, and a bright bar crosses below.
  orion: `
float wall(vec2 p) {
  vec2 bent = p + 0.62 * vec2(swirls(1.5 * p + 5.0, 3), swirls(1.5 * p + 19.0, 3)) + 0.012 * vec2(time, 0.4 * time) * 0.3;
  return 0.8 * swirls(2.3 * bent + 2.0, fine(6)) + 0.2 * ridges(1.7 * bent + 8.0, 3);
}
void main() {
  float d = length(at);
  if (d > 1.6) discard;
  vec2 home = at / max(d, 1e-3);
  float high = wall(at);
  float slope = (high - wall(at - 0.055 * home)) / 0.055; // rising away from the star: turned to its light
  float lit = clamp(0.62 + 0.24 * slope, 0.12, 1.5);
  float wide = d * (1.0 + 0.2 * at.x * step(0.0, at.x)) + 0.75 * (0.5 - high);
  float edge = (1.0 - smoothstep(0.72, 1.3, wide)) * (1.0 - smoothstep(0.95, 1.5, d));
  float near = exp(-pow(d / 0.5, 2.0));
  float rim = exp(-pow((wide - 0.86) / 0.10, 2.0));
  float inward = -0.55 * at.x - 0.83 * at.y;
  float across = 0.83 * at.x - 0.55 * at.y + 0.5 * (high - 0.45);
  float bay = smoothstep(0.10, 0.26, inward + 0.45 * (high - 0.45)) * exp(-pow(across / (0.05 + 0.24 * max(0.0, inward)), 2.0));
  float along = 0.72 * at.x + 0.69 * at.y;
  float bar = exp(-pow((-0.69 * at.x + 0.72 * at.y - 0.3 + 0.16 * (high - 0.45)) / 0.024, 2.0) - pow(along / 0.26, 2.0));
  vec3 cool = mix(vec3(0.16, 0.13, 0.42), vec3(0.72, 0.20, 0.36), smoothstep(0.35, 0.62, high));
  vec3 tint = mix(cool, vec3(1.0, 0.50, 0.42), near * 0.8 + 0.25 * rim);
  tint = mix(tint, vec3(0.62, 0.95, 0.90), 0.75 * exp(-pow(d / 0.24, 2.0)));
  float veil = ridges(2.1 * at + 1.1 * high + 5.0 + 0.004 * time, fine(6)); // thin threads of light in front
  vec3 sum = tint * edge * (0.10 + lit * (0.14 + 1.5 * high * high)) * (0.6 + 1.7 * near + 0.7 * rim) * (0.6 + 1.15 * veil);
  sum += mix(vec3(0.20, 0.42, 0.60), vec3(1.0, 0.5, 0.45), near) * edge * 0.55 * veil * veil * (0.5 + near);
  sum += vec3(1.0, 0.62, 0.36) * bar * (0.35 + 0.8 * lit);
  sum += vec3(0.75, 0.9, 1.0) * 0.55 * exp(-pow(d / 0.10, 2.0));
  float dust = smoothstep(0.48, 0.66, swirls(2.9 * at + 31.0, fine(5))) * (1.0 - near);
  sum *= (1.0 - 0.86 * bay * (1.0 - 0.7 * exp(-pow(d / 0.16, 2.0)))) * (1.0 - 0.6 * dust);
  sum += vec3(0.5, 0.2, 0.12) * bay * (1.0 - bay) * lit * 0.5 * edge; // its edge glows
  show(1.75 * sum, 0.8 * edge);
}`,
  // Threads like the legs of a spider around a cavity that the young cluster has blown.
  tarantula: `
float gas(vec2 p) {
  vec2 bent = p + 0.85 * vec2(swirls(1.8 * p + 3.0, 4), swirls(1.8 * p + 14.0, 4)) + 0.003 * time;
  return 0.55 * ridges(1.45 * bent + 6.0, 4) + 0.45 * swirls(2.6 * bent, fine(6));
}
void main() {
  float d = length(at);
  if (d > 1.58) discard;
  vec2 home = at / max(d, 1e-3);
  float high = gas(at);
  float lit = clamp(0.65 + 0.16 * (high - gas(at - 0.05 * home)) / 0.05, 0.15, 1.5);
  float soft = swirls(turned(2.1 * at, 0.6) + 9.0 + 0.8 * high, 4);
  vec2 along = at + 0.75 * vec2(swirls(1.6 * at + 22.0, 3), swirls(1.6 * at + 33.0, 3));
  float veil = ridges(turned(1.5 * along, 0.9) + 2.0, fine(6));
  float edge = 1.0 - smoothstep(0.55, 1.4, d + 0.6 * (0.5 - soft) + 0.9 * (0.42 - veil) * smoothstep(0.3, 0.9, d));
  edge *= 1.0 - smoothstep(1.05, 1.56, d);
  vec2 hole = (at - vec2(0.05, -0.03)) / vec2(1.25, 1.0);
  float round_ = length(hole) + 0.42 * (soft - 0.5) + 0.25 * (high - 0.4);
  float cavity = smoothstep(0.12, 0.30, round_);
  float wall = exp(-pow((round_ - 0.29) / 0.075, 2.0));
  float near = exp(-pow(d / 0.55, 2.0));
  float legs = 0.8 * pow(high, 1.5) + 2.6 * veil * veil;
  vec3 tint = mix(vec3(0.46, 0.09, 0.12), vec3(1.0, 0.42, 0.20), smoothstep(0.12, 0.5, veil));
  tint = mix(tint, vec3(0.24, 0.62, 0.78), smoothstep(0.46, 0.66, soft) * (0.35 + 0.55 * near));
  tint = mix(tint, vec3(1.0, 0.84, 0.66), 0.65 * wall);
  vec3 sum = tint * edge * cavity * (0.07 + legs * lit) * (0.7 + 1.3 * near + 1.2 * wall);
  sum += vec3(0.32, 0.55, 0.95) * (0.34 * exp(-pow(d / 0.2, 2.0)) + 0.5 * exp(-pow(d / 0.05, 2.0)));
  float dust = smoothstep(0.5, 0.68, swirls(3.3 * at + 40.0, fine(5)));
  sum *= 1.0 - 0.6 * dust * (1.0 - 0.6 * near);
  show(1.7 * sum, 0.75 * edge);
}`,
  // Towers of dust in front of glowing gas. The star stands at the upper right: it lights their edges, and gas streams off them.
  // Units: the height of the tallest pillar today. The base lies 0.5 below the middle.
  pillars: `
const vec2 STAR = vec2(0.52, -0.46);
// The larger of two, without a crease where they meet.
float joined(float a, float b) { float h = max(0.35 - abs(a - b), 0.0) / 0.35; return max(a, b) + 0.0875 * h * h; }
// How deep a point lies inside the dust: below 0 outside.
float solid(vec2 p) {
  float y = (0.5 - p.y) / max(left, 1e-3); // 0 at the base, 1 at the highest tip
  float hill = 0.47 - 0.13 * (swirls(vec2(2.2 * p.x + 5.0, 1.0), 4) - 0.5) - 0.06 * exp(-pow((p.x + 0.2) / 0.4, 2.0));
  float ground = 6.0 * (p.y - hill);
  if (y > 1.25 || (abs(p.x) > 0.75 && ground < -1.5)) return -3.0; // open sky, nothing to work out
  float bend = swirls(vec2(2.1 * p.x + 3.0, 2.6 * y), 2) - 0.5;
  float rough = swirls(vec2(8.0 * p.x + 5.0 * y + 8.0, 7.0 * y - 3.0 * p.x + 4.0) + bend, fine(6)) - 0.5;
  const vec4 towers[4] = vec4[4](vec4(-0.31, 0.135, 0.10, 0.97), vec4(0.06, 0.092, 0.15, 0.70), vec4(0.33, 0.075, 0.12, 0.47), vec4(-0.15, 0.05, 0.02, 0.30));
  float inside = -3.0;
  for (int i = 0; i < 4; i++) {
    vec4 tower = towers[i]; // where, half as wide, how it leans, how high
    float down = 1.0 - y / tower.w; // 0 at its tip, 1 at the base
    float center = tower.x + tower.z * (0.5 - down) + 0.16 * bend;
    if (left <= 0.0 || down < -0.4 || abs(p.x - center) > 4.0 * tower.y) continue;
    float lumps = 0.5 + 0.75 * flatNoise(vec2(19.0 * tower.x + 7.0, 5.0 * y)) + 0.45 * flatNoise(vec2(11.0 * tower.x + 2.0, 13.0 * y));
    float wide = tower.y * (0.42 + 1.0 * pow(max(down, 0.0), 1.5)) * lumps * min(1.0, sqrt(max(down, 0.0) * 14.0)) + min(0.0, down) * tower.w * left;
    inside = joined(inside, (wide + 0.25 * tower.y - sqrt(pow(p.x - center + 0.15 * rough, 2.0) + 0.0625 * tower.y * tower.y)) / tower.y);
  }
  return joined(inside, ground + 1.1 * rough);
}
vec3 glowing(float deep, float outside, float mist, vec2 bent, vec2 toStar) {
  float threads = ridges(1.9 * bent + 7.0, fine(5));
  float glow = exp(-1.1 * length(at - STAR));
  vec3 sky = mix(vec3(0.03, 0.13, 0.24), vec3(0.14, 0.46, 0.55), smoothstep(0.3, 0.7, mist)) * (0.45 + 0.8 * threads);
  sky += vec3(0.42, 0.62, 0.66) * glow * (0.25 + 0.5 * mist);
  sky = mix(sky, vec3(0.62, 0.36, 0.17) * (0.5 + 0.8 * threads), 0.7 * smoothstep(0.0, 0.75, at.y + 0.5 * (mist - 0.5)));
  // Gas boils off the edges that face the star.
  float steam = smoothstep(-0.55, 0.05, max(deep, solid(at - 0.035 * toStar))) * outside;
  if (steam > 0.0) sky += vec3(0.36, 0.62, 0.66) * steam * (0.18 + 0.7 * ridges(vec2(dot(at, vec2(-toStar.y, toStar.x)) * 16.0, dot(at, toStar) * 3.0 - 0.05 * time), fine(3)));
  return sky;
}
vec3 dusty(float deep, vec2 bent, vec2 toStar) {
  float grain = ridges(vec2(5.0 * at.x, 2.4 * at.y) + 2.4 * bent, fine(6));
  float relief = (ridges(vec2(5.0 * at.x, 3.4 * at.y) + 1.6 * bent, 4) - ridges(vec2(5.0 * (at.x + 0.03 * toStar.x), 3.4 * (at.y + 0.03 * toStar.y)) + 1.6 * bent, 4)) / 0.03;
  float facing = clamp((deep - solid(at + 0.02 * toStar)) / 0.02 * 0.09, -0.5, 1.2); // the side turned to the star
  float lamp = clamp(0.30 + 0.035 * relief + 0.65 * facing, 0.05, 1.4);
  vec3 dust = mix(vec3(0.10, 0.045, 0.035), vec3(0.78, 0.40, 0.19), lamp * (0.25 + 0.9 * grain)) * (0.45 + 0.8 * lamp) * (0.6 + 0.4 * exp(-1.5 * max(0.0, at.y)));
  return dust + vec3(1.0, 0.72, 0.42) * 0.85 * exp(-pow(max(deep, 0.0) / 0.13, 2.0)) * clamp(0.35 + 1.1 * facing, 0.0, 1.4); // lit edge
}
void main() {
  float d = length(at * vec2(1.0, 1.15));
  if (d > 2.5) discard;
  float deep = solid(at);
  float outside = 1.0 - smoothstep(-0.03, 0.14, deep);
  if (front > 0.5 ? outside >= 1.0 : outside <= 0.0) discard;
  vec2 toStar = normalize(STAR - at);
  vec2 bent = at + 0.35 * vec2(swirls(1.3 * at + 2.0, 3), swirls(1.3 * at + 12.0, 3));
  float mist = swirls(1.5 * bent + 4.0 + 0.004 * time, fine(5));
  float edge = 1.0 - smoothstep(1.35, 2.15, d + 0.7 * (mist - 0.5));
  if (front < 0.5) show(1.5 * glowing(deep, outside, mist, bent, toStar) * edge, 0.75 * edge);
  else color = vec4(1.0 - exp(-1.5 * dusty(deep, bent, toStar)), 1.0) * (1.0 - outside) * edge;
}`
};

register("nebulae", (gl) => ({
  programs: Object.fromEntries(Object.entries(DRAWINGS).map(([kind, text]) => [kind, build(gl, WHOLE, `${HEAD}${text}`)])),
  empty: gl.createVertexArray()
}));

// Everything that follows from the years: pixels for one radius, brightness, and how much of the pillars is left.
export function sizeOf(kind, years, zoom) {
  const { radius, light, today, shrinks } = NEBULAE[kind];
  if (shrinks) return { unit: radius(0) * zoom, light: 1, left: radius(years) / radius(0) };
  return { unit: radius(years) * zoom, light: Math.min(1.2, light(years) / light(today)) * Math.min(1, years / (0.02 * today)), left: 1 };
}

// front: only the dust in front of the stars, for the pillars. center: canvas point of the middle; zoom: pixels per light-year; light: from 0 to 1, or a little more.
export function drawNebulaGlow(context, kind, years, center, zoom, { time, simple = false, front = false }) {
  const { unit, light, left } = sizeOf(kind, years, zoom);
  if (unit < 1) return;
  const soft = kind === "pillars" && !front; // the sky behind them needs fewer pixels
  const { gl, size, show, tools } = surfaceFor(context.canvas, "nebulae", { cover: 0, simple: simple || soft });
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  tools.programs[kind].use({
    size: [size.width, size.height], middle: [center.x, center.y], unit, reach: REACH[kind], time, detail: simple ? 0 : 1,
    light, left, front: front ? 1 : 0
  });
  gl.bindVertexArray(tools.empty);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  show(context);
}
