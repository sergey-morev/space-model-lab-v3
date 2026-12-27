// How Neptune looks on the map of its moons, with and without Beauty (D-v3-125). We look straight down on its north pole.
// Measured: the width of the planet, the places and widths of its rings. Its pale color follows what NASA says about the pictures
// of 1989: they were made much bluer than the planet is. Drawn by hand: bands, clouds and the pole itself, which lies in its winter
// night until about 2046, so that nobody has a good picture of it. The rings are drawn much brighter than they are, and the narrow
// ones wider. The arcs in the ring Adams are left out: they change, and two of them were gone by 2009. Sources in docs/SOURCES.md.
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { createThinRings } from "./thin-rings.js";

const EQUATOR = 24764; // km
export const NEPTUNE_MEAN = SOLAR_SYSTEM.neptune.km;
export const NEPTUNE_WIDE = EQUATOR / NEPTUNE_MEAN; // the planet from above, in radii of a ball with the same volume

// Middle and width in km, and how much of a line is seen. Lassell begins at Le Verrier and ends at Arago.
export const NEPTUNE_THREADS = Object.freeze([
  { name: "Galle", at: 41900, wide: 2000, seen: 0.1, dust: true },
  { name: "Le Verrier", at: 53200, wide: 100, seen: 0.5, inside: true },
  { name: "Lassell", at: 55200, wide: 4000, seen: 0.08, dust: true },
  { name: "Arago", at: 57200, wide: 100, seen: 0.2 },
  { name: "Adams", at: 62933, wide: 15, seen: 0.7 }
]);
export const NEPTUNE_RINGS = createThinRings("neptune", NEPTUNE_THREADS, NEPTUNE_MEAN);

export const NEPTUNE_REACH = 62941 / NEPTUNE_MEAN; // words stand outside of the last ring
export const NEPTUNE_REACH_ALL = 64000 / NEPTUNE_MEAN;

const PALE = "#a5cfe2"; // close to the green-blue of Uranus, a little bluer

// Bands around the pole and a few white clouds, for the plain drawing. r: radius of the equator on the screen.
export function drawNeptune(c, { x, y, r }) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = PALE;
  c.fill();
  const ring = (at, wide, color, from = 0, to = 2 * Math.PI) => {
    c.beginPath();
    c.arc(x, y, at * r, from, to);
    c.lineWidth = wide * r;
    c.strokeStyle = color;
    c.stroke();
  };
  ring(0.34, 0.1, "#6fa3c430");
  ring(0.62, 0.12, "#6fa3c440");
  ring(0.88, 0.08, "#ffffff20");
  ring(0.52, 0.025, "#ffffffa0", 0.6, 1.5);
  ring(0.74, 0.02, "#ffffff90", 2.7, 3.4);
  ring(0.76, 0.02, "#ffffff80", 4.6, 5.0);
  c.restore();
}

const tint = [1, 3, 5].map((i) => (parseInt(PALE.slice(i, i + 2), 16) / 255).toFixed(3)).join(", ");
export const NEPTUNE_SHADER = `${NEPTUNE_RINGS.shader}
const float NEPTUNE_WIDE = ${NEPTUNE_WIDE.toFixed(6)};
// out_: from the pole, 0 to 1 at the edge. skin: the place on the ball, turned with the planet.
vec3 neptune(vec3 skin, float out_, float fine) {
  float angle = atan(skin.y, skin.x);
  float wave = fine * 0.03 * (rough(vec3(2.5 * skin.xy, 3.0)) - 0.5);
  float belt = 0.5 + 0.5 * sin(20.0 * (out_ + wave));
  vec3 tone = vec3(${tint}) * (0.86 + 0.07 * belt);
  tone = mix(tone, vec3(0.44, 0.66, 0.80), 0.30 * (1.0 - smoothstep(0.0, 0.30, out_)));
  // Clouds of frozen methane, pulled into long streaks by the wind.
  float streaks = rough(vec3(1.6 * cos(angle), 1.6 * sin(angle), 26.0 * (out_ + wave)));
  float where = smoothstep(0.35, 0.50, out_) * (1.0 - smoothstep(0.80, 0.92, out_));
  tone = mix(tone, vec3(0.97, 0.99, 1.0), 0.85 * fine * where * smoothstep(0.60, 0.74, streaks));
  return tone + 0.04 * fine * (rough(vec3(5.0 * skin.xy, 7.0 * out_)) - 0.5);
}`;
