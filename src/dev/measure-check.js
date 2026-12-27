// Headless check of the Measure panel: what a student reads from it obeys Kepler's third law. Run: node src/dev/measure-check.js
import { PALETTE, createObject, describe, link, separate, setMass } from "../objects/catalog.js";
import { solverOf } from "../physics/solvers/index.js";
import { addBody, placeBody, removeBody, setObject } from "../simulation/edit.js";
import { FARTHEST, averageOf, clearStopwatch, closest, createMeasure, elapsed, freePlace, pairOf, pressStopwatch, starOf, stepMeasure, unitOf } from "../simulation/measure.js";
import { paceOf } from "../simulation/pace.js";
import { radiusOnMap } from "../simulation/contact.js";
import { isEater } from "../simulation/tides.js";
import { EXCEPTIONS, prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";
import { weigh } from "../simulation/weigh.js";
import { distanceText, numberFrom, timeText, weighText } from "../ui/measure-panel.js";

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });
const near = (a, b, share) => Math.abs(a / b - 1) < share;
const rocky = PALETTE.find(({ object }) => object.kind === "rocky").object;
const light = createObject("rocky", { ...rocky, mass: 1e-3 * rocky.mass });
const YEAR = 365.25;

function open(id, change = (bodies) => bodies) {
  const state = createAppState();
  const { simulation } = state;
  const scene = getScene(id);
  Object.assign(simulation, rulesOf(scene), { solver: scene.solver ?? "newton" });
  simulation.bodies = prepare(change(prepare(scene.bodies, simulation), simulation), simulation);
  simulation.pace = paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick);
  simulation.tides = tidesFor(simulation, false);
  return state;
}
const named = ({ simulation }, name) => simulation.bodies.find((body) => body.name === name);

// As a student does it: start the stopwatch, wait until the planet is back on the line, stop.
function turnOf(state, id) {
  const { simulation } = state;
  simulation.measure = pressStopwatch({ ...simulation, measure: createMeasure(id) });
  stepMeasure(simulation);
  for (let step = 0; step < 400000 && averageOf(simulation.measure) === null; step += 1) stepSimulation(state);
  simulation.measure = pressStopwatch(simulation);
  const years = elapsed(simulation) * simulation.daysPerUnit / YEAR;
  const au = averageOf(simulation.measure) * simulation.au;
  return { years, au, law: years ** 2 / au ** 3 };
}

for (const name of ["Mercury", "Venus", "Earth", "Mars", "Jupiter"]) {
  const state = open("solar-system");
  const { years, au, law } = turnOf(state, named(state, name).id);
  check(`${name}: the square of the year over the cube of the distance is 1 within 5%`, near(law, 1, 0.05), `${years.toFixed(3)} years, ${au.toFixed(3)} AU, ${law.toFixed(3)}`);
}

const addAt = (au, change = (bodies) => bodies) => open("solar-system", (bodies, simulation) => {
  const before = { ...simulation, bodies: change(bodies) };
  const star = starOf(before);
  return placeBody(before, rocky, freePlace(before.bodies, star, au / simulation.au)).bodies;
});
{
  const state = addAt(4);
  const planet = state.simulation.bodies.at(-1);
  const start = pairOf({ ...state.simulation, measure: createMeasure(planet.id) });
  check("a planet added at 4 AU stands at 4 AU from the Sun", start.center.name === "Sun" && near(start.far * state.simulation.au, 4, 1e-12));
  const { years, au, law } = turnOf(state, planet.id);
  check("and goes around once in 8 years", near(years, 8, 0.03) && near(law, 1, 0.05), `${years.toFixed(3)} years, ${au.toFixed(3)} AU, ${law.toFixed(3)}`);
}

