// Headless check of galaxies: their stars, tides, mergers. Run: node src/dev/galaxies-check.js
import { APP_CONFIG } from "../config.js";
import { PALETTE } from "../objects/catalog.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { createDiscs, radiusOf, refreshDiscs } from "../simulation/discs.js";
import { addBody, decodeBodies, encodeBodies, moveBody, removeBody, setObject } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { KM_PER_SECOND } from "../simulation/galaxies.js";
import { energyOf } from "../simulation/mover.js";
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
  const body = bodies.find((item) => item.id === id);
  const [{ position }, size] = [body, radiusOf(body)];
  const own = discs.stars.filter((star) => star.host === id);
  return own.map((star) => Math.hypot(star.x - position.x, star.y - position.y) / size).sort((a, b) => a - b);
};
const momentum = (bodies) => bodies.reduce(([x, y], body) => [x + body.mass * body.velocity.x, y + body.mass * body.velocity.y], [0, 0]);

// Between first pass and merger: the time is the sandbox's own, but the order of events is that of real galaxies.
for (const scene of SCENES.filter((item) => item.galaxies && !item.still && item.bodies.length)) {
  const state = start(scene);
  const { simulation } = state;
  const scale = simulation.bodies.reduce((sum, body) => sum + body.mass * Math.hypot(body.velocity.x, body.velocity.y), 0);
  const energyNow = () => energyOf(simulation.bodies, simulation) ?? computeTotalEnergy(simulation.bodies);
  const energy = energyNow();
  const pushed = momentum(simulation.bodies);
  let [drift, passed, before, joined] = [0, null, Infinity, null];
  while (simulation.stepCount < 13000 && !joined) {
    stepSimulation(state);
    const [a, b] = simulation.bodies;
    const million = simulation.time * simulation.daysPerUnit / 365.25e6;
    if (!b) {
      joined = million;
      break;
    }
    const gap = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, (a.height ?? 0) - (b.height ?? 0));
    if (gap > before) passed ??= million;
    before = gap;
    const moving = [a, b].reduce((sum, body) => sum + 0.5 * body.mass * (body.velocity.x ** 2 + body.velocity.y ** 2 + (body.climb ?? 0) ** 2), 0);
    drift = Math.max(drift, Math.abs(energyNow() + simulation.discs.lost - energy) / moving);
  }
  const { discs, bodies } = simulation;
  check(`${scene.id}: a first pass, then a long way out before they join`, passed > 50 && (!joined || joined > passed + 500), `pass after ${Math.round(passed)}, ${joined ? `one galaxy after ${Math.round(joined)}` : "still two"} million years`);
  check(`${scene.id}: stars and centers stay finite`, discs.stars.every((star) => Number.isFinite(star.x + star.y + star.vx + star.vy)) && bodies.every((body) => Number.isFinite(body.position.x + body.velocity.x)));
  check(`${scene.id}: energy lost by friction is counted`, drift <= APP_CONFIG.tolerances.relativeEnergyDrift, drift.toExponential(2));
  check(`${scene.id}: momentum holds`, Math.hypot(...momentum(bodies).map((value, axis) => value - pushed[axis])) / scale < 1e-9);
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

// A hit from above makes a ring that runs outwards (Lynds and Toomre 1976).
const wheel = getScene("cartwheel");
const MILLION = 365.25e6;
const WIDTH = 0.06;
// Where the stars crowd most: stars for each step in distance from the middle.
function crest(radii) {
  const counts = new Map();
  for (const r of radii) counts.set(Math.floor(r / WIDTH), (counts.get(Math.floor(r / WIDTH)) ?? 0) + 1);
  const [place, count] = [...counts].reduce((best, item) => (item[1] > best[1] ? item : best));
  return { at: (place + 0.5) * WIDTH, share: count / radii.length };
}
function hit(given, millions, fine = 1) {
  const state = start(wheel, given);
  const { simulation } = state;
  simulation.pace /= fine;
  const found = [];
  let since = null;
  for (const goal of millions) {
    while (since === null || (simulation.time - since) * simulation.daysPerUnit / MILLION < goal) {
      stepSimulation(state);
      if (since === null && !(simulation.bodies[1]?.height > 0)) since = simulation.time;
    }
    const middle = simulation.bodies[0].position;
    const own = simulation.discs.stars.filter((star) => star.host === simulation.bodies[0].id);
    found.push({ ...crest(own.map((star) => Math.hypot(star.x - middle.x, star.y - middle.y))), own, middle });
  }
  return { found, simulation };
}
const lightYears = (units) => Math.round(units * 50) * 1000;
const [young, grown] = hit(wheel.bodies, [100, 200]).found;
const alone = hit([wheel.bodies[0]], [100]).found[0];
check("cartwheel: a ring runs outwards", young.share > 2 * alone.share && grown.at > young.at + 0.2, `${lightYears(young.at)} light-years after 100 million years, ${lightYears(grown.at)} after 200; share of stars ${young.share.toFixed(2)}, without a hit ${alone.share.toFixed(2)}`);

