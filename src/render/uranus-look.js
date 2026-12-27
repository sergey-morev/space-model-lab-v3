// How Uranus looks on the map of its moons, with and without Beauty (D-v3-124). We look straight down on its north pole.
// Measured: the width of the planet and the place, width and order of darkness of its rings. Drawn by hand: colors, haze and the
// bright cap around the pole. The narrow rings are never drawn thinner than a line, so they look wider than they are, and all
// are drawn much brighter: real ones throw back less than 2 percent of the light. Sources in docs/SOURCES.md.
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { createThinRings } from "./thin-rings.js";

const EQUATOR = 25559; // km
export const MEAN = SOLAR_SYSTEM.uranus.km;
export const WIDE = EQUATOR / MEAN; // the planet from above, in radii of a ball with the same volume

// Middle and width in km, and how much of a line is seen. The two outer ones are wide clouds of dust and hardly there, reddish and blue, says NASA.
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
  { name: "nu", at: 67300, wide: 3800, seen: 0.1, dust: true, color: "#d59a86" },
  { name: "mu", at: 97700, wide: 17000, seen: 0.07, dust: true, color: "#86a8e0" }
]);
export const URANUS_RINGS = createThinRings("uranus", THREADS, MEAN);

export const REACH = 51198 / MEAN; // words stand outside of the last ring one can see well
export const REACH_ALL = (97700 + 8500) / MEAN;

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

export const URANUS_SHADER = `${URANUS_RINGS.shader}
const float URANUS_WIDE = ${WIDE.toFixed(6)};
// out_: from the pole, 0 to 1 at the edge. skin: the place on the ball, turned with the planet.
vec3 uranus(vec3 skin, float out_, float fine) {
  float cap = 1.0 - smoothstep(0.45, 0.82, out_ + 0.05 * fine * (rough(vec3(3.0 * skin.xy, 1.0)) - 0.5));
  float middle = 1.0 - smoothstep(0.0, 0.28, out_);
  vec3 tone = own.rgb * (0.90 + 0.03 * fine * sin(26.0 * out_));
  tone = mix(tone, vec3(0.93, 0.99, 1.0), 0.42 * cap + 0.18 * middle);
  return tone + 0.05 * fine * (rough(vec3(4.0 * skin.xy, 9.0 * out_)) - 0.5);
}`;
