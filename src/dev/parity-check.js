// Headless check that every scene follows the same rules. Run: node src/dev/parity-check.js
// A new feature of the sandbox belongs here: it is tried in every scene, or the scene has a reason in rules.js.
import { APP_CONFIG } from "../config.js";
import { PALETTE, createObject, describe, link, separate, setSlider, sliders } from "../objects/catalog.js";
import { integrateStep } from "../physics/integrator.js";
import { REACH_NAMES, GLYPHS } from "../render/glyphs.js";
import { addBody, decodeBodies, dressAll, encodeBodies, setObject } from "../simulation/edit.js";
import { shown } from "../simulation/ahead.js";
import { recordTrails } from "../render/trails.js";
import { SLOWEST, speedText, stepsPerTick, timePerTick } from "../simulation/clock.js";
import { NEBULAE } from "../simulation/nebulae.js";
import { paceOf } from "../simulation/pace.js";
import { EXCEPTIONS, discsFor, prepare, rulesOf, speedOf, tidesFor, wavesFor } from "../simulation/rules.js";
import { PRESETS } from "../simulation/presets.js";
import { GROUPS, SCENES } from "../simulation/scenes.js";
import { placeOf, lampsOf, lightAt } from "../simulation/starlight.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad: bad.filter(Boolean), detail });
const pick = (id) => PALETTE.find((item) => item.id === id).object;
const at = (x, y = 0) => ({ x, y });
const FAR = 400; // far from everything a scene already holds

const open = (scene, extra = []) => {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(scene));
  state.simulation.bodies = prepare([...scene.bodies, ...extra], state.simulation);
  state.simulation.tides = tidesFor(state.simulation, false);
  state.simulation.discs = discsFor(state.simulation);
  state.simulation.pace = state.simulation.waves ? 1 : paceOf(state.simulation.bodies, state.simulation.calm, state.simulation.heavy, state.simulation.quick);
  return state;
};
// A test pair far away from the scene: something at rest and a neighbour, "apart" units from it.
const pair = (first, second, apart) => {
  const [a, b] = [first, second].map((object, i) => setObject([{ id: `test-${i}`, name: `test-${i}`, position: at(FAR + i * apart), velocity: at(0) }], `test-${i}`, object)[0]);
  return [a, b];
};
const run = (state, steps) => {
  for (let i = 0; i < steps; i += 1) stepSimulation(state);
  return state.simulation;
};
const left = ({ bodies }) => bodies.filter((body) => body.id.startsWith("test-"));

// Exceptions in words, so that the list can be read in the output.
for (const [rule, exceptionOf] of Object.entries(EXCEPTIONS)) {
  const out = SCENES.filter(exceptionOf);
  check(`rule "${rule}" covers all scenes but those with a reason`, SCENES.map((scene) => exceptionOf(scene) === "" && scene.id), `${SCENES.length - out.length} of ${SCENES.length}; not in ${out.map((scene) => scene.id).join(", ")}`);
}

check("every body in every scene is a known object", SCENES.flatMap((scene) => open(scene).simulation.bodies.filter((body) => !body.object || !GLYPHS.includes(body.glyph)).map((body) => `${scene.id}/${body.id}`)));
check("dressing a body changes neither its mass nor its motion", SCENES.flatMap((scene) => dressAll(scene.bodies).filter((body, i) =>
  ["mass", "position", "velocity"].some((key) => body[key] !== scene.bodies[i][key])).map((body) => `${scene.id}/${body.id}`)));

check("the two accepted presets move exactly as before", Object.values(PRESETS).map((scene) => {
  let plain = scene.bodies;
  const { bodies } = run(open(scene), 2000);
  for (let i = 0; i < 2000; i += 1) plain = integrateStep(plain, { dt: APP_CONFIG.physics.timeStep }).bodies;
  return plain.some((body, i) => body.position.x !== bodies[i].position.x || body.velocity.y !== bodies[i].velocity.y) && scene.id;
}));

const moving = SCENES.filter((scene) => !scene.still && !scene.nebula);
check("an added object looks the same in every scene", moving.flatMap((scene) => PALETTE.map(({ id, object }) => {
  const view = describe(object);
  const added = addBody(scene.bodies, object, at(FAR)).at(-1);
  return (added.glyph !== view.glyph || added.visualRadius !== view.drawn) && `${scene.id}/${id}`;
})));