// The same ring by another way: one push at the moment of the hit, then every star moves on alone around its galaxy.
const [target, companion] = wheel.bodies;
const [soft, thick] = [target, companion].map((body) => 0.25 * radiusOf(body));
const both = target.mass + companion.mass;
const speed = Math.sqrt((900 * KM_PER_SECOND) ** 2 + 2 * both * (1 / Math.hypot(soft, thick) - 1 / Math.hypot(companion.height, companion.position.x, soft, thick)));
const swung = (million) => createDiscs(prepare([target], rulesOf(wheel))).stars.map(({ x, y }) => {
  const r = Math.hypot(x, y);
  const pull = (at) => target.mass * at / (at * at + soft * soft) ** 1.5;
  const spin = r * Math.sqrt(r * pull(r)); // what a star keeps while it swings in and out
  let [at, out] = [r, -2 * companion.mass * r / (speed * (r * r + thick * thick))];
  const dt = million * MILLION / rulesOf(wheel).daysPerUnit / 4000;
  for (let i = 0; i < 4000; i += 1) {
    out += dt * (spin * spin / at ** 3 - pull(at));
    at += dt * out;
  }
  return at;
});
check("cartwheel: the ring stands where a push and a swing put it", [[young, 100], [grown, 200]].every(([ring, million]) => Math.abs(ring.at / crest(swung(million)).at - 1) < 0.1), [100, 200].map((million) => lightYears(crest(swung(million)).at)).join());
const finer = hit(wheel.bodies, [200], 1 / wheel.quick).found[0]; // the steps of the page itself
const apart = finer.own.map((star, i) => Math.hypot(star.x - grown.own[i].x, star.y - grown.own[i].y)).sort((a, b) => a - b);
check("cartwheel: the five times finer steps of the page give the same ring", Math.abs(finer.at - grown.at) <= WIDTH && apart[Math.floor(0.9 * apart.length)] < 0.05, `90% of the stars within ${apart[Math.floor(0.9 * apart.length)].toFixed(4)} units`);

// Aside of the middle: the ring is no longer the same on all sides.
const lopsided = ({ own, middle }) => {
  const mean = (side) => { const list = own.filter((star) => (star.y > middle.y) === side).map((star) => Math.hypot(star.x - middle.x, star.y - middle.y)); return list.reduce((sum, r) => sum + r, 0) / list.length; };
  return Math.abs(mean(true) / mean(false) - 1);
};
const aside = moveBody(wheel.bodies, "companion", { x: companion.position.x, y: 0.4 });
check("cartwheel: a hit aside of the middle makes a lopsided ring", aside[1].height === companion.height && lopsided(hit(aside, [100]).found[0]) > 3 * lopsided(young), `${lopsided(hit(aside, [100]).found[0]).toFixed(3)} instead of ${lopsided(young).toFixed(3)}`);

// Links: heights travel with them, old links stay as they were, and nonsense is refused.
const sent = encodeBodies(wheel.bodies);
const back = decodeBodies(sent);
check("a link keeps the heights", back.length === 2 && back.every((body, i) => Math.abs(body.height - wheel.bodies[i].height) < 1e-9 && Math.abs(body.climb / (wheel.bodies[i].climb || 1) - (wheel.bodies[i].climb ? 1 : 0)) < 1e-9));
check("bodies without a height get none from a link", decodeBodies(encodeBodies(getScene("antennae").bodies)).every((body) => !("height" in body)));
check("a link with a broken height is refused", ["z,1", "z,,1", "z,1e9,1", "z,1,x", "z,1,1e99"].every((end) => decodeBodies(`1,0,0,0,0,${end}`) === null));
check("the companion can be taken away and a galaxy added", hit(addBody(removeBody(wheel.bodies, "companion"), object("magellanic"), { x: 2, y: 0 }), [50]).simulation.bodies.every((body) => Number.isFinite(body.position.x)));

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
