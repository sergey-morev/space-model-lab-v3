// Headless check of the crowd of stars around the giant black hole. Run: node src/dev/crowd-check.js
import { APP_CONFIG } from "../config.js";
import { describe } from "../objects/catalog.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { removeBody } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { S_STARS, sizeInAu } from "../simulation/real-systems.js";
import { stepCrowd } from "../simulation/crowd.js";
import { crowdFor, prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const scene = getScene("star-crowd");
// Published periods in years, Gillessen et al. 2017. Only sizes and shapes are typed into the scene.
const YEARS = { S1: 166, S2: 16, S4: 77, S6: 192, S8: 92.9, S9: 51.3, S12: 58.9, S14: 55.3, S21: 37, S24: 331, S29: 101, S31: 108, S38: 19.2, S39: 81.1, S55: 12.8, S60: 87.1 };
const LIGHT = 299792.458;
const KM_S = 29.7847 / Math.sqrt(scene.au);

const open = (given = scene.bodies) => {
  const state = createAppState();
  const { simulation } = state;
  Object.assign(simulation, rulesOf(scene));
  simulation.bodies = prepare(given, simulation);
  Object.assign(simulation, { tides: tidesFor(simulation, false), crowd: crowdFor(simulation), pace: paceOf(simulation.bodies, simulation.calm, simulation.heavy) });
  return state;
};
const gap = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
const speed = (a, b) => Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
const orbitOf = (hole, star) => scene.au / (2 / gap(hole, star) - speed(hole, star) ** 2 / hole.mass);
const years = ({ time, daysPerUnit }) => time * daysPerUnit / 365.25;
const median = (points, hole) => points.map(({ x, y }) => Math.hypot(x - hole.x, y - hole.y)).sort((a, b) => a - b)[Math.floor(points.length / 2)];

const { simulation: first } = open();
const [hole, ...stars] = first.bodies;
const sizes = stars.map((star, i) => orbitOf(hole, star) / sizeInAu(S_STARS[i][1]) - 1);
check("all sixteen orbits have the published size", stars.length === 16 && sizes.every((miss) => Math.abs(miss) < 0.002), Math.max(...sizes.map(Math.abs)).toExponential(1));
const misses = stars.map((star) => [star.name, orbitOf(hole, star) ** 1.5 / Math.sqrt(hole.mass) / YEARS[star.name] - 1]);
check("their periods follow from the mass of the hole, within 2% of the published ones", misses.every(([, miss]) => Math.abs(miss) < 0.02), misses.map(([name, miss]) => `${name} ${(100 * miss).toFixed(1)}%`).join(", "));
check("young stars are blue, old ones red", stars.every((star) => (describe(star.object).temperature > 15000) !== ["S21", "S24", "S38"].includes(star.name)));
check("both ways around, on the way in and out", [1, -1].every((way) => stars.filter((star) => Math.sign(star.position.x * star.velocity.y - star.position.y * star.velocity.x) === way).length > 3
  && stars.filter((star) => Math.sign(star.position.x * star.velocity.x + star.position.y * star.velocity.y) === way).length > 3));

const ways = [0, 1, 2, 3].map((quarter) => open().simulation.crowd.points.filter(({ x, y }) => Math.floor((Math.atan2(y - hole.position.y, x - hole.position.x) + Math.PI) / (Math.PI / 2)) % 4 === quarter).length);
check("the swarm lies on all sides", Math.min(...ways) > 0.15 * scene.crowd.count, ways.join(", "));

// 120 years: S2 goes around seven times, S14 passes the hole twice.
const state = open();
const { simulation } = state;
const energy = computeTotalEnergy(simulation.bodies);
let [drift, near, fast, turned] = [0, Infinity, 0, 0];
let [last, period] = [null, null];
const crowdBefore = median(simulation.crowd.points, simulation.bodies[0].position);
while (years(simulation) < 120) {
  stepSimulation(state);
  const { bodies } = simulation;
  const [s2, s14] = ["s2", "s14"].map((id) => bodies.find((body) => body.id === id));
  if (!s2 || !s14) break;
  if (gap(s14, bodies[0]) < near) [near, fast] = [gap(s14, bodies[0]), speed(s14, bodies[0]) * KM_S];
  const heading = Math.atan2(s2.position.y - bodies[0].position.y, s2.position.x - bodies[0].position.x);
  if (last !== null) turned += Math.atan2(Math.sin(heading - last), Math.cos(heading - last));
  last = heading;
  if (!period && Math.abs(turned) >= 2 * Math.PI) period = years(simulation);
  if (simulation.stepCount % 20 === 0) drift = Math.max(drift, Math.abs(computeTotalEnergy(bodies) / energy - 1));
}
check("nobody is torn apart in 120 years", simulation.bodies.length === 17 && years(simulation) >= 120, `${simulation.bodies.length} bodies`);
check("S2: one simulated turn takes 16 years", Math.abs(period / 16 - 1) < 0.02, period?.toFixed(2));
check("S14 passes at about 57 AU and almost 4% of the speed of light", Math.abs(near * scene.au / 56.6 - 1) < 0.1 && fast / LIGHT > 0.035 && fast / LIGHT < 0.041, `${(near * scene.au).toFixed(1)} AU, ${(100 * fast / LIGHT).toFixed(2)}%`);
check("energy holds", drift <= APP_CONFIG.tolerances.relativeEnergyDrift, drift.toExponential(2));
const crowdAfter = median(simulation.crowd.points, simulation.bodies[0].position);
check("the swarm keeps its size and its stars", Math.abs(crowdAfter / crowdBefore - 1) < 0.15 && simulation.crowd.points.length > 0.95 * scene.crowd.count, `median distance ${crowdBefore.toFixed(0)}, then ${crowdAfter.toFixed(0)}; ${simulation.crowd.points.length} of ${scene.crowd.count}`);

// Without the hole nothing holds them.
const lost = open();
lost.simulation.bodies = removeBody(lost.simulation.bodies, "hole");
while (years(lost.simulation) < 120) stepSimulation(lost);
check("without the black hole everything flies apart", median(lost.simulation.crowd.points, { x: 0, y: 0 }) > 4 * crowdBefore && lost.simulation.bodies.every((body) => gap(body, { position: { x: 0, y: 0 } }) > 200), median(lost.simulation.crowd.points, { x: 0, y: 0 }).toFixed(0));
// By Einstein: nobody is lost, and the step is short enough to tell the turn of the orbits from its own error.
{
  const turnOf = ({ x, y, vx, vy }) => { // direction of the closest point and size of the ellipse, around a hole at rest
    const [far, square, outward] = [Math.hypot(x, y), vx * vx + vy * vy, x * vx + y * vy];
    return Math.atan2((square - hole.mass / far) * y - outward * vy, (square - hole.mass / far) * x - outward * vx);
  };
  const still = { ...hole, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  const map = { ...rulesOf(scene), bodies: [still] };
  const dt = APP_CONFIG.physics.timeStep * first.pace;
  const points = crowdFor(map).points.map((point) => ({ point, size: 1 / (2 / Math.hypot(point.x, point.y) - (point.vx ** 2 + point.vy ** 2) / hole.mass) })).sort((a, b) => a.size - b.size).slice(0, 41);
  const late = points.map(({ point, size }) => {
    const e2 = 1 - (point.x * point.vy - point.y * point.vx) ** 2 / (hole.mass * size);
    const steps = Math.round(2 * Math.PI * Math.sqrt(size ** 3 / hole.mass) / dt);
    const run = { ...map, solver: "precise", crowd: { points: [{ ...point }] } };
    for (let i = 0; i < steps && run.crowd.points.length; i += 1) stepCrowd(run, dt);
    if (!run.crowd.points.length) return null; // too close: the hole takes it
    const off = turnOf(run.crowd.points[0]) - turnOf(point);
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) / (6 * Math.PI * hole.mass / (map.lightSpeed ** 2 * size * (1 - e2)));
  }).filter((share) => share !== null).sort((a, b) => a - b);
  check("the error of the step is far smaller than Einstein's part, for the forty innermost stars", late.length > 38 && late[20] < 0.02 && late.at(-1) < 1, `half of them below ${(100 * late[20]).toFixed(1)}% of it, the worst ${(100 * late.at(-1)).toFixed(0)}%`);
  const other = open();
  other.simulation.solver = "einstein";
  const count = other.simulation.crowd.points.length;
  while (years(other.simulation) < 15) stepSimulation(other);
  check("by Einstein's correction the swarm holds too", other.simulation.crowd.points.length > 0.95 * count && other.simulation.crowd.points.every(({ x, y, vx, vy }) => [x, y, vx, vy].every(Number.isFinite)), `${other.simulation.crowd.points.length} of ${count}`);
}
const kept = crowdFor(simulation, simulation.crowd);
check("an edit keeps the swarm where it is", kept.points.length === simulation.crowd.points.length && kept.points[0].x === simulation.crowd.points[0].x && kept.points[0] !== simulation.crowd.points[0]);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some((item) => !item.pass)) process.exitCode = 1;
