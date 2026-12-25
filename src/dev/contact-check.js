// Headless check of ordinary bodies that collide, and of copies of a body. Run: node src/dev/contact-check.js
import { createNews } from "../app/news.js";
import { APP_CONFIG } from "../config.js";
import { PALETTE, createObject, describe, separate } from "../objects/catalog.js";
import { contactOf, radiusOnMap } from "../simulation/contact.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { MAX_BODIES, addBody, copyBody, setObject } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { PRESETS } from "../simulation/presets.js";
import { EXCEPTIONS, prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { isEater } from "../simulation/tides.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad: [bad].flat().filter(Boolean), detail });
const pick = (id) => PALETTE.find((item) => item.id === id).object;
const DT = APP_CONFIG.physics.timeStep;

function open(bodies, scene) {
  const state = createAppState();
  const { simulation } = state;
  Object.assign(simulation, rulesOf(scene));
  simulation.bodies = prepare(bodies, simulation);
  simulation.tides = tidesFor(simulation, false);
  simulation.pace = paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick);
  return state;
}
// The second object flies at the first one from one unit away and would miss it by "aside".
const meeting = (first, second, { aside = 0, speed = 0.5 } = {}, scene) => open(addBody(addBody([], first, { x: 0, y: 0 }, { x: 0, y: 0 }), second, { x: 1, y: aside }, { x: -speed, y: 0 }), scene);
const run = (state, steps, stop = () => false) => {
  for (let i = 0; i < steps && !stop(state.simulation); i += 1) stepSimulation(state);
  return state.simulation;
};
const met = ({ tides }) => tides.events > 0;
const sum = (bodies, value) => bodies.reduce((total, body) => total + value(body), 0);
const motion = (bodies) => ["x", "y"].map((axis) => sum(bodies, (body) => body.mass * body.velocity[axis]));

const ordinary = PALETTE.filter(({ object }) => !isEater({ object }) && !["galaxy", "halo"].includes(object.kind));
const bad = [];
let pairs = 0;
for (const { id, object } of ordinary) {
  for (const other of ordinary) {
    for (const [first, second] of [[object, other.object], [separate(object), separate(other.object)]]) {
      const state = meeting(first, second);
      const [a, b] = state.simulation.bodies;
      state.simulation.bodies = [a, { ...b, position: { x: 1e-5, y: 0 } }];
      const mass = a.mass + b.mass;
      const before = motion(state.simulation.bodies);
      const [one, two] = run(state, 1).bodies;
      const now = motion(state.simulation.bodies);
      pairs += 1;
      const heavier = a.mass >= b.mass ? a : b;
      if (two || one.id !== heavier.id || Math.abs(one.mass / mass - 1) > 1e-6 || Math.abs(describe(one.object).mass / mass - 1) > 1e-6
        || before.some((value, i) => Math.abs(value - now[i]) > 1e-9 * mass)) bad.push(`${id} + ${other.id}: ${one.object.kind} ${one.mass} of ${mass}, shown ${describe(one.object).mass}`);
    }
  }
}
check("any two ordinary bodies that touch become one, with all their mass and momentum", bad, `${pairs} pairs`);

const turned = (first, second) => run(meeting(first, second, { speed: 0.2 }), 20000, met);
const white = createObject("white-dwarf", { mass: 1 });
for (const [name, first, second, kind] of [
  ["two heavy white dwarfs become a neutron star", white, white, "neutron"],
  ["two white dwarfs of 0.75 Suns do so too", createObject("white-dwarf", { mass: 0.75 }), createObject("white-dwarf", { mass: 0.75 }), "neutron"],
  ["two light white dwarfs stay one", createObject("white-dwarf", { mass: 0.5 }), createObject("white-dwarf", { mass: 0.4 }), "white-dwarf"],
  ["two gas giants of 10 Jupiters become a brown dwarf", createObject("gas", { mass: 9.55e-3 }), createObject("gas", { mass: 9.55e-3 }), "brown"],
  ["two stars too heavy for one become a black hole", createObject("star", { mass: 40, life: 0.2 }), createObject("star", { mass: 40, life: 0.2 }), "black-hole"],
  ["two stars like the Sun become a heavier star", pick("sun"), pick("sun"), "star"]
]) {
  const simulation = turned(first, second);
  check(name, simulation.bodies.length !== 1 || simulation.bodies[0].object.kind !== kind ? `${simulation.bodies.map((body) => body.object.kind)}` : null, simulation.bodies[0].mass.toPrecision(3));
}

