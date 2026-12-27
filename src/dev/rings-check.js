// Headless check of the rings of Saturn: edges from NASA, the place that keeps time with Mimas, and moons torn apart in them.
// Run: node src/dev/rings-check.js
import { APP_CONFIG } from "../config.js";
import { createRingRhythm } from "../app/ring-rhythm.js";
import { createRenderer } from "../render/renderer.js";
import { MEAN, REACH, RINGS_SHADER } from "../render/rings-look.js";
import { limitOf, stepBreakup } from "../simulation/breakup.js";
import { moveBodies } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { RINGS, kmOf, rhythmOf } from "../simulation/rings.js";
import { prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { createAppState } from "../state.js";

let failed = false;
const check = (name, passed, detail = "") => {
  if (!passed) failed = true;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};
// NASA NSSDCA, Saturnian Rings Fact Sheet, in km from the center.
const NASA = { C: [74658, 91975], B: [91975, 117507], "Cassini Division": [117507, 122340], A: [122340, 136780] };
const [EQUATOR, B_ENDS, ENCKE] = [60268, 117507, 133410];
const JPL_MIMAS = 0.942422; // days, mean elements

const open = (id, change = (bodies) => bodies) => {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(getScene(id)), { solver: "newton" });
  state.simulation.bodies = prepare(change(getScene(id).bodies), state.simulation);
  state.simulation.tides = tidesFor(state.simulation, false);
  return state;
};
const world = open("saturn-moons").simulation;
const named = (bodies, name) => bodies.find(({ object }) => object?.named === name);
const step = APP_CONFIG.physics.timeStep * paceOf(world.bodies, world.calm, world.heavy, world.quick);

check("the edges are those of the NASA table", RINGS.length === 4 && RINGS.every(({ name, from, to }) => NASA[name]?.join() === [from, to].join()));

// What is drawn, with a pen that writes down what it is told.
function drawn(zoom, change) {
  const told = [];
  const canvas = { width: 1000, height: 600, clientWidth: 1000 };
  let wide = 0;
  const own = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), arc: (x, y, r) => told.push(["arc", r]), stroke: () => told.push(["stroke", wide, own.globalAlpha]), fillText: (text) => told.push(["text", text]) };
  const pen = new Proxy(own, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => { if (key === "lineWidth") wide = value; else if (key !== "canvas") all[key] = value; return true; } });
  canvas.getContext = () => pen;
  globalThis.document = { createElement: () => ({ ...canvas, getContext: () => pen }) };
  const state = open("saturn-moons");
  Object.assign(state.ui, { beauty: false, moons: "off", ...change });
  const renderer = createRenderer(canvas);
  renderer.draw(state, { center: { x: 0, y: 0 }, zoom });
  const km = kmOf(1, state.simulation.au) / zoom; // of one pixel
  const lines = told.flatMap(([what, r], i) => (what === "arc" && told[i + 1]?.[0] === "stroke" ? [[(r - told[i + 1][1] / 2) * km, (r + told[i + 1][1] / 2) * km, told[i + 1][2]]] : []));
  return { lines, words: told.filter(([what]) => what === "text").map(([, text]) => text), width: renderer.radiusOf(named(state.simulation.bodies, "saturn")) * km, circle: told.filter(([what]) => what === "arc").map(([, r]) => r * km) };
}
{
  const bad = [24, 156, 2000].flatMap((zoom) => {
    const { lines, circle } = drawn(zoom);
    const has = (from, to) => lines.some(([a, b]) => Math.abs(a - from) < 5 && Math.abs(b - to) < 5);
    const edges = [NASA.C, NASA.B, NASA["Cassini Division"], [NASA.A[0], ENCKE], [ENCKE + 325, NASA.A[1]]];
    return [...edges.filter((pair) => !has(...pair)).map((pair) => `${zoom}: ${pair}`), circle.some((r) => Math.abs(r - EQUATOR) < 5) ? "" : `${zoom}: planet`];
  }).filter(Boolean);
  check("the plain drawing puts every ring at its place on the map, at any zoom, and the planet inside", !bad.length, bad.join("; "));
  const thick = Object.fromEntries(Object.entries(NASA).map(([name, [from]]) => [name, drawn(156).lines.find(([a]) => Math.abs(a - from) < 5)?.[2]]));
  check("B is the densest ring, then A, C and the division", thick.B > thick.A && thick.A > thick.C && thick.C > thick["Cassini Division"] && thick["Cassini Division"] > 0, JSON.stringify(thick));
  check("the letters appear when there is room for them", drawn(24).words.every((text) => !["A", "B", "C"].includes(text)) && ["A", "B", "C"].every((text) => drawn(400).words.includes(text)));
  const [off, on] = [drawn(150), drawn(150, { rhythm: true })];
  const rhythm = on.words.find((text) => /^2 turns for 1 of Mimas/.test(text));
  check("the circle of the rhythm is drawn only when asked for, where it is computed", rhythm === "2 turns for 1 of Mimas: 117,550 km" && !off.words.includes(rhythm) && on.circle.some((r) => Math.abs(r - rhythmOf(world).km) < 1), rhythm);
  const number = (km) => (km / 1e5).toFixed(5);
  check("the drawing with Beauty uses the same edges", [...Object.values(NASA).flat(), ENCKE].every((km) => RINGS_SHADER.includes(number(km))) && Math.abs(REACH * MEAN - NASA.A[1]) < 1e-6);
}

