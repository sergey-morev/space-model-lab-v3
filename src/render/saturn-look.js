// How the planet Saturn looks, with and without Beauty (D-v3-121). Its rings are in rings-look.js. Measured: its shape, and
// place, size and turning time of the hexagon around the north pole. Drawn by hand: every color, all bands, and the storm in the
// middle, except for its width. The hexagon stands at a chosen angle when a map opens. Sources in docs/SOURCES.md.
// Latitudes in degrees as seen from the center of the planet.
import { MEAN, OPEN, WIDE } from "./rings-look.js";

const [EQUATOR, POLE] = [60268, 54364]; // km from the center
const DEGREE = Math.PI / 180;

// Seen from the side the rings are a little open, so we look down on the planet a little and it seems less flat than it is.
export const TALL = Math.hypot(EQUATOR * OPEN, POLE * Math.sqrt(1 - OPEN ** 2)) / MEAN;
export const DOWN = OPEN * WIDE / TALL; // the same look on a ball that is then pressed flat: how much of the pole faces us

// Height on that ball, 0 at the equator and 1 at the pole.
export function heightOf(latitude) {
  const tan = Math.tan(latitude * DEGREE) * EQUATOR / POLE;
  return tan / Math.sqrt(1 + tan * tan);
}
const outOf = (latitude) => Math.sqrt(1 - heightOf(latitude) ** 2); // from the axis, in radii of the equator

// Six corners at 74.7 degrees. The band of wind that draws the shape is 2.8 degrees wide. The eye in the middle: 2,000 km across.
export const HEXAGON = Object.freeze({ corner: outOf(74.7), inner: outOf(74.7 + 1.4), outer: outOf(74.7 - 1.4), eye: 1000 / EQUATOR });

// From, to, and how dark, for both halves alike. By hand, softer than those of Jupiter.
export const BANDS = Object.freeze([
  [0, 9, -0.9], [9, 20, 0.7], [20, 27, -0.3], [27, 38, 0.8], [38, 45, -0.4], [45, 55, 0.6], [55, 62, -0.2], [62, 72, 0.7]
]);

// For the plain drawing, r: radius of the equator on the screen.
export function drawFromAbove(c, { x, y, r }) {
  c.save();
  for (const [from, to, dark] of BANDS) {
    const [far, near] = [outOf(from), outOf(to)];
    c.beginPath();
    c.arc(x, y, (far + near) / 2 * r, 0, 2 * Math.PI);
    c.lineWidth = (far - near) * r;
    c.globalAlpha = 0.24 * Math.abs(dark);
    c.strokeStyle = dark > 0 ? "#7a5c30" : "#fff8e4";
    c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < 6; i += 1) c.lineTo(x + HEXAGON.corner * r * Math.cos(i * Math.PI / 3), y + HEXAGON.corner * r * Math.sin(i * Math.PI / 3));
  c.closePath();
  c.globalAlpha = 0.35;
  c.fillStyle = "#6f7c80";
  c.fill();
  c.globalAlpha = 0.8;
  c.strokeStyle = "#6b5532";
  c.lineWidth = (HEXAGON.outer - HEXAGON.inner) * r;
  c.stroke();
  c.beginPath();
  c.arc(x, y, HEXAGON.eye * r, 0, 2 * Math.PI);
  c.fillStyle = "#3c342a";
  c.fill();
  c.restore();
}

// The same from the side: x, y in the middle of a circle of radius r that is pressed and leant afterwards.
export function drawFromSide(c, r) {
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, 2 * Math.PI);
  c.clip();
  const up = Math.sqrt(1 - DOWN ** 2);
  for (const [from, to, dark] of BANDS) {
    for (const side of [1, -1]) {
      const middle = side * (heightOf(from) + heightOf(to)) / 2;
      const wide = Math.sqrt(1 - middle ** 2);
      c.beginPath();
      c.ellipse(0, -middle * up * r, wide * r, wide * DOWN * r, 0, side > 0 && middle * up > 0.6 ? 0 : -0.05, side > 0 && middle * up > 0.6 ? 2 * Math.PI : Math.PI + 0.05);
      c.lineWidth = (heightOf(to) - heightOf(from)) * up * r;
      c.globalAlpha = 0.24 * Math.abs(dark);
      c.strokeStyle = dark > 0 ? "#7a5c30" : "#fff8e4";
      c.stroke();
    }
  }
  c.restore();
}

const number = (value) => value.toFixed(5);

// For the shader of planets. high: height on the ball. over: the place over the plane of the equator, in its radii, turned with
// the planet. edge: half the width of an edge.
export const SATURN_SHADER = `
const float SATURN_TALL = ${number(TALL)};
const float DOWN = ${number(DOWN)};
const vec3 bands[${BANDS.length}] = vec3[${BANDS.length}](${BANDS.map(([from, to, dark]) => `vec3(${number(heightOf(from))}, ${number(heightOf(to))}, ${number(dark)})`).join(", ")});
// How far a place is from the middle, counted so that a hexagon with corners at 1 has 1 all along its edge.
float sixSided(vec2 q) {
  q = abs(q);
  return max(q.y, 0.5 * q.y + 0.8660254 * q.x) / 0.8660254;
}
vec3 saturn(float high, vec2 over, float edge, float fine) {
  float line = abs(high);
  float grain = 0.5;
  if (fine > 0.0) {
    grain = rough(vec3(3.0 * over, 34.0 * high));
    line += 0.010 * fine * (rough(vec3(7.0 * over, 3.0 * high + 0.03 * time)) - 0.5);
  }
  float soft = max(0.018, edge);
  float dark = 0.0;
  for (int i = 0; i < ${BANDS.length}; i++) dark += bands[i].z * smoothstep(bands[i].x - soft, bands[i].x + soft, line) * (1.0 - smoothstep(bands[i].y - soft, bands[i].y + soft, line));
  dark += fine * 0.9 * (grain - 0.5);
  vec3 tone = mix(mix(own.rgb, vec3(1.0, 0.95, 0.82), 0.35), own.rgb * vec3(0.76, 0.66, 0.52), clamp(0.40 + 0.42 * dark, 0.0, 1.0));
  if (high < 0.0) return tone;
  // The hexagon around the north pole: a dark band of wind, a cooler color inside, and the eye in the middle.
  float six = sixSided(over) * ${number(1 / HEXAGON.corner)};
  float far = length(over);
  float blur = max(0.02, edge * ${number(1 / HEXAGON.corner)});
  vec3 cool = own.rgb * vec3(0.66, 0.74, 0.80) * (1.0 + 0.5 * fine * (rough(vec3(26.0 * far, 5.0 * over)) - 0.5));
  tone = mix(tone, cool, 0.85 * (1.0 - smoothstep(1.0 - blur, 1.0 + blur, six)));
  float half_ = ${number((HEXAGON.outer - HEXAGON.inner) / 2 / HEXAGON.corner)};
  tone = mix(tone, own.rgb * vec3(0.52, 0.44, 0.34), 0.75 * (1.0 - smoothstep(half_ - 0.5 * half_ - blur, half_ + blur, abs(six - 1.0))));
  float eye = far * ${number(1 / HEXAGON.eye)};
  float rim = edge * ${number(1 / HEXAGON.eye)};
  if (rim < 1.0) tone = mix(tone, own.rgb * 0.36, (1.0 - rim) * (1.0 - smoothstep(0.8 - rim, 1.2 + rim, eye)));
  return tone;
}`;
