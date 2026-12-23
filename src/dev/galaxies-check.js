// Headless check of galaxies: their stars, tides, mergers. Run: node src/dev/galaxies-check.js
import { APP_CONFIG } from "../config.js";
import { PALETTE } from "../objects/catalog.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { createDiscs, radiusOf, refreshDiscs } from "../simulation/discs.js";
import { addBody, setObject } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { discsFor, fits, prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const object = (id) => PALETTE.find((item) => item.id === id).object;

function start(scene, given = scene.bodies) {
  const state = createAppState();
  const rules = rulesOf(scene);
  const bodies = prepare(given, rules);
  Object.assign(state.simulation, rules, { bodies, tides: null, twin: null, pace: paceOf(bodies, rules.calm) });
  state.simulation.discs = discsFor(state.simulation);
  return state;
}
const lab = getScene("galaxy-lab");
const farFrom = ({ discs, bodies }, id) => {
  const { position, object: { radius } } = bodies.find((body) => body.id === id);
  const size = radiusOf({ object: { radius } });
  const own = discs.stars.filter((star) => star.host === id);
  return own.map((star) => Math.hypot(star.x - position.x, star.y - position.y) / size).sort((a, b) => a - b);
};
const momentum = (bodies) => bodies.reduce(([x, y], body) => [x + body.mass * body.velocity.x, y + body.mass * body.velocity.y], [0, 0]);

// Between first pass and merger: the time is the sandbox's own, but the order of events is that of real galaxies.
for (const scene of SCENES.filter((item) => item.galaxies && !item.still && item.bodies.length)) {
  const state = start(scene);
  const { simulation } = state;
  const scale = simulation.bodies.reduce((sum, body) => sum + body.mass * Math.hypot(body.velocity.x, body.velocity.y), 0);
  const energy = computeTotalEnergy(simulation.bodies);
  let [drift, passed, before, joined] = [0, null, Infinity, null];
  while (simulation.stepCount < 13000 && !joined) {
    stepSimulation(state);
    const [a, b] = simulation.bodies;
    const million = simulation.time * simulation.daysPerUnit / 365.25e6;
    if (!b) {
      joined = million;
      break;
    }
    const gap = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
    if (gap > before) passed ??= million;
    before = gap;
    const moving = [a, b].reduce((sum, body) => sum + 0.5 * body.mass * (body.velocity.x ** 2 + body.velocity.y ** 2), 0);
    drift = Math.max(drift, Math.abs(computeTotalEnergy(simulation.bodies) + simulation.discs.lost - energy) / moving);
  }
  const { discs, bodies } = simulation;
  check(`${scene.id}: a first pass, then a long way out before they join`, passed > 50 && (!joined || joined > passed + 500), `pass after ${Math.round(passed)}, ${joined ? `one galaxy after ${Math.round(joined)}` : "still two"} million years`);
  check(`${scene.id}: stars and centers stay finite`, discs.stars.every((star) => Number.isFinite(star.x + star.y + star.vx + star.vy)) && bodies.every((body) => Number.isFinite(body.position.x + body.velocity.x)));
  check(`${scene.id}: energy lost by friction is counted`, drift <= APP_CONFIG.tolerances.relativeEnergyDrift, drift.toExponential(2));
  check(`${scene.id}: momentum holds`, Math.hypot(...momentum(bodies)) / scale < 1e-9);
}

// A galaxy left alone must keep its shape: a drawing must not fall apart by itself.
// In round galaxies all stars also move in and out, so the outer edge breathes more than that of a disc.
for (const [id, change] of [["milky-way", 0.02], ["spiral-back", 0.02], ["m87", 0.25]]) {
  const alone = start(lab, addBody([], object(id), { x: 0, y: 0 }, { x: 0, y: 0 }));
  const before = farFrom(alone.simulation, alone.simulation.bodies[0].id);
  for (let i = 0; i < 6000; i += 1) stepSimulation(alone);
  const after = farFrom(alone.simulation, alone.simulation.bodies[0].id);
  const at = (list, part) => list[Math.floor(part * (list.length - 1))];
  check(`${id}: alone, it keeps its size`, [0.5, 0.95].every((part) => Math.abs(at(after, part) / at(before, part) - 1) < change), [0.5, 0.95].map((part) => (at(after, part) / at(before, part)).toFixed(3)).join());
}

// Toomre and Toomre 1972: a disc that turns along with the flyby grows a tail, one that turns against it does not.
const turns = start(getScene("two-turns"));
const reach = { along: 0, against: 0 };
const share = (id) => { const list = farFrom(turns.simulation, id); return list.filter((far) => far > 1.6).length / list.length; };
while (turns.simulation.bodies.length === 2 && turns.simulation.stepCount < 6000) {
  stepSimulation(turns);
  if (turns.simulation.stepCount % 100 === 0) for (const id of ["along", "against"]) reach[id] = Math.max(reach[id], share(id));
}
check("a disc that turns along with the flyby loses more stars", reach.along > 1.5 * reach.against, JSON.stringify(reach));

// Objects on the right maps, and sliders.
check("galaxies only fit on maps of galaxies", PALETTE.every(({ object: item }) => SCENES.every((scene) => fits(item, rulesOf(scene)) === (item.kind === "halo" ? Boolean(scene.clusters) : (item.kind === "galaxy") === Boolean(scene.galaxies || scene.clusters)))));
const one = prepare(addBody([], object("milky-way"), { x: 0, y: 0 }, { x: 0, y: 0 }), rulesOf(lab));
const discs = createDiscs(one);
const first = discs.stars[0];
const [older] = setObject(one, one[0].id, { ...one[0].object, life: 1 });
refreshDiscs(discs, one[0], older);
check("a new age recolors the stars where they are", discs.stars[0] === first && first.color === older.color && older.color !== one[0].color);
const [wider] = setObject(one, one[0].id, { ...one[0].object, radius: 2 * one[0].object.radius });
refreshDiscs(discs, older, wider);
check("a new size sets the stars up again", discs.stars[0] !== first && discs.stars.length === discs.count);
check("many galaxies keep the number of stars in bounds", createDiscs(Array.from({ length: 30 }, (_, i) => ({ ...one[0], id: `g${i}` }))).stars.length <= 6000);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some((item) => !item.pass)) process.exitCode = 1;