// The rhythm. First against published numbers, then against stones that really run on the map.
const found = rhythmOf(world);
check("the place computed from Mimas is the outer edge of the B ring", Math.abs(found.km / B_ENDS - 1) < 1e-3, `${found.km.toFixed(0)} km, NASA ${B_ENDS}`);
check("Mimas goes around in its published time", Math.abs(found.turn * world.daysPerUnit / JPL_MIMAS - 1) < 1e-3, `${(found.turn * world.daysPerUnit).toFixed(5)} days`);
{
  // It must not jump about while Mimas moves on its slightly oval orbit.
  let bodies = world.bodies;
  const seen = [];
  for (let i = 0; i < 40000; i += 1) {
    bodies = moveBodies(bodies, step, world);
    if (i % 40 === 0) seen.push(rhythmOf({ ...world, bodies }).km);
  }
  const [low, high] = [Math.min(...seen), Math.max(...seen)];
  check("it stays while Mimas goes around ten times", high - low < 10, `${low.toFixed(0)} to ${high.toFixed(0)} km`);
}
{
  // A weightless stone on a slightly oval orbit there: how often it runs around and how often it swings, counted.
  const saturn = { ...named(world.bodies, "saturn"), position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  const count = (radius) => {
    const speed = Math.sqrt(saturn.mass / radius * (1 + 1.5 * world.flat.saturn.j2 * (world.flat.saturn.wide / radius) ** 2));
    let bodies = [saturn, { id: "stone", mass: 1e-20, position: { x: 0.999 * radius, y: 0 }, velocity: { x: 0, y: speed / 0.999 } }];
    const rules = { ...world, solver: "precise" };
    let [angle, last, swings, before, first, end] = [0, 0, 0, null, null, null];
    for (let i = 1; i <= 60000; i += 1) {
      bodies = moveBodies(bodies, step, rules);
      const [x, y, vx, vy] = ["position", "velocity"].flatMap((key) => ["x", "y"].map((axis) => bodies[1][key][axis] - bodies[0][key][axis]));
      const now = Math.atan2(y, x);
      angle += ((now - last + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      last = now;
      const out = x * vx + y * vy;
      if (before < 0 && out >= 0) { // closest to Saturn
        const mark = { time: i - out / (out - before), angle };
        if (first) swings += 1; else first = mark;
        end = mark;
      }
      before = out;
    }
    const time = (end.time - first.time) * step;
    return { run: (end.angle - first.angle) / time, swing: 2 * Math.PI * swings / time };
  };
  const { run, swing } = count(found.radius);
  const mimas = 2 * Math.PI / found.turn;
  check("a stone put there meets Mimas twice in each of its swings", Math.abs(2 * (run - mimas) / swing - 1) < 2e-4, (2 * (run - mimas) / swing).toFixed(6));
  check("so it goes around about twice while Mimas does it once", Math.abs(run / mimas - 2) < 0.02, (run / mimas).toFixed(4));
}
{
  // Around a round planet the rule of Kepler alone decides.
  const flat = { ...world.flat, saturn: { ...world.flat.saturn, j2: 0, j4: 0 } };
  const [saturn, mimas] = ["saturn", "mimas"].map((name) => named(world.bodies, name));
  const oval = (e) => {
    const far = 1.3 * (1 - e);
    const mass = saturn.mass + mimas.mass;
    const moon = { ...mimas, position: { x: saturn.position.x, y: saturn.position.y - far }, velocity: { x: saturn.velocity.x + Math.sqrt(mass / 1.3 * (1 + e) / (1 - e)), y: saturn.velocity.y } };
    return rhythmOf({ ...world, flat, bodies: [saturn, moon] });
  };
  const bad = [0, 0.02, 0.4].filter((e) => !(Math.abs(oval(e).radius / (1.3 * 2 ** (-2 / 3)) - 1) < 1e-6));
  check("around a round planet the place follows from Kepler's law, for oval orbits too", !bad.length, bad.join());
  const away = { ...mimas, velocity: { x: 9 * mimas.velocity.x, y: 9 * mimas.velocity.y } };
  const none = [{ ...world, bodies: [saturn, away] }, { ...world, bodies: [saturn] }, { ...world, bodies: [mimas] }, { ...world, flat: null }];
  check("no rhythm without Mimas on an orbit around Saturn", none.every((map) => rhythmOf(map) === null));
}

{
  // The button: it marks the place and comes close enough, and leaves a closer view alone.
  const state = open("saturn-moons");
  const view = { size: () => ({ width: 900, height: 400 }), centerOn: (at) => { state.camera.center = { ...at }; }, zoomBy: (times) => { state.camera.zoom *= times; } };
  const button = createRingRhythm(state, { view });
  state.camera.zoom = 20;
  const before = JSON.stringify(state.simulation.bodies);
  button.press();
  const { planet, moon } = rhythmOf(state.simulation);
  const apart = Math.hypot(moon.position.x - planet.position.x, moon.position.y - planet.position.y) * state.camera.zoom;
  const came = state.ui.rhythm && button.offer().on && apart > 100 && apart < 200 && state.camera.center.x === planet.position.x;
  button.press();
  const gone = !state.ui.rhythm;
  state.camera.zoom = 5000;
  button.press();
  check("the button marks the place, comes close, and changes no body", came && gone && state.camera.zoom === 5000 && JSON.stringify(state.simulation.bodies) === before);
  state.simulation.bodies = state.simulation.bodies.filter(({ object }) => object.named !== "mimas");
  check("without Mimas there is no button", button.offer() === null);
}

// Where moons are torn apart: Titan in the B ring, and dragged there it is.
{
  const { bodies, au } = world;
  const at = (name) => kmOf(limitOf(named(bodies, "saturn"), named(bodies, name), au), au);
  check("Titan is torn apart inside the B ring, Mimas in the Cassini Division", at("titan") > NASA.B[0] && at("titan") < NASA.B[1] && at("mimas") > NASA.B[1] && at("mimas") < NASA.A[0], `${at("titan").toFixed(0)} and ${at("mimas").toFixed(0)} km`);
  const state = open("saturn-moons");
  const saturn = named(state.simulation.bodies, "saturn");
  const far = 100000 / kmOf(1, au);
  state.simulation.bodies = state.simulation.bodies.map((body) => (body.object.named === "titan" ? { ...body, position: { x: saturn.position.x + far, y: saturn.position.y }, velocity: { x: saturn.velocity.x, y: saturn.velocity.y + Math.sqrt(saturn.mass / far) } } : body));
  stepBreakup(state.simulation, step);
  const { tides, bodies: left } = state.simulation;
  check("Titan dragged into the B ring becomes pieces, and Saturn keeps its rings", !named(left, "titan") && tides.stones.length === 300 && named(left, "saturn")?.glyph === "ringed" && rhythmOf(state.simulation) !== null);
}
check("only the map of Saturn's moons shows the rings from above", SCENES.filter(({ bodies, flat }) => flat && bodies.some(({ object }) => object?.named === "saturn")).map(({ id }) => id).join() === "saturn-moons");

process.exitCode = failed ? 1 : 0;
