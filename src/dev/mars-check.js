// Headless check of the moons of Mars against positions computed by NASA. Run: node src/dev/mars-check.js
// jupiter-check.js and saturn-check.js hold what is common to all flattened planets; the turning lump is tested here.
import { APP_CONFIG } from "../config.js";
import { KINDS } from "../objects/catalog.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { radiusOnMap } from "../simulation/contact.js";
import { createInvariantSnapshot } from "../simulation/diagnostics.js";
import { extraEnergyOf, moveBodies } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};

const NAMES = ["Phobos", "Deimos"];
// NASA JPL Horizons, ephemeris MAR099: day after 1 January 2000, noon; for each moon its direction in degrees along the
// equator of Mars and its distance in km. The start of the scene is not among them.
const NASA = [
  [1, [[-97.097, 9451.5], [-175.969, 23455.6]]],
  [10, [[-17.305, 9278.3], [-129.543, 23452.9]]],
  [100, [[59.712, 9235.1], [-24.883, 23458.2]]],
  [365, [[42.751, 9485.7], [-56.949, 23453.4]]],
  [730, [[-129.421, 9428.9], [-12.836, 23458.3]]]
];

const scene = getScene("mars-moons");
const map = { ...rulesOf(scene), solver: "newton" };
const start = prepare(scene.bodies, map);
const usual = APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick);
const days = daysPerUnit(map.au);
const KM = 1.495978707e8 * map.au;
const DEGREES = 180 / Math.PI;
const turn = (angle) => ((angle % 360) + 540) % 360 - 180;
const seen = (bodies, name) => {
  const [mars, moon] = ["Mars", name].map((id) => bodies.find((body) => body.id === id));
  const [x, y] = [moon.position.x - mars.position.x, moon.position.y - mars.position.y];
  return { angle: Math.atan2(y, x) * DEGREES, km: Math.hypot(x, y) * KM };
};

// How far each moon is from its real place, at worst, up to the given day. The simple way takes steps as on the page;
// the two exact ones take longer ones, which saves a minute.
function compare(rules, until) {
  let [bodies, day] = [start, 0];
  const worst = NAMES.map(() => ({ angle: 0, km: 0 }));
  for (const [next, places] of NASA.filter(([at]) => at <= until)) {
    const count = Math.ceil((next - day) / days / usual / (rules.solver === "newton" ? 1 : 16));
    const dt = (next - day) / days / count;
    for (let i = 0; i < count; i += 1) bodies = moveBodies(bodies, dt, rules, { time: day / days + i * dt });
    day = next;
    places.forEach(([angle, km], i) => {
      const now = seen(bodies, NAMES[i]);
      worst[i] = { angle: Math.max(worst[i].angle, Math.abs(turn(now.angle - angle))), km: Math.max(worst[i].km, Math.abs(now.km / km - 1)) };
    });
  }
  return worst;
}
const told = (worst) => worst.map(({ angle, km }, i) => `${NAMES[i]} ${angle.toFixed(2)} (${(100 * km).toFixed(2)}%)`).join(", ");
const without = (change) => ({ ...map, solver: "precise", flat: { mars: { ...map.flat.mars, ...change } } });

for (const { id, name } of SOLVERS) {
  const worst = compare({ ...map, solver: id }, 730);
  check(`${name}: Phobos and Deimos are where NASA has them, for two years`, worst[0].angle < 2 && worst[1].angle < 0.5 && worst.every(({ km }) => km < 2e-3), `degrees ${told(worst)}`);
}
{
  const smooth = compare(without({ lump: undefined }), 730);
  check("without the lump Phobos is some 20 degrees off after two years and Deimos 11", Math.abs(smooth[0].angle - 22) < 2 && Math.abs(smooth[1].angle - 10.7) < 1, told(smooth));
  const ball = compare({ ...map, solver: "precise", flat: null }, 10);
  check("around a round Mars Phobos is 9 degrees off after ten days", Math.abs(ball[0].angle - 8.9) < 0.5, told(ball));
}

