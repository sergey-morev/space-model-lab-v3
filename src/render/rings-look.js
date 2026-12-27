// How the rings of Saturn look, with and without Beauty (D-v3-120). Measured: every edge, see simulation/rings.js, and the
// width of the planet at its equator. Drawn by hand: colors, how much light each ring lets through, and the fine grooves.
// Looked down on from the north they are true circles; on maps where Saturn is only a sign, they are seen from the side.
import { ENCKE, REACH_KM, RINGS } from "../simulation/rings.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";

const EQUATOR = 60268; // km
export const MEAN = SOLAR_SYSTEM.saturn.km;
export const WIDE = EQUATOR / MEAN; // the planet from above, in radii of a ball with the same volume
export const REACH = REACH_KM / MEAN;
export const OPEN = 0.31; // from the side: height by width
export const LEAN = -0.35;

// How much a ring covers what is behind it. Real ones follow the same order: B is the densest, then A, C and the division.
const COVERS = { C: 0.3, B: 0.95, "Cassini Division": 0.1, A: 0.72 };
const PALE = { C: "#a89878", B: "#e6d5b0", "Cassini Division": "#8f8268", A: "#cdbb95" };

// For the plain drawing. km: how many of them one radius of the body stands for. from, to: the part of the circle.
export function drawRings(c, { x, y, r, km = MEAN, open = 1, lean = 0, from = 0, to = 2 * Math.PI }) {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  c.scale(1, open);
  for (const { name, from: inner, to: outer } of RINGS) {
    for (const [a, b] of name === "A" ? [[inner, ENCKE.from], [ENCKE.to, outer]] : [[inner, outer]]) {
      c.beginPath();
      c.arc(0, 0, (a + b) / 2 / km * r, from, to);
      c.globalAlpha = COVERS[name];
      c.strokeStyle = PALE[name];
      c.lineWidth = (b - a) / km * r;
      c.stroke();
    }
  }
  c.restore();
}

const number = (value) => value.toFixed(5);
const inside = (from, to) => `smoothstep(${number(from / 1e5)} - soft, ${number(from / 1e5)} + soft, far) * (1.0 - smoothstep(${number(to / 1e5)} - soft, ${number(to / 1e5)} + soft, far))`;

// For the shader of planets. far: from the middle, in 100,000 km. soft: half the width of an edge.
export const RINGS_SHADER = `
const float SATURN = ${number(MEAN / 1e5)};
const float SATURN_WIDE = ${number(WIDE)};
const float OPEN = ${number(OPEN)}; // the rings are seen from the side: height by width
const float LEAN = ${number(LEAN)};
float ringAt(float far, float soft) {
  float dense = ${RINGS.map(({ name, from, to }) => `${number(COVERS[name])} * ${inside(from, to)}`).join("\n    + ")};
  dense *= 1.0 - ${inside(ENCKE.from, ENCKE.to)};
  float fine = 1.0 - smoothstep(0.002, 0.006, soft);
  return min(1.0, dense * (0.74 + 0.36 * noise(vec3(45.0 * far, 0.0, 1.0)) + 0.24 * fine * (noise(vec3(330.0 * far, 3.0, 1.0)) - 0.2)));
}`;
