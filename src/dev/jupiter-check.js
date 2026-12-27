// Headless check of the moons of Jupiter against positions computed by NASA. Run: node src/dev/jupiter-check.js
import { APP_CONFIG } from "../config.js";
import { createObject } from "../objects/catalog.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { createInvariantSnapshot } from "../simulation/diagnostics.js";
import { setObject } from "../simulation/edit.js";
import { flatOn } from "../simulation/flattening.js";
import { extraEnergyOf, moveBodies } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};

const NAMES = ["Io", "Europa", "Ganymede", "Callisto"];
// NASA JPL Horizons, ephemeris JUP365: day after 1 January 2000, noon; for each moon its direction in degrees along the
// equator of Jupiter and its distance in km. Only the first line of that table went into the start of the scene.
const NASA = [
  [1, [[-136.531, 423499], [-43.098, 670882], [-87.984, 1069167], [103.34, 1886830]]],
  [10, [[-105.432, 423209], [147.154, 669255], [5.105, 1069759], [-64.057, 1875627]]],
  [100, [[-151.539, 422807], [-87.116, 673890], [-146.7, 1070250], [78.904, 1880912]]],
  [365, [[133.358, 420049], [136.347, 677405], [-132.378, 1069372], [34.918, 1871865]]],
  [730, [[-112.97, 420090], [58.266, 665010], [-126.516, 1068953], [-12.294, 1869030]]]
];

const scene = getScene("jupiter-moons");
const map = { ...rulesOf(scene), solver: "newton" };
const start = prepare(scene.bodies, map);
const usual = APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick);
const days = daysPerUnit(map.au);
const KM = 1.495978707e8 * map.au;
// Steps in six hours: not longer than on the page for the simple way. The two exact ones may take longer steps, which saves a minute.
const stepsFor = (solver) => Math.ceil(0.25 / days / usual / (solver === "newton" ? 1 : 8));
const DEGREES = 180 / Math.PI;
const seen = (bodies, name) => {
  const [jupiter, moon] = ["Jupiter", name].map((id) => bodies.find((body) => body.id === id));
  const [x, y] = [moon.position.x - jupiter.position.x, moon.position.y - jupiter.position.y];
  return { angle: Math.atan2(y, x) * DEGREES, km: Math.hypot(x, y) * KM };
};
const turn = (angle) => ((angle % 360) + 540) % 360 - 180;
// Io minus three times Europa plus twice Ganymede: near 180 degrees while the rhythm lasts.
const rhythm = (bodies) => { const [io, europa, ganymede] = NAMES.map((name) => seen(bodies, name).angle); return 180 + turn(io - 3 * europa + 2 * ganymede - 180); };

function twoYears(rules) {
  let bodies = start;
  const count = stepsFor(rules.solver);
  const step = 0.25 / days / count;
  let [low, high] = [360, 0];
  const found = [];
  for (let quarter = 0; quarter <= 2920; quarter += 1) {
    if (quarter) for (let i = 0; i < count; i += 1) bodies = moveBodies(bodies, step, rules);
    [low, high] = [Math.min(low, rhythm(bodies)), Math.max(high, rhythm(bodies))];
    const row = NASA.find(([day]) => day === quarter / 4);
    if (row) found.push(row[1].map(([angle, km], i) => { const now = seen(bodies, NAMES[i]); return { angle: turn(now.angle - angle), km: Math.abs(now.km / km - 1) }; }));
  }
  return { low, high, bodies, angle: Math.max(...found.flat().map((item) => Math.abs(item.angle))), km: Math.max(...found.flat().map((item) => item.km)), last: found.at(-1) };
}

for (const { id, name } of SOLVERS) {
  const { low, high, angle, km } = twoYears({ ...map, solver: id });
  check(`${name}: the moons are where NASA has them, for two years`, angle < 0.35 && km < 1e-3, `within ${angle.toFixed(2)} degrees and ${(km * 100).toFixed(3)}% of the distance`);
  // In the same two years the positions from NASA give 176.3 to 183.8.
  check(`${name}: the rhythm of three moons holds`, Math.abs(low - 176.3) < 0.3 && Math.abs(high - 183.8) < 0.3, `${low.toFixed(1)} to ${high.toFixed(1)} degrees`);
}
const round = twoYears({ ...map, solver: "precise", flat: null });
check("without the flattening Io falls behind by half a turn", Math.abs(Math.abs(round.last[0].angle) - 180) < 5, `${round.last[0].angle.toFixed(0)} degrees`);