const heavier = (suns) => (bodies) => {
  const sun = bodies.find((body) => body.name === "Sun");
  return setObject(bodies, sun.id, setMass(sun.object, suns));
};
const typed = (suns) => heavier(suns)(open("solar-system").simulation.bodies).find((body) => body.name === "Sun").mass;
check("the Sun gets exactly the mass that was typed", [0.5, 1, 2, 3.7, 10].every((suns) => near(typed(suns), suns, 1e-9)), [0.5, 1, 2, 3.7, 10].map(typed).join(", "));
{
  const state = open("solar-system", heavier(2));
  const { au, law } = turnOf(state, named(state, "Earth").id);
  check("with two Suns the ratio is one half, with the average distance", near(law, 0.5, 0.05), `${law.toFixed(3)}, Earth between ${(state.simulation.measure.nearest * 5).toFixed(2)} and ${(state.simulation.measure.farthest * 5).toFixed(2)} AU, average ${au.toFixed(3)}`);
}
{
  const { object } = named(open("solar-system"), "Sun");
  check("a mass that makes no sense is refused", [0, -1, NaN].every((suns) => setMass(object, suns) === null));
  check("a separate mass slider takes an exact mass too", near(describe(setMass(separate(object), 2)).mass, 2, 1e-9) && near(describe(link(setMass(separate(object), 2))).mass, 2, 1e-6));
}
{
  const state = open("solar-system");
  const { simulation } = state;
  simulation.measure = createMeasure(named(state, "Earth").id);
  simulation.time = 1;
  simulation.measure = pressStopwatch(simulation);
  simulation.time = 3;
  const running = elapsed(simulation);
  simulation.measure = pressStopwatch(simulation);
  simulation.time = 9;
  const stopped = elapsed(simulation);
  simulation.measure = pressStopwatch(simulation);
  const again = elapsed(simulation);
  simulation.measure = clearStopwatch(simulation.measure);
  check("the stopwatch starts, stops, starts from zero and clears", running === 2 && stopped === 2 && again === 0 && elapsed(simulation) === 0 && simulation.measure.mark === null);
  simulation.bodies = removeBody(simulation.bodies, simulation.measure.id);
  stepMeasure(simulation);
  check("a body that is gone is not measured", pairOf(simulation) === null && elapsed({ measure: null, time: 5 }) === 0);
}

// All tabs: measuring changes nothing, and an orbit as small as the panel allows still works.
const measured = SCENES.filter((scene) => !EXCEPTIONS.measuring(scene));
const strayed = [];
const moved = [];
for (const { id } of measured) {
  const [plain, watched] = [open(id), open(id)];
  watched.simulation.measure = createMeasure(watched.simulation.bodies.at(-1).id);
  for (let step = 0; step < 100; step += 1) [plain, watched].forEach(stepSimulation);
  if (JSON.stringify(plain.simulation.bodies) !== JSON.stringify(watched.simulation.bodies)) moved.push(id);

  const { simulation } = open(id);
  const star = starOf(simulation);
  const far = closest(simulation, star);
  // The star alone, so that only the size of the step matters.
  // The planet is light: next to the Earth a second Earth is no planet in orbit, and it is put there at rest. Next to Pluto even a thousandth of the Earth is too much.
  const pair = addBody([{ ...star, velocity: { x: 0, y: 0 } }], light.mass < 0.05 * star.mass ? light : createObject("asteroid", { mass: 1e-3 * star.mass }), { x: star.position.x + far, y: star.position.y });
  const widest = (solver, finer) => {
    let [bodies, most] = [pair, 0];
    for (let step = 0; step < 500 * finer; step += 1) {
      bodies = solverOf({ ...simulation, solver }).step(bodies, 0.001 * simulation.pace / finer, simulation);
      most = Math.max(most, Math.abs(Math.hypot(bodies[1].position.x - bodies[0].position.x, bodies[1].position.y - bodies[0].position.y) / far - 1));
    }
    return most;
  };
  if (!(widest("newton", 1) < 0.05)) strayed.push(id);
  // So close to a giant black hole Einstein's orbit is not round, and that must not depend on the step.
  if (!(Math.abs(widest("einstein", 1) - widest("einstein", 4)) < 0.01)) strayed.push(`${id} by Einstein`);
  if (!(far < FARTHEST)) strayed.push(`${id}: no room`);
}
check("measuring does not touch the motion", moved.length === 0, `${measured.length} scenes ${moved.join(", ")}`);
check("the smallest orbit the panel allows is not spoiled by the step", strayed.length === 0, strayed.join(", "));