// The pull of the lump against the slope of its published potential, all around Mars and at two times.
{
  const [C22, S22, ZERO, HOURS, WIDE] = [-0.84633026559830e-4 * Math.sqrt(5 / 12), 0.48939418321670e-4 * Math.sqrt(5 / 12), 176.968, 24.622962, 3396 / KM];
  const [mars, moon] = [start[0], start[1]];
  const still = (body, x, y) => ({ ...body, position: { x, y }, velocity: { x: 0, y: 0 } });
  const potential = (x, y, time) => {
    const along = 2 * (Math.atan2(y, x) - (ZERO + 360 * 24 / HOURS * time * days) / DEGREES);
    return mars.mass / Math.hypot(x, y) ** 3 * WIDE ** 2 * 3 * (C22 * Math.cos(along) + S22 * Math.sin(along));
  };
  const small = 1e-7;
  const push = (x, y, flat, time) => moveBodies([still(mars, 0, 0), still(moon, x, y)], small, { ...map, solver: "precise", flat }, { time })[1].velocity;
  let worst = 0;
  for (const time of [0, 100 / days]) for (const far of [1.1, 2.76, 6.9]) for (let i = 0; i < 12; i += 1) {
    const [x, y] = [far * WIDE * Math.cos(i * 0.53), far * WIDE * Math.sin(i * 0.53)];
    const [with_, round] = [push(x, y, map.flat, time), push(x, y, { mars: { ...map.flat.mars, lump: undefined } }, time)];
    const step = 1e-5 * far * WIDE;
    const expected = [potential(x + step, y, time) - potential(x - step, y, time), potential(x, y + step, time) - potential(x, y - step, time)].map((value) => value / 2 / step);
    const got = [with_.x - round.x, with_.y - round.y].map((value) => value / small);
    worst = Math.max(worst, Math.hypot(got[0] - expected[0], got[1] - expected[1]) / Math.hypot(...expected));
  }
  check("the pull of the lump belongs to the published terms, and turns with Mars", worst < 1e-4, worst.toExponential(1));
}
{
  const rules = { ...map, solver: "precise" };
  const { softeningLength } = SOLVERS.find(({ id }) => id === "precise");
  const whole = (bodies) => createInvariantSnapshot(bodies, { softeningLength }).totalEnergy + extraEnergyOf(bodies, rules);
  const momentum = (bodies) => ["x", "y"].map((axis) => bodies.reduce((sum, body) => sum + body.mass * body.velocity[axis], 0));
  let [bodies, drift, moved] = [start, 0, 0];
  const when = { time: 0, work: 0 };
  const [first, held] = [whole(bodies), momentum(bodies)];
  for (let i = 0; i < 20000; i += 1) {
    bodies = moveBodies(bodies, usual, rules, when);
    when.time += usual;
    moved = Math.max(moved, Math.abs(whole(bodies) / first - 1));
    drift = Math.max(drift, Math.abs((whole(bodies) - when.work) / first - 1));
  }
  const speed = start[1].mass * Math.hypot(start[1].velocity.x, start[1].velocity.y);
  check("energy is kept once the work of the lump is counted", drift < 1e-8 && moved > 100 * drift, `${drift.toExponential(1)}, without it ${moved.toExponential(1)}`);
  check("Mars is pushed back as much", Math.hypot(...momentum(bodies).map((value, i) => value - held[i])) < 1e-9 * speed);
}
{
  const kept = start.slice(1).filter((body) => {
    const { km, tonnes } = SOLAR_SYSTEM[body.object.named];
    return Math.abs(radiusOnMap(body, map.au) * KM / km - 1) < 1e-4 && Math.abs(body.mass / KINDS.asteroid.unit.mass / tonnes - 1) < 1e-6;
  });
  check("both moons have their published size and mass", kept.length === 2, kept.map(({ name }) => name).join(", "));
}

process.exitCode = failed ? 1 : 0;