check("planets are warmed by a star", SCENES.filter((scene) => !EXCEPTIONS.light(scene)).map((scene) => {
  const { lightAu, bodies } = open(scene, pair(pick("sun"), createObject("rocky", { temperature: 40 }), 1 / rulesOf(scene).lightAu)).simulation;
  const planet = bodies.find((body) => body.id === "test-1");
  return (placeOf(lightAt(lampsOf(bodies), lightAu, planet.position)) === "dark" || !(planet.object.temperature > 200)) && scene.id;
}));

const torn = SCENES.filter((scene) => !EXCEPTIONS.tearing(scene));
for (const eater of ["black-hole", "neutron", "pulsar", "magnetar", "supermassive"]) {
  check(`a star is torn apart next to: ${eater}`, torn.map((scene) => {
    const simulation = run(open(scene, pair(pick(eater), pick("sun"), 0.85 * rulesOf(scene).nearTides.radius)), 2);
    return (left(simulation).length !== 1 || simulation.tides.debris.length < 100) && scene.id;
  }));
}
for (const [a, b, kind] of [["black-hole", "black-hole", "black-hole"], ["neutron", "neutron", "black-hole"], ["black-hole", "neutron", "black-hole"], ["supermassive", "supermassive", "supermassive"], ["quasar", "supermassive", "quasar"]]) {
  check(`${a} and ${b} merge when they touch`, torn.map((scene) => {
    const start = open(scene, pair(pick(a), pick(b), 0.8 * rulesOf(scene).nearTides.inner));
    const total = left(start.simulation).reduce((sum, body) => sum + body.mass, 0);
    const [one, two] = left(run(start, 2));
    return (two || one.object.kind !== kind || !(one.mass < total && one.mass > 0.9 * total)) && `${scene.id} ${one.object.kind} ${one.mass / total}`;
  }));
}
check("nothing in a scene is torn or merged at once, except where it is the subject", torn.filter((scene) => scene.id !== "feeding")
  .map((scene) => run(open(scene), 1500).tides.events > 0 && scene.id));

check("links keep every object", moving.filter((scene) => scene.bodies.length).flatMap((scene) => {
  const { bodies } = open(scene).simulation;
  const opened = prepare(decodeBodies(encodeBodies(bodies)), rulesOf(scene));
  return bodies.map((body, i) => (opened[i].object.kind !== body.object.kind || opened[i].glyph !== body.glyph) && `${scene.id}/${body.id}`);
}));

// Linked or separate sliders, for everything that can be added and every body of every scene.
const everything = [...PALETTE, ...SCENES.flatMap((scene) => open(scene).simulation.bodies.map((body) => ({ id: `${scene.id}/${body.id}`, object: body.object })))];
const values = (object) => { const { mass, radius, temperature } = describe(object); return [mass, radius, temperature, object.life]; };
const same = (a, b) => a.every((value, i) => value === b[i] || Math.abs(value / b[i] - 1) < 1e-6);
check("separating and linking the sliders changes nothing by itself", everything.map(({ id, object }) =>
  (!same(values(separate(object)), values(object)) || !same(values(link(separate(object))), values(object)) || describe(separate(object)).glyph !== describe(object).glyph) && id), `${everything.length} objects`);
