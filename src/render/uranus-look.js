// How Uranus looks on the map of its moons, with and without Beauty (D-v3-124). We look straight down on its north pole.
// Measured: the width of the planet and the place, width and order of darkness of its rings. Drawn by hand: colors, haze and the
// bright cap around the pole. The narrow rings are never drawn thinner than a line, so they look wider than they are, and all
// are drawn much brighter: real ones throw back less than 2 percent of the light. Sources in docs/SOURCES.md.
import { SOLAR_SYSTEM } from "../objects/solar-system.js";

const EQUATOR = 25559; // km
export const MEAN = SOLAR_SYSTEM.uranus.km;
export const WIDE = EQUATOR / MEAN; // the planet from above, in radii of a ball with the same volume

// Middle and width in km, and how much of a line is seen. The two outer ones are wide and hardly there.
export const THREADS = Object.freeze([
  { name: "6", at: 41837, wide: 1.5, seen: 0.3 },
  { name: "5", at: 42234, wide: 2, seen: 0.35 },
  { name: "4", at: 42571, wide: 2, seen: 0.3 },
  { name: "alpha", at: 44718, wide: 7, seen: 0.45 },
  { name: "beta", at: 45661, wide: 8, seen: 0.45 },
  { name: "eta", at: 47176, wide: 1.6, seen: 0.35 },
  { name: "gamma", at: 47627, wide: 2.5, seen: 0.4 },
  { name: "delta", at: 48300, wide: 5, seen: 0.45 },
  { name: "lambda", at: 50024, wide: 2, seen: 0.15 },
  { name: "epsilon", at: 51149, wide: 58, seen: 0.9 },
  { name: "nu", at: 67300, wide: 3800, seen: 0.1 },
  { name: "mu", at: 97700, wide: 17000, seen: 0.07 }
]);
const COLORS = { nu: "#d59a86", mu: "#86a8e0" }; // reddish and blue, says NASA
const GREY = "#c3ccd2";
const LINE = 1.1; // pixels of the page: the least width of a ring
// From afar the ten narrow rings lie on top of each other. They fade until there is room for them side by side, or they would look like one bright band.
const NARROW = THREADS.length - 2;
const ROOM = 24; // pixels of the page
const BAND = THREADS[NARROW - 1].at - THREADS[0].at; // km

export const REACH = 51198 / MEAN; // words stand outside of the last ring one can see well
export const REACH_ALL = (97700 + 8500) / MEAN;

// For the plain drawing. km: how many of them one radius of the body stands for. ratio: pixels of the canvas for one of the page.
export function drawThreads(c, { x, y, r, km = MEAN, ratio = 1 }) {
  c.save();
  const clear = Math.min(1, BAND / km * r / (ROOM * ratio));
  for (const [i, { name, at, wide, seen }] of THREADS.entries()) {
    c.beginPath();
    c.arc(x, y, at / km * r, 0, 2 * Math.PI);
    c.globalAlpha = seen * (i < NARROW ? clear : 1);
    c.strokeStyle = COLORS[name] ?? GREY;
    c.lineWidth = Math.max(wide / km * r, LINE * ratio);
    c.stroke();
  }
  c.restore();
}

// The names stand below their rings, or above them, as soon as there is room before the next one. scale: pixels for one km.
export function drawThreadNames(c, { x, y }, scale, { ratio, above }) {
  c.save();
  c.font = `600 ${11 * ratio}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 3 * ratio;
  c.strokeStyle = "#0a1216";
  c.fillStyle = "#dcecf0";
  THREADS.forEach(({ name, at, wide }, i) => {
    const next = THREADS[i + 1];
    const broad = wide * scale > 20 * ratio; // then the name fits inside
    if (!broad && !(next && (next.at - next.wide / 2 - at) * scale > 15 * ratio)) return;
    const line = y + (above ? -1 : 1) * (at * scale + (broad ? 0 : 8 * ratio));
    c.strokeText(name, x, line);
    c.fillText(name, x, line);
  });
  c.restore();
}

// The bright cap, soft at its edge. r: radius of the equator on the screen.
export function drawCap(c, { x, y, r }) {
  c.save();
  const cap = c.createRadialGradient(x, y, 0, x, y, 0.8 * r);
  cap.addColorStop(0, "#f4ffff90");
  cap.addColorStop(0.25, "#eefcff60");
  cap.addColorStop(0.7, "#eefcff48");
  cap.addColorStop(1, "#eefcff00");
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = cap;
  c.fill();
  c.restore();
}

const number = (value) => value.toFixed(6);
const tint = (hex) => `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(", ")})`;

// For the shader of planets. far and pixel: from the middle, and the width of a pixel of the page, in 100,000 km.
export const URANUS_SHADER = `
const float URANUS_WIDE = ${number(WIDE)};
const vec3 threads[${THREADS.length}] = vec3[${THREADS.length}](${THREADS.map(({ at, wide, seen }) => `vec3(${number(at / 1e5)}, ${number(wide / 2e5)}, ${number(seen)})`).join(", ")});
vec4 threadsAt(float far, float pixel) {
  vec4 sum = vec4(0.0);
  float clear = min(1.0, ${number(BAND / 1e5)} / (${ROOM.toFixed(1)} * pixel));
  for (int i = 0; i < ${THREADS.length}; i++) {
    float half_ = max(threads[i].y, ${(LINE / 2).toFixed(2)} * pixel);
    float soft = i > ${NARROW - 1} ? 0.7 * half_ : 0.5 * pixel; // the outer two are clouds of dust
    float here = threads[i].z * (i < ${NARROW} ? clear : 1.0) * (1.0 - smoothstep(half_ - soft, half_ + soft, abs(far - threads[i].x)));
    vec3 tone = i == ${NARROW} ? ${tint(COLORS.nu)} : i == ${NARROW + 1} ? ${tint(COLORS.mu)} : ${tint(GREY)};
    sum += vec4(tone, 1.0) * here * (1.0 - sum.a);
  }
  return sum;
}
// out_: from the pole, 0 to 1 at the edge. skin: the place on the ball, turned with the planet.
vec3 uranus(vec3 skin, float out_, float fine) {
  float cap = 1.0 - smoothstep(0.45, 0.82, out_ + 0.05 * fine * (rough(vec3(3.0 * skin.xy, 1.0)) - 0.5));
  float middle = 1.0 - smoothstep(0.0, 0.28, out_);
  vec3 tone = own.rgb * (0.90 + 0.03 * fine * sin(26.0 * out_));
  tone = mix(tone, vec3(0.93, 0.99, 1.0), 0.42 * cap + 0.18 * middle);
  return tone + 0.05 * fine * (rough(vec3(4.0 * skin.xy, 9.0 * out_)) - 0.5);
}`;