const shift = meeting(pick("sun"), pick("gas"), { speed: 0 });
const [still, close] = shift.simulation.bodies;
shift.simulation.bodies = [{ ...still, mass: 1 }, { ...close, mass: 0.5, position: { x: 0.015, y: 0 } }];
const joined = run(shift, 1).bodies;
check("the center of mass stays where it was", (joined.length !== 1 || Math.abs(joined[0].position.x - 0.005) > 1e-9) && `${joined.length} bodies at ${joined[0].position.x}`);
const light = (id) => ({ ...open(addBody([], pick(id), { x: 0, y: 0 })).simulation.bodies[0] });
check("comets have no wider reach than the time step asks for, planets do", (contactOf(light("rocky"), light("halley"), DT, 0) > 0.001 || contactOf(light("rocky"), light("rocky"), DT, 0) < 0.02) && "wrong reach");
const told = (first, second) => {
  const state = meeting(first, second, { speed: 0.2 });
  const news = createNews(state);
  const before = news.marks();
  run(state, 20000, met);
  news.tell(before);
  return state.ui.hint;
};
const [fall, collapse] = [told(pick("sun"), pick("rocky")), told(createObject("star", { mass: 40, life: 0.2 }), createObject("star", { mass: 40, life: 0.2 }))];
check("the page says which body fell into which, and what is our own limit", (!/^Rocky.* fell into (the )?S/.test(fall) || !collapse.includes("In nature this would be one very heavy star")) && `${fall} | ${collapse}`, fall);

// Gravity must not break: what misses flies by and keeps the energy, what would come too close is taken in.
const worst = { drift: 0, met: 0, flown: 0 };
check("near misses keep the energy", [["sun", "rocky"], ["sun", "gas"], ["sun", "sun"], ["huge-star", "gas"], ["gas", "rocky"], ["white-dwarf", "sun"], ["sun", "halley"]].flatMap(([a, b]) =>
  Array.from({ length: 24 }, (_, i) => 0.04 * i).map((aside) => {
    const state = meeting(pick(a), pick(b), { aside, speed: a === "gas" ? 0.05 : 0.5 });
    const { bodies } = state.simulation;
    const start = computeTotalEnergy(bodies);
    const scale = bodies[0].mass * bodies[1].mass;
    const simulation = run(state, 6000, met);
    if (met(simulation)) { worst.met += 1; return null; }
    worst.flown += 1;
    const drift = Math.abs(computeTotalEnergy(simulation.bodies) - start) / scale;
    worst.drift = Math.max(worst.drift, drift);
    return drift > APP_CONFIG.tolerances.relativeEnergyDrift && `${a} ${b} ${aside}: ${drift}`;
  })), `${worst.met} taken in, ${worst.flown} flew by, largest error ${worst.drift.toExponential(1)}`);

const fast = meeting(pick("sun"), pick("rocky"), { speed: 100 });
check("a very fast body does not jump over another one", run(fast, 100, met).bodies.length !== 1 && "missed");

const twin = meeting(pick("sun"), pick("rocky"));
twin.simulation.tides = tidesFor(twin.simulation, true);
check("the twin loses no body", run(twin, 5000).bodies.length !== 2 && "lost");

const sized = { ...getScene("inner-planets") };
const [sun, ...planets] = sized.bodies;
const giant = open([setObject([sun], sun.id, createObject("star", { mass: 1, own: { radius: 110 } }))[0], ...planets], sized);
const names = run(giant, 3).bodies.map((body) => body.name);
check("a Sun as wide as 0.51 AU takes in Mercury and leaves Venus, on a map with a true scale", (names.includes("Mercury") || !names.includes("Venus")) && names.join(), names.join());

