// Headless check of what the map draws around bodies that are torn apart, with a pen that only writes down what it is told.
// Run: node src/dev/draw-check.js
import { reachList } from "../render/bodies-glow.js";
import { COMPACT, COMPACT_REACH } from "../render/compact-glow.js";
import { createRenderer } from "../render/renderer.js";
import { drawLabels } from "../render/labels.js";
import { limitOf } from "../simulation/breakup.js";
import { radiusOnMap } from "../simulation/contact.js";
import { prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { createAppState } from "../state.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};

function paper() {
  const told = [];
  const canvas = { width: 1000, height: 600, clientWidth: 1000 };
  const others = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) };
  const pen = new Proxy(others, { get: (all, key) => (key in all ? all[key] : (...values) => { told.push([key, ...values]); }), set: (all, key, value) => { all[key] = value; return true; } });
  canvas.getContext = () => pen;
  globalThis.document = { createElement: () => paper().canvas };
  return { canvas, pen, told };
}

function open(id, zoom, change = (bodies) => bodies) {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(getScene(id)));
  state.simulation.bodies = prepare(change(getScene(id).bodies), state.simulation);
  state.simulation.tides = tidesFor(state.simulation, false);
  Object.assign(state.ui, { beauty: false, moons: "off" });
  const { canvas, told } = paper();
  const renderer = createRenderer(canvas);
  const body = (name) => state.simulation.bodies.find((item) => item.name === name);
  const draw = () => { told.length = 0; renderer.draw(state, { center: { x: 0, y: 0 }, zoom }); return told; };
  return { state, body, draw, widthOf: (name) => { draw(); return renderer.radiusOf(body(name)); } };
}

// The planet reaches at least as far as the place where pieces fall into it, and from afar it stays easy to see.
{
  const jupiter = [3e2, 3e4].map((zoom) => {
    const map = open("jupiter-moons", zoom);
    return [map.widthOf("Jupiter"), radiusOnMap(map.body("Jupiter"), map.state.simulation.au) * zoom];
  });
  check("seen from close by a planet is as wide as it is, and never narrower", Math.abs(jupiter[1][0] / jupiter[1][1] - 1) < 1e-9 && jupiter.every(([drawn, real]) => drawn >= real), jupiter.map((pair) => pair.map((value) => value.toFixed(0)).join(" for ")).join(", "));
}

// The circle inside which the selected moon is torn apart.
{
  const map = open("jupiter-moons", 300);
  const circle = () => map.draw().filter(([what]) => what === "fillText").some(([, text]) => /^torn apart inside 12[34],\d00 km$|^torn apart inside 12[34],000 km$/.test(text));
  const before = circle();
  map.state.ui.selectedBodyId = "Io";
  const shown = circle();
  const radius = 300 * limitOf(map.body("Jupiter"), map.body("Io"), map.state.simulation.au);
  const drawn = map.draw().some(([what, , , r]) => what === "arc" && Math.abs(r - radius) < 1e-6);
  map.state.ui.selectedBodyId = "Jupiter";
  check("the circle belongs to the selected moon and lies where the rule works", !before && shown && drawn && !circle(), `${radius.toFixed(1)} pixels`);
}

// A star whose gas flows to a hole gets smaller, and only that one.
{
  const map = open("feeding", 100);
  const [star, other] = map.state.simulation.bodies.filter((body) => body.object?.kind === "star" || body.object?.kind === "rocky" || body.object?.kind === "gas");
  const [full, same] = [map.widthOf(star.name), map.widthOf(other.name)];
  map.state.simulation.tides.shed.set(star.id, 70);
  check("a body that loses gas is drawn smaller", map.widthOf(star.name) < 0.95 * full && map.widthOf(other.name) === same, `${star.name}: ${full.toFixed(1)} to ${map.widthOf(star.name).toFixed(1)} pixels`);
}

// The line from a body to its name.
{
  const bad = [];
  for (const radius of [5, 60, 250]) {
    const { pen, told } = paper();
    drawLabels(pen, [{ id: "a", name: "Jupiter" }], { ratio: 1, selectedId: null, screenOf: () => ({ x: 400, y: 300 }), radiusOf: () => radius });
    const start = told.find(([what]) => what === "moveTo");
    if (Math.hypot(start[1] - 400, start[2] - 300) < radius - 1e-9) bad.push(radius);
  }
  check("the line to a name does not cross the body", bad.length === 0, bad.join(", "));
}

{
  const refused = (far) => { try { reachList({ a: 0, b: 1 }, far); return false; } catch { return true; } };
  check("every kind of body has a size for the graphics card, and one without is refused at once", reachList({ b: 1, a: 0 }, { a: 2, b: 3 }).join() === "2,3" && refused({ a: 1 }) && refused({ a: 1, b: 0 }) && Object.keys(COMPACT).length === COMPACT_REACH.length);
}

if (failed) process.exitCode = 1;