check("a separate slider moves nothing but itself", everything.flatMap(({ id, object }) => ["mass", "size", "temperature", "life"].map((name, i) => {
  const free = separate(object);
  if (!sliders(free)[name].enabled) return false;
  const [before, after] = [values(free), values(setSlider(free, name, 0.4))];
  // Where there is no slider for the size, as for a white dwarf, mass and age still decide it. With age a star may turn into something without a size or a temperature of its own.
  const stage = describe(setSlider(free, name, 0.4)).about !== describe(free).about;
  return before.some((value, k) => (k === i || (k === 1 && !sliders(free).size.enabled) ? false : !(value === after[k] || Math.abs(value / after[k] - 1) < 1e-6) && !(name === "life" && stage))) && `${id}: ${name}`;
})));
check("links keep separate sliders", moving.filter((scene) => scene.bodies.length).flatMap((scene) => {
  const bodies = open(scene).simulation.bodies.map((body) => setObject([body], body.id, setSlider(separate(body.object), "mass", 0.6))[0]);
  const opened = prepare(decodeBodies(encodeBodies(bodies)) ?? [], rulesOf(scene));
  return bodies.map((body, i) => !(opened[i]?.object.own && same(values(opened[i].object).slice(0, 3), values(body.object).slice(0, 3))) && `${scene.id}/${body.id}`);
}));
check("speed 1 is 20 times slower than one step per tick, and 10 to 30 are as before", [Math.abs(stepsPerTick(1) - 0.05) > 1e-12 && "1", ...Array.from({ length: 29 }, (_, i) => !(stepsPerTick(i + 2) > stepsPerTick(i + 1)) && `${i + 2}`), ...[10, 17, 30].map((speed) => stepsPerTick(speed) !== speed && `${speed}`)]);
check("below 1 each notch is twice as slow, down to 1/32", Array.from({ length: 1 - SLOWEST }, (_, i) => i).filter((i) => Math.abs(stepsPerTick(-i) * 2 / stepsPerTick(1 - i) - 1) > 1e-12 || speedText(-i) !== `1/${2 ** (i + 1)}`));
check("events and the worlds of planets open at speed 10, nebulae at 8 and all other scenes at 1", SCENES.filter((scene) => speedOf(scene) !== (scene.group === "events" || scene.sunlit ? 10 : scene.nebula ? 8 : 1)).map(({ id }) => id));
check("a nebula tells its whole story in one and a half to two minutes", SCENES.filter(({ nebula }) => nebula).filter((scene) => {
  const { end, yearsPerUnit } = NEBULAE[scene.nebula];
  const seconds = end / yearsPerUnit / (timePerTick(speedOf(scene)) * APP_CONFIG.simulation.ticksPerSecond);
  return !(seconds > 90 && seconds < 120);
}).map(({ id }) => id));
check("the page opens at speed 1", [createAppState().ui.speed !== 1 && createAppState().ui.speed]);

