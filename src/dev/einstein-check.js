// Headless check of Einstein's correction and of the measuring of turning orbits. Run: node src/dev/einstein-check.js
import { einstein, isTooStrong } from "../physics/solvers/einstein.js";
import { solverOf } from "../physics/solvers/index.js";
import { precise } from "../physics/solvers/precise.js";
import { PALETTE } from "../objects/catalog.js";
import { addBody } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { EXCEPTIONS, prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createTurning } from "../simulation/turning.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const open = (scene, solver, watch = scene.watch, bodies = scene.bodies) => {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(scene), { solver });
  state.simulation.bodies = prepare(bodies, state.simulation);
  state.simulation.pace = paceOf(state.simulation.bodies, state.simulation.calm, state.simulation.heavy, state.simulation.quick);
  if (watch) state.simulation.turning = createTurning(watch);
  return state;
};
const SECONDS = 180 * 3600 / Math.PI;

// How far an orbit turns each time around, and how long that takes, as the page measures it.
function measure(scene, solver, turns, watch) {
  const state = open(scene, solver, watch);
  const { turning } = state.simulation;
  for (let i = 0; turning.passes < turns && i < 3e6; i += 1) stepSimulation(state);
  const days = turning.period * state.simulation.daysPerUnit;
  return { passes: turning.passes, angle: turning.turned / turning.passes, days, century: turning.turned / turning.passes * SECONDS * 36525 / days, year: turning.turned / turning.passes * 180 / Math.PI * 365.25 / days, expected: turning.expected };
}

// Published numbers.
const mercury = measure(getScene("mercury"), "einstein", 40);
check("Mercury's orbit turns by the published 42.98 arcseconds per century", Math.abs(mercury.century - 42.98) < 0.05, mercury.century.toFixed(3));
const still = measure(getScene("mercury"), "precise", 40);
check("precise Newton leaves it where it is", Math.abs(still.century) < 0.01, `${still.century.toExponential(1)} arcseconds`);
const wrong = measure(getScene("mercury"), "newton", 40);
check("simple Newton turns it the wrong way, more than a hundred times faster, as the page says", wrong.century < -100 * 42.98 && wrong.century > -1000 * 42.98, `${(wrong.century / 42.98).toFixed(0)} times`);
const s2 = measure(getScene("galactic-center"), "einstein", 2, "s2");
const s2still = measure(getScene("galactic-center"), "precise", 2, "s2");
const s2own = (s2.angle - s2still.angle) * SECONDS / 60;
check("the star S2 turns by about 12 arcminutes each time, as measured", Math.abs(s2own - 12.1) < 0.3, `${s2own.toFixed(2)}`);
const pulsar = measure(getScene("hulse-taylor"), "einstein", 20);
check("two neutron stars of equal weight: 4.2266 degrees per year, as measured", Math.abs(pulsar.year - 4.2266) < 0.03, pulsar.year.toFixed(4));
const rosette = measure(getScene("rosette"), "einstein", 5);
check("Rosette: about six degrees each time, a few percent from the formula of 1915", Math.abs(rosette.angle / rosette.expected - 1) < 0.05 && Math.abs(rosette.angle * 180 / Math.PI - 6) < 0.6, `${(rosette.angle * 180 / Math.PI).toFixed(2)}, formula ${(rosette.expected * 180 / Math.PI).toFixed(2)}`);

// Its own conserved quantities come from another formula than the motion. What is left must shrink as the fourth power of
// the speed of light: then every term of the first correction is right, also between three bodies of similar weight.
const three = [[1, 0.5, 0, 0, 0.5], [0.6, -0.7, 0.2, -0.1, -0.7], [0.3, 0.1, 1.6, -0.8, 0.1]]
  .map(([mass, x, y, u, w], i) => ({ id: `${i}`, mass, position: { x, y }, velocity: { x: u, y: w } }));
const slip = (lightSpeed) => {
  let bodies = three;
  const first = einstein.invariants(bodies, { lightSpeed });
  const worst = [0, 0, 0];
  for (let i = 0; i < 4000; i += 1) {
    bodies = einstein.step(bodies, 0.0005, { lightSpeed });
    const now = einstein.invariants(bodies, { lightSpeed });
    [now.totalEnergy - first.totalEnergy, now.totalAngularMomentum - first.totalAngularMomentum, Math.hypot(now.totalMomentum.x - first.totalMomentum.x, now.totalMomentum.y - first.totalMomentum.y)]
      .forEach((value, k) => { worst[k] = Math.max(worst[k], Math.abs(value)); });
  }
  return worst;
};
const [near, far] = [slip(40), slip(80)];
const falls = near.map((value, i) => value / far[i]);
check("three bodies: energy, turning and momentum of the theory hold up to the next order", falls.every((value) => value > 13 && value < 19), `twice the speed of light, ${falls.map((value) => value.toFixed(1)).join(", ")} times less`);

const same = (a, b, limit) => a.every((body, i) => ["position", "velocity"].every((key) => Math.hypot(body[key].x - b[i][key].x, body[key].y - b[i][key].y) <= limit));
let [slow, plain, there] = [three, three, three];
for (let i = 0; i < 1000; i += 1) [slow, plain] = [einstein.step(slow, 0.001, { lightSpeed: 1e9 }), precise.step(plain, 0.001)];
check("with an endless speed of light it is Newton again", same(slow, plain, 1e-12));
for (const way of [1, -1]) for (let i = 0; i < 500; i += 1) there = einstein.step(there, way * 0.001, { lightSpeed: 40 });
check("run backwards, it returns to its start", same(there, three, 1e-9));

// What the line on the page follows.
const follow = (id) => {
  const state = open(getScene("solar-system"), "einstein", id);
  for (let i = 0; i < 5; i += 1) stepSimulation(state);
  return state.simulation.turning.center;
};
const [sun, , , earth] = getScene("solar-system").bodies;
check("planets are measured around the Sun, and the Sun around nothing", follow(earth.id) === sun.id && follow(sun.id) === null, `${earth.name}, ${sun.name}`);

// Where the correction means nothing.
const hole = PALETTE.find((item) => item.id === "supermassive").object;
const crowded = addBody(getScene("mercury").bodies, hole, { x: 0.5, y: 0.4 });
const light = rulesOf(getScene("mercury"));
check("too close to a giant hole it steps back and says so", isTooStrong(crowded, light) && same(einstein.step(crowded, 0.001, light), precise.step(crowded, 0.001), 0) && einstein.invariants(crowded, light) === null);
const allowed = SCENES.filter((scene) => !EXCEPTIONS.einstein(scene));
check("no scene starts there", allowed.every((scene) => !isTooStrong(open(scene).simulation.bodies, rulesOf(scene))));
check("it runs in every scene with a true scale", allowed.every((scene) => {
  const state = open(scene, "einstein");
  for (let i = 0; i < 100; i += 1) stepSimulation(state);
  return solverOf(state.simulation) === einstein && state.simulation.bodies.every(({ position, velocity }) => [position.x, position.y, velocity.x, velocity.y].every(Number.isFinite));
}), `${allowed.length} of ${SCENES.length}`);
const refused = SCENES.filter((scene) => EXCEPTIONS.einstein(scene));
check("elsewhere it gives way to Newton", refused.every((scene) => solverOf({ ...rulesOf(scene), solver: "einstein" }).id === (EXCEPTIONS.solvers(scene) ? "newton" : "precise")), refused.map((scene) => scene.id).join(", "));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
