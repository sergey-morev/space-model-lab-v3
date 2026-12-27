// Headless check that real maps put every body where it belongs, and not only keep its energy. Run: node src/dev/accuracy-check.js
// The reference is the same map with a quarter of the step by the precise way, whose own error falls 256 times when the step is halved.
import { APP_CONFIG } from "../config.js";
import { createObject, describe } from "../objects/catalog.js";
import { solverOf } from "../physics/solvers/index.js";
import { setObject } from "../simulation/edit.js";
import { moveBodies } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { SCENES } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad: bad.filter(Boolean), detail });
const maps = SCENES.filter((scene) => rulesOf(scene).measurable);

check("real maps open with the precise way or with Einstein, the others with the accepted core", SCENES.map((scene) => {
  const wanted = scene.solver ?? (rulesOf(scene).measurable ? "precise" : "newton");
  return solverOf(rulesOf(scene)).id !== wanted && `${scene.id}: ${solverOf(rulesOf(scene)).id}`;
}), `${maps.length} real maps`);
check("a map without a scene and the two accepted presets keep the accepted core", [solverOf(rulesOf(null)).id !== "newton" && "no scene", createAppState().ui.solver !== null && "a choice nobody made"]);

// Angles of all bodies around the heaviest one after so many usual steps.
const STEPS = 3000;
function anglesOf(scene, solver, share) {
  const { simulation } = createAppState();
  Object.assign(simulation, rulesOf(scene), solver && { solver });
  simulation.bodies = prepare(scene.bodies, simulation);
  const dt = APP_CONFIG.physics.timeStep * paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick) * share;
  for (let i = 0; i < STEPS / share; i += 1) simulation.bodies = moveBodies(simulation.bodies, dt, simulation, { time: i * dt });
  const center = simulation.bodies.reduce((most, body) => (body.mass > most.mass ? body : most));
  return new Map(simulation.bodies.filter((body) => body !== center).map(({ name, position: { x, y } }) => [name, Math.atan2(y - center.position.y, x - center.position.x)]));
}
const furthest = (found, wanted) => Math.max(...[...wanted].map(([name, angle]) => Math.abs(Math.atan2(Math.sin(found.get(name) - angle), Math.cos(found.get(name) - angle))))) * 180 / Math.PI;
const LIMIT = 1e-6; // degrees
const byNewton = maps.filter((scene) => !scene.solver);
const reference = new Map(byNewton.map((scene) => [scene.id, anglesOf(scene, "precise", 0.25)]));
const errors = byNewton.map((scene) => [scene.id, furthest(anglesOf(scene, null, 1), reference.get(scene.id))]);
check(`as it opens, a real map is right to ${LIMIT} degrees after ${STEPS} steps`, errors.map(([id, error]) => !(error < LIMIT) && `${id}: ${error}`), `largest ${Math.max(...errors.map(([, error]) => error)).toExponential(1)}`);
const simple = furthest(anglesOf(SCENES.find(({ id }) => id === "solar-system"), "newton", 1), reference.get("solar-system"));
check("the same measurement sees the error of the simple way", [!(simple > 1) && simple], `${simple.toFixed(1)} degrees in the Solar System`);

// Heavy bodies that fall towards each other become one. Within a step they can be through each other and far apart again.
const FAR = 400;
const kinds = [["supermassive", 4.3e6], ["quasar", 1e8], ["black-hole", 10], ["black-hole", 80], ["neutron", 1.4]].map(([kind, mass]) => createObject(kind, { mass, life: 0 }));
let falls = 0;
const lost = [];
for (const scene of SCENES.filter((item) => rulesOf(item).nearTides)) {
  for (const solver of ["newton", "precise"]) {
    for (const object of kinds) {
      const { mass } = describe(object);
      for (const [apart, aside] of [[0.8, 0], [1.05, 0], [1.6, 0], [3, 0], [1.6, 0.1]]) {
        const state = createAppState();
        const { simulation } = state;
        Object.assign(simulation, rulesOf(scene), { solver });
        const { inner } = simulation.nearTides;
        const speed = aside * Math.sqrt(2 * mass / (apart * inner));
        const two = [0, 1].map((i) => setObject([{ id: `heavy-${i}`, name: `heavy-${i}`, position: { x: FAR + i * apart * inner, y: 0 }, velocity: { x: 0, y: i ? speed / 2 : -speed / 2 } }], `heavy-${i}`, object)[0]);
        simulation.bodies = prepare(two, simulation);
        simulation.tides = tidesFor(simulation, false);
        simulation.pace = paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick);
        const time = Math.PI * Math.sqrt((apart * inner) ** 3 / (4 * mass)); // twice what a fall from rest takes
        const steps = 10 + time / (APP_CONFIG.physics.timeStep * simulation.pace);
        for (let i = 0; i < steps && simulation.bodies.length > 1; i += 1) stepSimulation(state);
        const [one, other] = simulation.bodies;
        falls += 1;
        const drift = Math.hypot(one.velocity.x, one.velocity.y) / Math.sqrt(2 * mass / inner);
        if (other || !(one.mass > 1.7 * mass) || drift > 1e-6) lost.push(`${scene.id} ${solver} ${object.kind} of ${mass} from ${apart}, ${aside} aside: ${other ? "two left" : `mass ${one.mass / mass}, drift ${drift}`}`);
      }
    }
  }
}
check("two compact bodies that fall towards each other become one, from any distance and by either way", lost.length ? [`${lost.length}: ${lost.slice(0, 5).join("; ")}`] : [], `${falls} falls`);

for (const { name, bad, detail } of results) console.log(`${bad.length ? "FAIL" : "PASS"}: ${name}${bad.length || detail ? ` (${bad.length ? bad.join(", ") : detail})` : ""}`);
if (results.some(({ bad }) => bad.length)) process.exitCode = 1;
