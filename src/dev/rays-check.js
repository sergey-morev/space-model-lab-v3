// Headless check of the path of light past a black hole against the exact integral and published values. Run: node src/dev/rays-check.js
import { CIRCLE, EDGE, lightPath, rayFrame, rayText, weakTurn } from "../simulation/light-path.js";
import { rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const near = (value, wanted, share) => Math.abs(value / wanted - 1) <= share;

// The exact turn as an integral over the path, from the closest point r0 outward (Iyer and Petters, 2007, for a hole that does not spin).
// With u = (1 - s²) / r0 the integrand is smooth, so Simpson's rule holds to many digits.
function exact(r0) {
  const first = 1 / r0;
  const part = (s) => {
    const u = first * (1 - s * s);
    return 2 * first / Math.sqrt(first * (first + u - (first * first + first * u + u * u)));
  };
  const count = 20000;
  let sum = part(0) + part(1);
  for (let i = 1; i < count; i += 1) sum += (i % 2 ? 4 : 2) * part(i / count);
  return { aim: Math.sqrt(r0 ** 3 / (r0 - 1)), turn: 2 * sum / (3 * count) - Math.PI };
}

const worst = Math.max(...[1.51, 1.55, 1.7, 2, 3, 5, 10, 100].map((r0) => {
  const { aim, turn } = exact(r0);
  return Math.abs(lightPath(aim).turn / turn - 1);
}));
check("the turn agrees with the exact integral to a millionth, down to a closest point of 1.51", worst < 1e-6, worst.toExponential(1));

let [low, high] = [2, 3];
for (let i = 0; i < 40; i += 1) {
  const middle = (low + high) / 2;
  if (lightPath(middle).caught) low = middle;
  else high = middle;
}
check("light is caught up to 2.59808 radii of the horizon, 1.5 times the root of 3", Math.abs(low - EDGE) < 1e-6 && EDGE.toFixed(5) === "2.59808", low.toFixed(7));
check("near the edge the turn grows as published for strong bending", near(lightPath(EDGE * 1.0001).turn, -Math.log(0.0001) + Math.log(216 * (7 - 4 * Math.sqrt(3))) - Math.PI, 1e-3));
const sun = 695700 / 2.95325; // radius of the Sun over the horizon radius of its mass, in km
check("at the edge of the Sun light turns by 1.75 arcseconds, and there the simple formula is right", near(lightPath(sun).turn * 206264.8, 1.75, 2e-3) && near(weakTurn(sun), lightPath(sun).turn, 1e-3), (lightPath(sun).turn * 206264.8).toFixed(4));

const drawn = [0, 0.05, 1, 2, 2.59, 2.6, 3, 5, 10].map((aim) => ({ aim, ...lightPath(aim) }));
check("the light comes from the far left at the height of its aim", drawn.every(({ aim, points: [first, second] }) => first.x <= -1000 && first.y === aim && Math.abs(second.y - aim) < 0.02));
check("caught light ends on the horizon, the other flies away in the direction it was turned to", drawn.every(({ caught, turn, points }) => {
  const [before, last] = points.slice(-2);
  if (caught) return Math.abs(Math.hypot(last.x, last.y) - 1) < 1e-9;
  const way = Math.atan2(last.y - before.y, last.x - before.x);
  return Math.hypot(last.x, last.y) > 900 && Math.abs(Math.sin((way + turn) / 2)) < 0.01;
}));
// The conserved quantity of the path, (du/dφ)² + u² - u³ = 1 / aim², read back from the points that are drawn.
check("every drawn path keeps its aim", drawn.filter(({ aim }) => aim >= 1).every(({ aim, points }) => {
  const inner = points.slice(1, -1).map(({ x, y }) => ({ u: 1 / Math.hypot(x, y), angle: Math.atan2(y, -x) }));
  return inner.slice(1, -1).every(({ u }, i) => {
    const across = Math.atan2(Math.sin(inner[i + 2].angle - inner[i].angle), Math.cos(inner[i + 2].angle - inner[i].angle));
    return near(((inner[i + 2].u - inner[i].u) / across) ** 2 + u * u - u ** 3, 1 / aim ** 2, 2e-3);
  });
}));
check("no path but a caught one comes to the circle at 1.5", drawn.every(({ caught, points }) => (Math.min(...points.map(({ x, y }) => Math.hypot(x, y))) > CIRCLE) !== caught));

check("the words tell caught light, a full circle and the simple formula", rayText(2.59) === "Aim 2.59: caught, it falls into the hole" && /^Aim 2\.60: turned by 390\.\d°, more than a full circle\. The simple formula says 44\.1°$/.test(rayText(2.6))
  && rayText(5) === "Aim 5.00: turned by 33.8°. The simple formula says 22.9°" && /caught/.test(rayText(0)), rayText(2.6));
check("on any map the hole and the highest aim are in view, clear of the words", [[1100, 600], [390, 330], [600, 340], [520, 1100], [1080, 1920]].every(([width, height]) => {
  const { zoom, center } = rayFrame({ width, height });
  const y = (up) => height / 2 - (up - center.y) * zoom;
  return y(10) > 0.05 * height && y(-3) < 0.85 * height && width / 2 / zoom >= 8;
}));
check("only this scene follows single rays, and it holds one hole in the middle", SCENES.filter((scene) => rulesOf(scene).rays).map(({ id }) => id).join() === "light-ray"
  && getScene("light-ray").bodies.length === 1 && getScene("light-ray").bodies.every(({ glyph, position }) => glyph === "black-hole" && position.x === 0 && position.y === 0));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name}${detail ? ` ${detail}` : ""}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
