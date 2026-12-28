// Headless check of True sizes in the worlds of planets. Run: node src/dev/size-check.js
import { createOpening } from "../app/opening.js";
import { createSwitches } from "../app/switches.js";
import { createTrueSizes, enlarged, sizeText } from "../app/true-sizes.js";
import { createWorld } from "../app/world.js";
import { createObject } from "../objects/catalog.js";
import { createRenderer } from "../render/renderer.js";
import { radiusOnMap } from "../simulation/contact.js";
import { addBody } from "../simulation/edit.js";
import { SCENES } from "../simulation/scenes.js";
import { createAppState } from "../state.js";

let failed = 0;
const check = (name, bad, detail = "") => {
  const found = [bad].flat().filter(Boolean);
  if (found.length) failed += 1;
  console.log(`${found.length ? "FAIL" : "PASS"} ${name}${found.length ? `: ${found.join("; ")}` : detail && ` (${detail})`}`);
};

const WORLDS = SCENES.filter(({ sunlit }) => sunlit);
const DOT = 1.2;
const canvas = { width: 1000, height: 600, clientWidth: 1000 };
let crosses = 0; // lines drawn, for the mark of the center of mass
const own = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), stroke: () => { crosses += 1; } };
const pen = new Proxy(own, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => { all[key] = value; return true; } });
canvas.getContext = () => pen;
globalThis.document = { createElement: () => ({ ...canvas, getContext: () => pen }), getElementById: () => ({ ownerDocument: { createElement: () => ({}) }, replaceChildren() {} }) };
globalThis.window = { devicePixelRatio: 1 };
globalThis.location = { hash: "", pathname: "/", href: "https://example.org/" };
globalThis.history = { replaceState() {} };

function open(id, drawn = true) {
  const state = createAppState();
  const view = { fit() { state.camera.zoom = 100; } };
  const world = createWorld(state, { onBegin() {} });
  const opening = createOpening(state, { world, view, lives: { stop() {}, start() {} }, reducedMotion: true });
  opening.openScene(id);
  Object.assign(state.ui, { beauty: false, moons: "off", zone: false });
  const renderer = createRenderer(canvas);
  const button = createTrueSizes(state, { renderer });
  const draw = () => { crosses = 0; renderer.draw(state, state.camera); return new Map(state.simulation.bodies.map((body) => [body.name, renderer.radiusOf(body)])); };
  if (drawn) draw();
  return { state, world, opening, button, draw, renderer, switches: createSwitches(state, {}) };
}
const trueOf = (state, body) => radiusOnMap(body, state.simulation.au) * state.camera.zoom;

check("there are seven worlds of planets", WORLDS.length !== 7 && WORLDS.length);
check("pressed, every body is as wide as its distance asks for, or a dot", WORLDS.flatMap(({ id }) => [5, 100, 3000].flatMap((zoom) => {
  const { state, button, draw } = open(id);
  button.press();
  state.camera.zoom = zoom;
  const drawn = draw();
  return state.simulation.bodies.map((body) => Math.abs(drawn.get(body.name) - Math.max(DOT, trueOf(state, body))) > 1e-9 && `${id} at ${zoom}: ${body.name} ${drawn.get(body.name)}`);
})));
check("pressed twice, everything is as before, and no body has changed", WORLDS.map(({ id }) => {
  const { state, button, draw } = open(id);
  const [before, bodies] = [JSON.stringify([...draw()]), JSON.stringify(state.simulation.bodies)];
  button.press(); draw(); button.press();
  return (JSON.stringify([...draw()]) !== before || JSON.stringify(state.simulation.bodies) !== bodies) && id;
}));
check("elsewhere there is no such button, and the choice changes nothing", SCENES.filter(({ sunlit, still }) => !sunlit && !still).map(({ id }) => {
  const { state, button } = open(id, false);
  button.press();
  return (button.offer() || state.ui.real) && id;
}));
check("a map of the Solar System would not even follow it", ["solar-system", "inner-planets"].map((id) => {
  const { state, draw } = open(id);
  const before = JSON.stringify([...draw()]);
  state.ui.real = true;
  return JSON.stringify([...draw()]) !== before && id;
}));

// The Earth and the Moon by hand: 6,371 and 1,737.4 km against 0.00257 AU to one unit of the map.
{
  const { state, button, draw } = open("earth-moon");
  const drawn = draw();
  const by = (name, km) => drawn.get(name) / (km / 149597870.7 / 0.00257 * 100);
  const [earth, moon] = [by("Earth", 6371), by("Moon", 1737.4)].map((value) => (value < 9.95 ? value.toFixed(1) : String(Number(value.toPrecision(2)))));
  const { line } = button.offer();
  check("the line says how many times too big both are drawn", line !== `Distances in scale. Times too big: Earth ${earth}, Moon ${moon}.` && line, line);
  const marked = crosses;
  button.press(); draw();
  check("the mark of the center of mass does not cover the small Earth", crosses >= marked && `${crosses} lines, before ${marked}`);
  state.camera.zoom = 3000; draw();
  const near = [crosses, button.offer().line];
  state.ui.real = false; draw();
  check("seen from close by all is in one scale, and the mark is back", [near[1] !== "Sizes and distances in one scale." && near[1], near[0] !== crosses && `${near[0]} lines instead of ${crosses}`]);
}
const list = (...by) => by.map((value, i) => ({ name: "PQRS"[i], by: value }));
const TEXTS = [
  [[1, 20, 110], false, "Distances and P in scale, others 20 to 110 times too big."], [[3.21, 29, 41], false, "Distances in scale. Times too big: P 3.2, others 29 to 41."],
  [[1, 2], false, "Distances in scale. Times too big: Q 2.0."], [[1, 1], false, "Sizes and distances in one scale."],
  [[1, 2], true, "All in one scale, except the dot: Q, 2.0 times too big."], [[1, 5, 1234], true, "All in one scale, except the dots, up to 1,200 times too big."]
];
check("the line fits what is drawn", TEXTS.map(([by, on, text]) => sizeText(list(...by), on) !== text && sizeText(list(...by), on)));
{
  const { state, world, button, draw } = open("earth-moon");
  world.edit(addBody(state.simulation.bodies, createObject("black-hole", { mass: 5 }), { x: 2, y: 1 }));
  world.edit(addBody(state.simulation.bodies, createObject("star", { mass: 1 }), { x: -3, y: 1 }));
  const [hole, star] = ["black-hole", "star"].map((kind) => state.simulation.bodies.find(({ object }) => object.kind === kind));
  const before = draw().get(hole.name);
  button.press();
  const after = draw();
  check("a black hole keeps its size and is not counted, a star gets its true one", [after.get(hole.name) !== before && "hole", Math.abs(after.get(star.name) - trueOf(state, star)) > 1e-9 && "star", enlarged(state.simulation, 100, () => 1).some(({ name }) => name === hole.name) && "counted"]);
}
{
  const { state, opening, button, switches } = open("earth-moon");
  button.press();
  opening.openScene("earth-moon");
  const again = state.ui.real;
  opening.openScene("mars-moons");
  const other = state.ui.real;
  button.press();
  switches.onToggleSizes();
  check("a new start keeps the choice, another map and the switch Sizes end it", [!again && "lost", other && "kept on another map", state.ui.real && "Sizes changes nothing"]);
}
if (failed) process.exitCode = 1;