check("nothing in the two accepted presets ever touches", Object.values(PRESETS).map((scene) => met(run(open(scene.bodies, scene), 40000, met)) && scene.id));
const torn = SCENES.filter((scene) => !EXCEPTIONS.tearing(scene));
check("no scene starts with bodies that touch", torn.flatMap((scene) => {
  const { simulation } = open(scene.bodies, scene);
  const { bodies, au, pace } = simulation;
  return bodies.flatMap((a, i) => bodies.slice(i + 1).map((b) => !isEater(a) && !isEater(b) && Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) < contactOf(a, b, DT * pace, au) && `${scene.id}: ${a.name}, ${b.name}`));
}), `${torn.length} scenes`);

// Copies.
const moving = SCENES.filter((scene) => !scene.still && !scene.nebula && scene.bodies.length);
let copies = 0;
check("a copy of any body in any scene is the same object, on a place of its own", moving.flatMap((scene) => {
  const { simulation } = open(scene.bodies, scene);
  return simulation.bodies.map((source) => {
    const { id } = source;
    const copied = copyBody(simulation, id, Math.max(0.6, 3 * radiusOnMap(source, simulation.au)));
    const copy = copied?.bodies.at(-1);
    copies += 1;
    const others = copied?.bodies.slice(0, -1) ?? [];
    return (!copy || copied.bodies.length !== simulation.bodies.length + 1 || others.some((body) => body.id === copy.id) || copy.mass !== describe(source.object).mass || copy.object.kind !== source.object.kind
      || ![copy.position.x, copy.position.y, copy.velocity.x, copy.velocity.y].every(Number.isFinite)
      || others.some((body) => !isEater(body) && !isEater(copy) && copy.object.kind !== "galaxy" && copy.object.kind !== "halo" && Math.hypot(body.position.x - copy.position.x, body.position.y - copy.position.y) < contactOf(body, copy, DT * simulation.pace, simulation.au))) && `${scene.id}/${id}`;
  });
}), `${copies} copies`);
check("a copied planet stays on the orbit of the first one, and the other planets stay on theirs", ["Mercury", "Earth", "Jupiter", "Neptune"].map((name) => {
  const scene = getScene("solar-system");
  const start = open(scene.bodies, scene).simulation;
  const { id } = start.bodies.find((body) => body.name === name);
  const state = open(copyBody(start, id, 0.3).bodies, scene);
  const count = state.simulation.bodies.length;
  const { bodies } = run(state, 20000);
  const from = (body) => Math.hypot(body.position.x - bodies[0].position.x, body.position.y - bodies[0].position.y);
  const far = Object.fromEntries(start.bodies.slice(1).map((body) => [body.id, Math.hypot(body.position.x - start.bodies[0].position.x, body.position.y - start.bodies[0].position.y)]));
  return (bodies.length !== count || bodies.slice(1, -1).some((body) => ["Venus", "Earth", "Jupiter", "Neptune"].includes(body.name) && Math.abs(from(body) / far[body.id] - 1) > 0.15)) && `${name} ${bodies.length}`;
}));
const crowdOf = (scene, name) => {
  const state = open(scene.bodies, scene);
  const { simulation } = state;
  while (simulation.bodies.length < 20) simulation.bodies = copyBody(simulation, simulation.bodies.find((body) => body.name === name).id, 0.3).bodies;
  return run(state, 2000);
};
check("many copies of one planet do not land on each other", ["Earth", "Jupiter"].map((name) => crowdOf(getScene("solar-system"), name).tides.events > 0 && name));
const full = open(Array.from({ length: MAX_BODIES - 1 }, (_, i) => i).reduce((bodies, i) => addBody(bodies, pick("rocky"), { x: 1 + i, y: 0 }), addBody([], pick("sun"), { x: 0, y: 0 })));
check("no copy beyond the limit", copyBody(full.simulation, "added-1", 1) && "copied");

for (const { name, bad: wrong, detail } of results) console.log(`${wrong.length ? "FAIL" : "PASS"}: ${name} ${detail}${wrong.length ? ` | ${wrong.length}: ${wrong.slice(0, 6).join("; ")}` : ""}`);
if (results.some(({ bad: wrong }) => wrong.length)) process.exitCode = 1;
