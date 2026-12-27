// Headless check of the Moon under the pull of the Sun, against positions computed by NASA. Run: node src/dev/earth-check.js
import { APP_CONFIG, AU_KM } from "../config.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { limitOf } from "../simulation/breakup.js";
import { sunAt } from "../simulation/far-sun.js";
import { moveBodies } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};

// NASA JPL Horizons, ephemeris DE441: day after 1 January 2000, noon; direction in degrees along the orbit of the Earth and
// distance in km of the Moon from the Earth, then of the Sun from the center of mass of both. Only day 0 went into the scene.
const NASA = [
  [0, -136.681, 402449, -79.621, 147101079], [1, -124.724, 404714, -78.601, 147099557], [10, -16.448, 391902, -69.429, 147120216],
  [100, 96.943, 369173, 20.924, 149902886], [365, -17.332, 402285, -79.882, 147101022], [730, 113.853, 367447, -80.144, 147104480]
];
const [NEAREST, FARTHEST] = [357036, 406535]; // in the same two years, one value a day

const scene = getScene("earth-moon");
const map = { ...rulesOf(scene), solver: "newton", clockBefore: 0 };
const start = prepare(scene.bodies, map);
const usual = APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick);
const day = 1 / map.daysPerUnit;
const KM = AU_KM * map.au;
const DEGREES = 180 / Math.PI;
const turn = (angle) => ((angle % 360) + 540) % 360 - 180;
const seen = ({ x, y }) => ({ angle: Math.atan2(y, x) * DEGREES, km: Math.hypot(x, y) * KM });
const moonOf = ([earth, moon]) => seen({ x: moon.position.x - earth.position.x, y: moon.position.y - earth.position.y });

function twoYears(rules) {
  let bodies = start;
  // Not longer than on the page for the simple way. The two exact ones may take longer steps, which saves time.
  const count = Math.ceil(day / usual / (rules.solver === "newton" ? 1 : 4));
  const step = day / count;
  let [low, high, time] = [Infinity, 0, 0];
  const found = [];
  for (let passed = 0; passed <= 730; passed += 1) {
    if (passed) for (let i = 0; i < count; i += 1, time += step) bodies = moveBodies(bodies, step, rules, { time });
    const { angle, km } = moonOf(bodies);
    [low, high] = [Math.min(low, km), Math.max(high, km)];
    const row = NASA.find(([number]) => number === passed);
    if (row) found.push({ passed, angle: turn(angle - row[1]), km: km / row[2] - 1 });
  }
  return { low, high, found, bodies };
}

for (const { id, name } of SOLVERS) {
  const { low, high, found } = twoYears({ ...map, solver: id });
  const [angle, km] = ["angle", "km"].map((key) => Math.max(...found.map((item) => Math.abs(item[key]))));
  check(`${name}: the Moon is where NASA has it, for two years`, angle < 0.4 && km < 1.5e-3, `within ${angle.toFixed(2)} degrees and ${(km * 100).toFixed(2)}% of the distance`);
  check(`${name}: its closest and farthest places are those of NASA`, Math.abs(low / NEAREST - 1) < 1e-3 && Math.abs(high / FARTHEST - 1) < 1e-3, `${Math.round(low)} to ${Math.round(high)} km`);
}
const alone = twoYears({ ...map, sun: null }).found;
check("without the Sun the Moon runs 57 degrees ahead within a year", Math.abs(alone.find(({ passed }) => passed === 365).angle - 57) < 1, alone.map(({ passed, angle }) => `day ${passed}: ${angle.toFixed(1)}`).join(", "));

const sun = NASA.map(([number, , , angle, km]) => { const now = seen(sunAt(map.sun, number * day)); return [Math.abs(turn(now.angle - angle)), Math.abs(now.km / km - 1)]; });
check("the Sun is where NASA has it, for two years", sun.every(([angle, km]) => angle < 0.05 && km < 1e-4), `within ${Math.max(...sun.map(([angle]) => angle)).toFixed(3)} degrees`);

// The formula by itself: along the line to the Sun a body is pulled outward by 2 r / R^3, across it inward by r / R^3.
{
  const { x, y } = sunAt(map.sun, 0);
  const far = Math.hypot(x, y);
  const [along, across] = [[x / far, y / far], [-y / far, x / far]].map(([u, v]) => {
    const body = { ...start[1], mass: 1e-20, position: { x: u, y: v }, velocity: { x: 0, y: 0 } };
    const [{ velocity }] = moveBodies([body], 1e-6, map, { time: 0 });
    return (velocity.x * u + velocity.y * v) / 1e-6 * far ** 3;
  });
  check("the pull stretches along the line to the Sun and presses across it", Math.abs(along - 2) < 0.02 && Math.abs(across + 1) < 0.02, `${along.toFixed(3)} and ${across.toFixed(3)}`);
  const ratio = 1 / far ** 2 / (start[0].mass / Math.hypot(start[1].position.x - start[0].position.x, start[1].position.y - start[0].position.y) ** 2);
  check("the Sun pulls on the Moon more than twice as hard as the Earth does", ratio > 2 && ratio < 2.6, ratio.toFixed(2));
}

{
  const middle = ["x", "y"].map((axis) => start.reduce((sum, body) => sum + body.mass * body.position[axis], 0) / (start[0].mass + start[1].mass));
  check("the center of mass is in the middle of the map, from which the Sun is counted", Math.hypot(...middle) < 1e-15);
  const { bodies } = twoYears({ ...map, solver: "newton" });
  const drift = Math.hypot(...["x", "y"].map((axis) => bodies.reduce((sum, body) => sum + body.mass * body.position[axis], 0) / (bodies[0].mass + bodies[1].mass)));
  check("and stays there, but for the little by which a pair falls otherwise than a point", drift * KM < 1000, `${(drift * KM).toFixed(1)} km after two years`);
}
check("the Moon would be torn apart at 18,500 km", Math.abs(limitOf(start[0], start[1], map.au) * KM - 18500) < 100, `${Math.round(limitOf(start[0], start[1], map.au) * KM)} km`);
check("only this map has a Sun outside it", SCENES.every((item) => Boolean(rulesOf(item).sun) === (item.id === "earth-moon")) && !rulesOf(null).sun);

process.exitCode = failed ? 1 : 0;