// What the panel puts there is still there two hundred steps later: not swallowed, not torn apart. For all that can be added.
// Left out: a star that feeds a black hole close beside it. Between two so heavy bodies no planet has a lasting orbit.
{
  const lost = [];
  for (const { id } of measured.filter((scene) => !rulesOf(scene).nearTides?.donor)) for (const { object } of PALETTE.filter(({ object }) => ["rocky", "asteroid", "ice", "gas"].includes(object.kind))) {
    const state = open(id);
    const { simulation } = state;
    const star = starOf(simulation);
    const { bodies } = placeBody(simulation, object, freePlace(simulation.bodies, star, 1.005 * closest(simulation, star, object)));
    const added = bodies.at(-1);
    // Nothing else on the map, so that only the distance matters. Something half as heavy as the star itself circles nothing.
    if (added.mass > 0.05 * star.mass) continue;
    simulation.bodies = bodies.filter((body) => body.id === star.id || body === added);
    simulation.tides = tidesFor(simulation, false);
    if (!isEater(star) && Math.hypot(added.position.x - star.position.x, added.position.y - star.position.y) <= radiusOnMap(star, simulation.au)) lost.push(`${id}: ${object.kind} inside`);
    for (let step = 0; step < 200; step += 1) stepSimulation(state);
    if (!simulation.bodies.some((body) => body.id === added.id)) lost.push(`${id}: ${object.kind}`);
  }
  check("what the panel adds is not swallowed or torn apart at once, on any map", !lost.length, lost.join(", "));
}
check("around planets the panel counts in kilometers, elsewhere in AU", SCENES.every((scene) => unitOf(open(scene.id).simulation).name === (scene.sunlit ? "km" : "AU")));
check("a new planet gets the emptiest direction", (() => {
  const star = { position: { x: 0, y: 0 } };
  const { x, y } = freePlace([star, { position: { x: 1, y: 0 } }], star, 1);
  return Math.abs(x + 1) < 1e-9 && Math.abs(y) < 1e-9;
})());
check("numbers are read with a point or a comma", numberFrom("2,5") === 2.5 && numberFrom(" 4 ") === 4 && Number.isNaN(numberFrom("")) && Number.isNaN(numberFrom("two")));
check("in kilometers a comma may part the thousands", numberFrom("120,000", true) === 120000 && numberFrom("1 200 000", true) === 1200000 && numberFrom("120000", true) === 120000 && numberFrom("120,000") === 120);
check("distances and times are written with their units", distanceText(1) === "1.000 AU" && distanceText(1e-5) === "1,496 km" && distanceText(0.0125, true) === "1,870,000 km" && timeText(365.25) === "365.3 days = 1.000 years" && timeText(1) === "24.00 hours" && timeText(3.5507) === "3.55 days = 0.00972 years", [distanceText(1e-5), timeText(365.25)].join(", "));

