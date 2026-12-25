// Headless check of the ways to compute gravity. Run: node src/dev/solvers-check.js
import { APP_CONFIG } from "../config.js";
import { integrateStep } from "../physics/integrator.js";
import { SOLVERS, solverOf } from "../physics/solvers/index.js";
import { advance, precise } from "../physics/solvers/precise.js";
import { newton } from "../physics/solvers/newton.js";
import { PALETTE } from "../objects/catalog.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { addBody } from "../simulation/edit.js";
import { roundOrbits } from "../simulation/round.js";
import { EXCEPTIONS, prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const dt = APP_CONFIG.physics.timeStep;
const same = (a, b) => a.every((body, i) => ["x", "y"].every((axis) => body.position[axis] === b[i].position[axis] && body.velocity[axis] === b[i].velocity[axis]));
const open = (scene, solver, bodies = scene.bodies) => {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(scene), { solver });
  state.simulation.bodies = prepare(bodies, state.simulation);
  return state;
};

// The simple way is the accepted core, bit for bit.
const solar = getScene("solar-system");
let [plain, wrapped] = [solar.bodies, solar.bodies];
for (let i = 0; i < 1000; i += 1) {
  plain = integrateStep(plain, { dt }).bodies;
  wrapped = newton.step(wrapped, dt);
}
check("Newton is the accepted core, bit for bit", same(plain, wrapped));
check("Newton is used unless something else was chosen", solverOf({}) === newton && solverOf({ solvable: true, solver: "removed" }) === newton && solverOf({ solvable: false, solver: "precise" }) === newton && createAppState().simulation.solver === "newton");
check("every way explains itself", SOLVERS.every((solver) => ["name", "what", "why", "limits", "price"].every((field) => solver[field]?.length > 3)), SOLVERS.map(({ name }) => name).join(", "));

// Order: an orbit of Mercury's shape, 10 turns, against the exact answer: back where it started.
const e = 0.2056;
const missed = (perTurn) => {
  const [q, v] = [Float64Array.from([0, 0, 1 - e, 0]), Float64Array.from([0, 0, 0, Math.sqrt((1 + e) / (1 - e))])];
  for (let i = 0; i < 10 * perTurn; i += 1) advance([1, 0], q, v, 2 * Math.PI / perTurn, 1);
  return Math.hypot(q[2] - (1 - e), q[3]);
};
const [coarse, fine] = [missed(20), missed(40)];
check("half the step makes the error about 256 times smaller: eighth order", coarse / fine > 180 && coarse / fine < 700, (coarse / fine).toFixed(0));

// The direction of the longest axis of an orbit, followed over the years. Newton alone: it must stay where it is.
const SECONDS = 180 * 3600 / Math.PI;
function turning(solver, years) {
  const state = open(solar, solver, solar.bodies.filter((body) => ["Sun", "Mercury"].includes(body.name)));
  const { simulation } = state;
  let [total, last] = [0, null];
  while (simulation.time * simulation.daysPerUnit < years * 365.25) {
    stepSimulation(state);
    const [sun, planet] = simulation.bodies;
    const [x, y] = [planet.position.x - sun.position.x, planet.position.y - sun.position.y];
    const [u, w] = [planet.velocity.x - sun.velocity.x, planet.velocity.y - sun.velocity.y];
    const [spin, mass, away] = [x * w - y * u, sun.mass + planet.mass, Math.hypot(x, y)];
    const now = Math.atan2(-u * spin / mass - y / away, w * spin / mass - x / away);
    if (last !== null) total += Math.atan2(Math.sin(now - last), Math.cos(now - last));
    last = now;
  }
  return total * SECONDS * 100 / years;
}
const [loose, tight] = [turning("newton", 20), turning("precise", 20)];
check("the simple way turns Mercury's orbit by more than 100 degrees per century, as the page says", Math.abs(loose) > 100 * 3600 && Math.abs(loose) < 160 * 3600, `${(loose / 3600).toFixed(0)} degrees`);
check("the precise way turns it by less than a hundredth of an arcsecond: Einstein's 43 would be seen", Math.abs(tight) < 0.01, `${tight.toExponential(1)} arcseconds per century`);

const drift = (solver, bodies, steps, scene = solar) => {
  const state = open(scene, solver, bodies);
  const energy = () => computeTotalEnergy(state.simulation.bodies, { softeningLength: SOLVERS.find(({ id }) => id === solver).softeningLength });
  state.simulation.nearTides = null;
  const before = energy();
  for (let i = 0; i < steps; i += 1) stepSimulation(state);
  return Math.abs(energy() / before - 1);
};
const back = (() => {
  let bodies = solar.bodies;
  for (let i = 0; i < 1000; i += 1) bodies = precise.step(bodies, dt);
  for (let i = 0; i < 1000; i += 1) bodies = precise.step(bodies, -dt);
  return Math.max(...bodies.map((body, i) => Math.hypot(body.position.x - solar.bodies[i].position.x, body.position.y - solar.bodies[i].position.y)));
})();
check("run backwards, the Solar System returns to its start", back < 1e-9, back.toExponential(1));

// The case the owner found: a black hole of 10 Suns sends a planet close to the Sun.
const hole = PALETTE.find((item) => item.id === "black-hole").object;
for (const place of [{ x: 5, y: 3 }, { x: 2.1, y: -1.8 }, { x: 2, y: 1 }]) {
  const { bodies } = roundOrbits(addBody(solar.bodies, hole, place));
  const [before, after] = [drift("newton", bodies, 10000), drift("precise", bodies, 10000)];
  check(`with a black hole at ${place.x}, ${place.y} energy holds in the precise way`, after < 1e-6, `${after.toExponential(1)}, in the simple way ${before.toExponential(1)}`);
}

// Every scene.
const allowed = SCENES.filter((scene) => !EXCEPTIONS.solvers(scene));
check("the precise way runs in every scene without a reason against it", allowed.every((scene) => {
  const state = open(scene, "precise");
  for (let i = 0; i < 100; i += 1) stepSimulation(state);
  return state.simulation.bodies.every(({ position, velocity }) => [position.x, position.y, velocity.x, velocity.y].every(Number.isFinite));
}), `${allowed.length} of ${SCENES.length}`);
check("elsewhere the choice changes nothing", SCENES.filter((scene) => EXCEPTIONS.solvers(scene) && !scene.still && !scene.nebula).every((scene) => {
  const [a, b] = ["newton", "precise"].map((solver) => open(scene, solver));
  for (let i = 0; i < 50; i += 1) [a, b].forEach(stepSimulation);
  return same(a.simulation.bodies, b.simulation.bodies);
}));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