// One light moon alone: the closest point of its orbit has to turn by 3/2 J2 (R/a)^2 of every turn, the textbook rate.
{
  const [jupiter] = start;
  const { j2, wide } = map.flat.jupiter;
  const [size, e] = [1, 0.01];
  const calm = { ...jupiter, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  let bodies = [calm, { ...start[1], mass: 1e-15, position: { x: size * (1 - e), y: 0 }, velocity: { x: 0, y: Math.sqrt(jupiter.mass / size * (1 + e) / (1 - e)) } }];
  const period = 2 * Math.PI * Math.sqrt(size ** 3 / jupiter.mass);
  const nearest = () => { const [{ position: p }, { position: q, velocity: v }] = bodies; const [x, y] = [q.x - p.x, q.y - p.y]; const spin = x * v.y - y * v.x; const far = Math.hypot(x, y); return Math.atan2(-v.x * spin / jupiter.mass - y / far, v.y * spin / jupiter.mass - x / far); };
  const turns = 50;
  // The mean over many turns, because the direction swings within each one.
  const mean = () => { let [x, y] = [0, 0]; for (let i = 0; i < 2000; i += 1) { bodies = moveBodies(bodies, period / 2000, { ...map, solver: "precise" }); x += Math.cos(nearest()); y += Math.sin(nearest()); } return Math.atan2(y, x); };
  const first = mean();
  let last = first;
  for (let i = 0; i < turns; i += 1) last = mean();
  const measured = (last - first) / turns / (2 * Math.PI);
  const expected = 1.5 * j2 * (wide / size) ** 2;
  check("an orbit turns at the rate of the formula", Math.abs(measured / expected - 1) < 0.02, `${(measured / expected).toFixed(4)} of it`);
}

// Energy, and action against reaction.
{
  const energy = (bodies, solver) => createInvariantSnapshot(bodies, { softeningLength: SOLVERS.find(({ id }) => id === solver).softeningLength }).totalEnergy;
  let bodies = start;
  let [whole, bare] = [0, 0];
  const rules = { ...map, solver: "precise" };
  const [first, extra] = [energy(bodies, "precise"), extraEnergyOf(bodies, rules)];
  for (let i = 0; i < 20000; i += 1) {
    bodies = moveBodies(bodies, usual, rules);
    if (i % 50) continue;
    whole = Math.max(whole, Math.abs((energy(bodies, "precise") + extraEnergyOf(bodies, rules)) / (first + extra) - 1));
    bare = Math.max(bare, Math.abs(energy(bodies, "precise") / first - 1));
  }
  check("energy is kept once that of the extra pull is counted", whole < 1e-9 && bare > 100 * whole, `${whole.toExponential(1)}, without it ${bare.toExponential(1)}`);
  const sum = (key) => Math.hypot(...["x", "y"].map((axis) => bodies.reduce((all, body) => all + body.mass * body[key][axis], 0)));
  check("the moons pull back: nothing pushes the system as a whole", sum("velocity") < 1e-15, sum("velocity").toExponential(1));
}

// Inside the planet the formula ends, and other planets are not flattened here.
{
  const at = (x) => [{ ...start[0], position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }, { ...start[1], position: { x, y: 0 }, velocity: { x: 0, y: 0 } }];
  const pull = (bodies, flat) => moveBodies(bodies, 1e-6, { ...map, flat })[1].velocity.x;
  const { wide } = map.flat.jupiter;
  const share = (x) => pull(at(x), map.flat) / pull(at(x), null) - 1;
  check("just above the clouds the extra pull is 2.2% of the usual one, and inside it is gone", Math.abs(share(1.0001 * wide) - 0.0221) < 2e-4 && share(0.9 * wide) === 0 && Number.isFinite(extraEnergyOf(at(0), map)), share(1.0001 * wide).toFixed(4));
  const other = setObject(at(1), "Jupiter", createObject("gas", { mass: start[0].mass }));
  check("a gas giant that is not Jupiter pulls as a ball", pull(other, map.flat) === pull(other, null));
  const heavier = setObject(at(1), "Jupiter", createObject("gas", { ...start[0].object, mass: 2 * start[0].mass }));
  check("a heavier Jupiter keeps its shape", Math.abs((pull(heavier, map.flat) / pull(heavier, null) - 1) / share(1) - 1) < 1e-6);
}
check("only the maps of Mars, Jupiter, Saturn, Uranus and Neptune count it", SCENES.every((item) => Boolean(rulesOf(item).flat) === ["mars-moons", "jupiter-moons", "saturn-moons", "uranus-moons", "neptune-moons"].includes(item.id)) && !rulesOf(null).flat);
check("the width of Jupiter on the map is the published one", Math.abs(flatOn(map.au).jupiter.wide * KM - 71492) < 1e-6);

process.exitCode = failed ? 1 : 0;