// Weighing: one full turn of one body gives the mass of what it circles.
function weighed(id, name, solver = null) {
  const state = open(id);
  const { simulation } = state;
  if (solver) simulation.solver = solver;
  simulation.measure = createMeasure(named(state, name).id);
  stepMeasure(simulation);
  const early = weighText(simulation);
  for (let step = 0; step < 200000 && !simulation.measure.turn; step += 1) stepSimulation(state);
  return { ...weigh(simulation), text: weighText(simulation), early };
}
const SCALES = [
  ["jupiter-moons", "Io", 0.002], ["jupiter-moons", "Callisto", 0.002], ["mars-moons", "Phobos", 0.002], ["saturn-moons", "Mimas", 0.004], ["uranus-moons", "Ariel", 0.001], ["neptune-moons", "Triton", 0.001],
  ["solar-system", "Mercury", 0.002], ["solar-system", "Jupiter", 0.003], ["trappist-1", "b", 0.001], ["galactic-center", "S2", 0.001], ["sirius", "Sirius B", 0.001], ["hulse-taylor", "Neutron star", 0.001], ["pluto-moons", "Charon", 0.001], ["rosette", "Invented star", 0.001, "precise"]
];
check("an orbit weighs what it goes around, from Mars to a giant black hole", ...(() => {
  const found = SCALES.map(([id, name, limit, solver]) => { const { gap, why, early } = weighed(id, name, solver); return { id: `${name} ${(100 * gap).toFixed(2)}%`, ok: Math.abs(gap) < limit && why === null && early === "" }; });
  return [found.every(({ ok }) => ok), found.map(({ id, ok }) => `${ok ? "" : "WRONG "}${id}`).join(", ")];
})());
const REASONS = [["pluto-moons", "Styx", "inside", "Charon is inside"], ["kepler-16", "Kepler-16 b", "inside", "Kepler-16 B is inside"], ["earth-moon", "Moon", "sun", "The Sun, outside"], ["rosette", "Invented star", "strong", "Kepler's law itself"]];
check("where it does not fit, the page names the reason", ...(() => {
  const wrong = REASONS.filter(([id, name, why, words]) => { const result = weighed(id, name); return result.why !== why || !result.text.includes(words); });
  return [!wrong.length, wrong.join("; ")];
})());
{
  const { text } = weighed("jupiter-moons", "Io");
  check("the answer in words", text === "One turn of Io: 1.769 days. Average distance: 421,800 km. Mass of Jupiter from this orbit: 318 Earths. On this map it is 317.8 Earths.", text);
  const charon = weighed("pluto-moons", "Charon").text;
  const moon = weighed("earth-moon", "Moon").text;
  check("the mass of our Moon is told too: it is more than a thousandth of the Earth's", moon.includes("Mass of Earth and Moon together") && moon);
  const inner = open("solar-system", (bodies) => bodies);
  inner.simulation.measure = { ...createMeasure(named(inner, "Neptune").id), center: named(inner, "Sun").id, turn: { time: 1, size: 1, nearest: 1e6 } };
  const mass = 4 * Math.PI ** 2;
  const swollen = inner.simulation.bodies.map((body) => (body.name === "Jupiter" ? { ...body, mass: 0.05 } : body.name === "Mars" ? { ...body, mass: 0.01 } : body));
  inner.simulation.bodies = swollen;
  inner.simulation.measure.turn.time = Math.sqrt(mass / swollen.filter(({ name }) => name !== "Neptune").reduce((sum, body) => sum + body.mass, 0));
  const blamed = weigh(inner.simulation);
  check("the heaviest of the inner bodies is named as the reason", blamed.why === "inside" && blamed.inside.name === "Jupiter", `${blamed.why} ${blamed.inside?.name}`);
  check("two bodies of similar mass are weighed together, and small masses keep their digits", /Mass of Pluto and Charon together from this orbit: 0\.0024\d+ Earths/.test(charon), charon);
}
{
  const state = open("solar-system", (bodies) => bodies.filter(({ name }) => name === "Sun" || name === "Earth").map((body) => ({ ...body })));
  const { simulation } = state;
  simulation.measure = createMeasure(named(state, "Earth").id);
  stepMeasure(simulation);
  for (let step = 0; step < 200000 && !simulation.measure.turn; step += 1) {
    if (Math.abs(simulation.measure.swept) > 3) simulation.bodies = simulation.bodies.map((body) => (body.name === "Sun" ? { ...body, mass: 1.5 } : body));
    stepSimulation(state);
  }
  const { why, gap } = weigh(simulation);
  check("a disturbed orbit gets no invented reason", why === "unknown" && weighText(simulation).includes("cannot tell why"), `${(100 * gap).toFixed(0)}%`);
}

for (const { name, ok, detail } of results) console.log(`${ok ? "PASS" : "FAIL"}: ${name}${detail ? ` (${detail})` : ""}`);
if (results.some(({ ok }) => !ok)) process.exitCode = 1;
