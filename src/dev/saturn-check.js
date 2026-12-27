// Headless check of the moons of Saturn against positions computed by NASA. Run: node src/dev/saturn-check.js
// jupiter-check.js holds what is common to both planets: the rate of the first term, energy, action and reaction.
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

const NAMES = ["Mimas", "Enceladus", "Tethys", "Dione", "Rhea", "Titan"];
// NASA JPL Horizons, ephemeris SAT441: day after 1 January 2000, noon; for each moon its direction in degrees along the
// equator of Saturn and its distance in km. The start of the scene is not among them.
const NASA = [
  [1, [[-147.645, 183944], [84.565, 237999], [17.772, 294652], [-51.286, 377520], [131.740, 526954], [29.799, 1256697]]],
  [10, [[46.072, 186722], [-69.792, 238492], [-65.973, 294643], [52.179, 378247], [128.968, 526987], [-125.021, 1191552]]],
  [100, [[-133.478, 182101], [175.374, 237070], [176.859, 294696], [10.537, 378151], [101.066, 527211], [102.029, 1228296]]],
  [365, [[-65.261, 188418], [-39.973, 237016], [-48.076, 294676], [-52.628, 377020], [-20.861, 527408], [-29.167, 1241913]]],
  [730, [[36.233, 187304], [97.163, 237166], [76.821, 294654], [77.465, 378209], [-93.992, 526756], [-67.974, 1219050]]]
];

const scene = getScene("saturn-moons");
const map = { ...rulesOf(scene), solver: "newton" };
const start = prepare(scene.bodies, map);
const usual = APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick);
const days = daysPerUnit(map.au);
const KM = 1.495978707e8 * map.au;
const DEGREES = 180 / Math.PI;
const turn = (angle) => ((angle % 360) + 540) % 360 - 180;
const seen = (bodies, name) => {
  const [saturn, moon] = ["Saturn", name].map((id) => bodies.find((body) => body.id === id));
  const [x, y] = [moon.position.x - saturn.position.x, moon.position.y - saturn.position.y];
  return { angle: Math.atan2(y, x) * DEGREES, km: Math.hypot(x, y) * KM };
};

// How far each moon is from its real place, at worst, up to the given day. The simple way takes steps as on the page;
// the two exact ones take longer ones, which saves a minute.
function compare(rules, until) {
  let [bodies, day] = [start, 0];
  const worst = NAMES.map(() => ({ angle: 0, km: 0 }));
  for (const [next, places] of NASA.filter(([at]) => at <= until)) {
    const count = Math.ceil((next - day) / days / usual / (rules.solver === "newton" ? 1 : 8));
    for (let i = 0; i < count; i += 1) bodies = moveBodies(bodies, (next - day) / days / count, rules);
    day = next;
    places.forEach(([angle, km], i) => {
      const now = seen(bodies, NAMES[i]);
      worst[i] = { angle: Math.max(worst[i].angle, Math.abs(turn(now.angle - angle))), km: Math.max(worst[i].km, Math.abs(now.km / km - 1)) };
    });
  }
  return worst;
}
const told = (worst) => worst.map(({ angle, km }, i) => `${NAMES[i]} ${angle.toFixed(2)} (${(100 * km).toFixed(2)}%)`).join(", ");

// The last bit for Mimas is the price of a flat map: with the tilt of its orbit, 1.6 degrees, kept in a separate
// three-dimensional calculation it ends up within half a degree.
for (const { id, name } of SOLVERS) {
  const worst = compare({ ...map, solver: id }, 730);
  check(`${name}: the six moons are where NASA has them, for two years`, worst.every(({ angle }, i) => angle < (i ? 0.5 : 1.75)) && worst.every(({ km }) => km < 5e-3), `degrees ${told(worst)}`);
}
{
  const { saturn } = map.flat;
  const first = compare({ ...map, flat: { saturn: { ...saturn, j4: 0 } } }, 730);
  check("without the second term Mimas is 10 to 15 degrees off after two years", first[0].angle > 10 && first[0].angle < 15, first[0].angle.toFixed(1));
  const ball = compare({ ...map, flat: null }, 10);
  check("around a round Saturn Mimas is 20 degrees behind after ten days", Math.abs(ball[0].angle - 20.6) < 1, ball[0].angle.toFixed(1));
}

// The pull itself and its energy, against the formulas of the first two terms above the equator.
{
  const { j2, j4, wide } = map.flat.saturn;
  const at = (x) => [{ ...start[0], position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }, { ...start[1], position: { x, y: 0 }, velocity: { x: 0, y: 0 } }];
  const pull = (x, flat) => moveBodies(at(x), 1e-7, { ...map, solver: "precise", flat })[1].velocity.x;
  const bad = [1.01, 1.5, 3, 20].filter((times) => {
    const expected = 1.5 * j2 / times ** 2 - 15 / 8 * j4 / times ** 4;
    return !(Math.abs((pull(times * wide, map.flat) / pull(times * wide, null) - 1) / expected - 1) < 1e-4);
  });
  check("the extra pull follows the formula from the clouds outward", !bad.length, bad.join());
  // Force is the slope of the energy.
  const [x, dx] = [1.5 * wide, 1e-4 * wide];
  const slope = -(extraEnergyOf(at(x + dx), map) - extraEnergyOf(at(x - dx), map)) / (2 * dx);
  const force = -start[0].mass * start[1].mass / x ** 2 * (1.5 * j2 / 1.5 ** 2 - 15 / 8 * j4 / 1.5 ** 4);
  check("its energy belongs to the same pull", Math.abs(slope / force - 1) < 1e-6, (slope / force).toFixed(8));

  const rules = { ...map, solver: "precise" };
  const { softeningLength } = SOLVERS.find(({ id }) => id === "precise");
  const whole = (bodies) => createInvariantSnapshot(bodies, { softeningLength }).totalEnergy + extraEnergyOf(bodies, rules);
  let [bodies, drift] = [start, 0];
  const first = whole(bodies);
  for (let i = 0; i < 10000; i += 1) { bodies = moveBodies(bodies, usual, rules); if (i % 50 === 0) drift = Math.max(drift, Math.abs(whole(bodies) / first - 1)); }
  check("energy is kept", drift < 1e-8, drift.toExponential(1));
}
// Mimas and Enceladus are smaller than the sliders for planets go. They keep their published sizes and masses all the same.
{
  const kept = start.slice(1).filter((body) => {
    const { km, earths } = SOLAR_SYSTEM[body.object.named];
    return Math.abs(radiusOnMap(body, map.au) * KM / km - 1) < 1e-4 && Math.abs(body.mass / KINDS.rocky.unit.mass / earths - 1) < 1e-6;
  });
  check("every moon has its published size and mass", kept.length === 6, kept.map(({ name }) => name).join(", "));
}
// The map of Jupiter is to stay as it was: it has no second term.
check("Jupiter keeps its one term", Object.keys(map.flat.jupiter).sort().join() === "j2,wide" && map.flat.jupiter.j2 === 0.014736);

process.exitCode = failed ? 1 : 0;