// What was on the map stays there when a body is added, moved or deleted.
const edited = (before, bodies) => ({ ...before, tides: tidesFor({ ...before, bodies }, false, before), discs: discsFor({ ...before, bodies }, before) });
check("gas on the map outlives an edit, in every scene where bodies are torn apart", torn.map((scene) => {
  const simulation = run(open(scene, pair(pick("black-hole"), pick("sun"), 0.85 * rulesOf(scene).nearTides.radius)), 2);
  const { debris } = simulation.tides;
  const added = edited(simulation, addBody(simulation.bodies, pick("sun"), at(FAR))).tides;
  const moved = edited(simulation, simulation.bodies.map((body) => (body.id === "test-0" ? { ...body, position: { x: body.position.x + 1, y: body.position.y } } : body))).tides;
  const state = { ...open(scene, []), simulation: { ...simulation, ...edited(simulation, []), bodies: [], pace: 1, waves: null } };
  const orphans = state.simulation.tides.debris.length;
  run(state, 100);
  const later = state.simulation.tides.debris.length;
  run(state, 420);
  return (added.debris.length !== debris.length || moved.debris.some((piece, i) => piece.host === "test-0" && Math.abs(piece.x - debris[i].x - 1) > 1e-9) || orphans !== debris.length
    || !later || state.simulation.tides.debris.length) && `${scene.id} ${debris.length} ${orphans} ${later} ${state.simulation.tides.debris.length}`;
}));
check("stars of galaxies keep their places when a galaxy is added", SCENES.filter((scene) => scene.bodies.length && !EXCEPTIONS.merging(scene)).map((scene) => {
  const simulation = run(open(scene), 200);
  const places = new Set(simulation.discs.stars.map(({ x, y }) => `${x} ${y}`));
  const after = edited(simulation, addBody(simulation.bodies, pick("milky-way"), at(FAR))).discs.stars;
  const kept = after.filter(({ x, y }) => places.has(`${x} ${y}`)).length;
  return (after.length > 6000 || kept < 0.5 * places.size || !after.some(({ host }) => host === "added-1")) && `${scene.id} ${kept} of ${places.size}, ${after.length} now`;
}));
check("stars of a deleted galaxy go out by themselves", SCENES.filter((scene) => scene.bodies.length > 1 && !EXCEPTIONS.merging(scene)).map((scene) => {
  const state = open(scene);
  const [lost, ...rest] = state.simulation.bodies;
  const discs = discsFor({ ...state.simulation, bodies: rest }, state.simulation);
  Object.assign(state.simulation, { bodies: rest, discs });
  const left = () => state.simulation.discs.stars.filter(({ host }) => host === lost.id).length;
  const counts = [left(), run(state, 100) && left(), run(state, 910) && left()];
  return !(counts[0] && counts[1] && !counts[2]) && `${scene.id} ${counts}`;
}));
check("trails outlive an edit: a deleted body's goes out, a body put elsewhere starts a new one", moving.filter((scene) => scene.bodies.length > 1).map((scene) => {
  const state = open(scene);
  const trails = new Map();
  const record = recordTrails(trails);
  const go = (steps) => { for (let i = 0; i < steps; i += 1) record.update(run(state, 1)); };
  record.update(state.simulation);
  go(20);
  const [lost, moved, ...rest] = state.simulation.bodies;
  if (!moved || trails.size < 2) return `${scene.id} leaves no trails`;
  const places = trails.get(lost.id).points.length;
  const elsewhere = { ...moved, position: { x: moved.position.x + 1, y: moved.position.y } };
  state.simulation.bodies = [elsewhere, ...rest];
  record.reset(state.simulation.bodies);
  const kept = trails.has(lost.id) && trails.has(moved.id);
  go(1);
  const past = () => [...trails].filter(([id]) => id.startsWith("past "));
  const parted = past().length >= 2 && !trails.has(lost.id) && trails.get(moved.id).points.length === 1 && past()[0][1].points.length === places - 1;
  go(places);
  const out = past().every(([, trail]) => trail.points.length < places) && past().length < 2 + rest.length;
  record.reset();
  return !(kept && parted && out && trails.size === 0) && `${scene.id} ${[kept, parted, out, trails.size]}`;
}));
check("waves on their way and thrown-out gas outlive an edit", SCENES.filter((scene) => scene.waves).map((scene) => {
  const simulation = run(open(scene), 2000);
  const before = { ...simulation, waves: { ...simulation.waves, merged: { time: simulation.time - 0.5 } } };
  const { history, merged } = wavesFor(simulation, before);
  const age = (list, now) => now - list.at(-1).time;
  return (!history.length || history.length !== simulation.waves.history.length || Math.abs(age(history, 0) - age(simulation.waves.history, simulation.time)) > 1e-9 || Math.abs(merged.time + 0.5) > 1e-9) && scene.id;
}));
check("between two steps bodies are drawn along their way, and a whole step on they are where the step puts them", moving.filter((scene) => scene.bodies.length).map((scene) => {
  const state = open(scene);
  const before = shown({ ...state.simulation, owed: 1 }).bodies;
  const place = JSON.stringify(state.simulation.bodies.map(({ position }) => position));
  if (JSON.stringify(shown({ ...state.simulation, owed: 0 }).bodies.map(({ position }) => position)) !== place) return `${scene.id} moved without a reason`;
  run(state, 1);
  const { bodies } = state.simulation;
  return before.some((body) => {
    const now = bodies.find(({ id }) => id === body.id);
    const step = now && Math.hypot(now.velocity.x, now.velocity.y) * 0.001 * (state.simulation.pace ?? 1);
    return now && Math.hypot(now.position.x - body.position.x, now.position.y - body.position.y) > 0.1 * step + 1e-9;
  }) && scene.id;
}));

// Neutron stars, brown dwarfs and gas giants keep about the same size at any mass; white dwarfs shrink.
check("the size on the map follows the mass slider", PALETTE.filter(({ object }) => sliders(object).mass.enabled && !["neutron", "pulsar", "magnetar", "white-dwarf", "brown", "gas"].includes(object.kind)).map(({ id, object }) =>
  !(describe(setSlider(object, "mass", 1)).drawn > describe(setSlider(object, "mass", 0)).drawn) && id));
check("marks stay outside the discs", ["black-hole", "quasar"].map((name) => !REACH_NAMES.includes(name) && name));
check("groups go from small to large", [SCENES.some((scene, i) => i && GROUPS.indexOf(scene.group) < GROUPS.indexOf(SCENES[i - 1].group)) && "order", ...SCENES.map((scene) => !GROUPS.includes(scene.group) && scene.id)]);

for (const { name, bad, detail } of results) console.log(`${bad.length ? "FAIL" : "PASS"}: ${name} ${[detail, ...bad.slice(0, 12)].filter(Boolean).join(" ")}`);
if (results.some(({ bad }) => bad.length)) process.exitCode = 1;
