// Every map is seen from the north: y runs up on the screen, and planets circle counterclockwise (D-v3-118).
// Run: node src/dev/north-check.js
import { initGestures } from "../app/gestures.js";
import { createView } from "../app/view.js";
import { PALETTE } from "../objects/catalog.js";
import { onScreen, screenToWorld, worldToScreen } from "../render/camera.js";
import { drawDanger, drawRipples, drawRocks } from "../render/effects.js";
import { drawGlyph, GLYPHS } from "../render/glyphs.js";
import { drawFarSun } from "../render/labels.js";
import { placeMoons } from "../render/moons-view.js";
import { createRenderer } from "../render/renderer.js";
import { drawSea } from "../render/sea.js";
import { createDiscs } from "../simulation/discs.js";
import { sunAt } from "../simulation/far-sun.js";
import { MOONS } from "../simulation/moons.js";
import { tideOn } from "../simulation/ocean-tides.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { getScene, SCENES } from "../simulation/scenes.js";
import { arrange } from "../simulation/still.js";
import { createAppState } from "../state.js";

let failed = false;
const check = (name, passed, detail = "") => {
  if (!passed) failed = true;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};
const near = (a, b, most = 1e-9) => Math.hypot(a.x - b.x, a.y - b.y) < most;
const turnOf = (a, b) => Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y); // on the screen, where y runs down, below 0 is counterclockwise
const size = { width: 900, height: 600 };
const camera = { center: { x: 1.3, y: -0.4 }, zoom: 70 };

// A pen that writes down what it is told.
function paper() {
  const told = [];
  const canvas = { ...size, clientWidth: size.width, style: {}, on: {}, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, ...size }) };
  canvas.addEventListener = (name, call) => { (canvas.on[name] ??= []).push(call); };
  const soft = () => ({ addColorStop() {} });
  const own = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: soft, createLinearGradient: soft };
  const pen = new Proxy(own, { get: (all, key) => (key in all ? all[key] : (...values) => { told.push([key, ...values]); }), set: (all, key, value) => { all[key] = value; return true; } });
  canvas.getContext = () => pen;
  globalThis.document = { createElement: () => paper().canvas };
  return { canvas, pen, told, points: (kind) => told.filter(([name]) => name === kind).map(([, x, y]) => ({ x, y })) };
}
function open(id) {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(getScene(id)), { time: 0 });
  state.simulation.bodies = prepare(getScene(id).bodies, state.simulation);
  Object.assign(state.camera, structuredClone(camera));
  return state;
}

const [middle, above, beside] = [{ x: 1.3, y: -0.4 }, { x: 1.3, y: 0.6 }, { x: 2.3, y: -0.4 }].map((point) => worldToScreen(point, camera, size));
check("a larger y is higher on the screen, a larger x further right", near(middle, { x: 450, y: 300 }) && near(above, { x: 450, y: 230 }) && near(beside, { x: 520, y: 300 }));
check("a point of the screen and its place on the map belong together", [[0, 0], [900, 0], [123, 456]].every(([x, y]) => near(worldToScreen(screenToWorld({ x, y }, camera, size), camera, size), { x, y })));

// Real systems turn as seen from the north: all their planets and moons one way.
const FLYBY = new Set(["1I/ʻOumuamua", "2I/Borisov", "3I/ATLAS", "Halley's comet"]); // these really go the other way, or only pass
const orbitsOn = (maps) => maps.flatMap((id) => {
  const { bodies } = open(id).simulation;
  const heavy = bodies.reduce((most, body) => (body.mass > most.mass ? body : most));
  return bodies.filter((body) => body !== heavy && !FLYBY.has(body.name)).map((body) => {
    const from = onScreen({ x: body.position.x - heavy.position.x, y: body.position.y - heavy.position.y });
    const speed = onScreen({ x: body.velocity.x - heavy.velocity.x, y: body.velocity.y - heavy.velocity.y });
    return [`${id}: ${body.name}`, turnOf(from, speed)];
  });
});
const orbits = orbitsOn(["solar-system", "inner-planets", "earth-moon", "mars-moons", "jupiter-moons", "saturn-moons", "asteroids", "mercury", "trappist-1", "meteors"]);
const wrong = orbits.filter(([, turn]) => turn >= 0).map(([name]) => name);
check("planets and moons circle counterclockwise", orbits.length > 30 && !wrong.length, wrong.join(", ") || orbits.length);
// Uranus is tipped by 97.8 degrees: from the north side of the Solar System it and its large moons really go the other way.
{
  const back = orbitsOn(["uranus-moons"]);
  const drawn = MOONS.uranus.large.map(([, name, days]) => [name, days]);
  check("the moons of Uranus go clockwise, on their own map and as small signs on the large one", back.length === 5 && back.every(([, turn]) => turn > 0) && drawn.length === 5 && drawn.every(([, days]) => days < 0), back.length);
  const pair = orbitsOn(["neptune-moons"]);
  check("at Neptune only Triton goes clockwise", pair.map(([name, turn]) => `${name} ${Math.sign(turn)}`).join() === "neptune-moons: Proteus -1,neptune-moons: Triton 1", pair.map(([name, turn]) => `${name} ${Math.sign(turn)}`).join());
}

{
  const back = orbitsOn(["pluto-moons"]);
  check("around Pluto everything goes clockwise", back.length === 5 && back.every(([, turn]) => turn > 0), back.length);
}

const moonAt = (clock, days) => placeMoons([{ name: "m", far: 5, size: 0.01, start: 0.4, days }], { x: 100, y: 100, r: 5, reach: 1 }, { room: 300, clock, ratio: 1 }).dots[0];
const turnIn = (days) => turnOf(...[0, 0.1].map((clock) => ({ x: moonAt(clock, days).x - 100, y: moonAt(clock, days).y - 100 })));
check("small moons of planets too, and Triton the other way", turnIn(2) < 0 && turnIn(-2) > 0);

// The sign of a Sun outside the map: an arrow at the edge as long as it is out of view, a dot at its own place otherwise.
const sunAtScreen = (at) => { const { pen, told, points } = paper(); drawFarSun(pen, at, 1); return { place: points("translate")[0], dot: told.some(([name]) => name === "arc") }; };
{
  const signs = [[90000, 300], [-90000, 300], [450, -90000], [450, 90000]].map(([x, y]) => sunAtScreen({ x, y }));
  const seen = sunAtScreen({ x: 500, y: 200 });
  check("the arrow to the Sun stays on the map, on the right side, and becomes a dot where the Sun is on view", signs.map(({ place: { x, y } }) => [x, y].map(Math.round).join()).join(" ") === "848,300 52,300 450,52 450,548" && signs.every(({ dot }) => !dot) && seen.dot && near(seen.place, { x: 500, y: 200 }), JSON.stringify(signs.map(({ place }) => place)));
}

// Fingers. Whatever is under one stays under it.
{
  const { canvas } = paper();
  const state = open("empty");
  const view = createView(canvas, state);
  const [from, to] = [{ x: 200, y: 150 }, { x: 260, y: 420 }];
  const held = view.worldAt(from);
  view.panBy(from, to);
  const dragged = near(view.worldAt(to), held);
  view.zoomBy(1.7, to);
  check("dragging and zooming keep the place under the finger", dragged && near(view.worldAt(to), held));
  let made = null;
  let found = null; // what lies under the finger
  state.ui.adding = true;
  state.ui.newObject = PALETTE.find(({ id }) => id === "earth").object;
  initGestures({ canvas, state, view, findBody: () => found, edit: (bodies) => { made = bodies.at(-1); }, select() {}, openMenu() {} });
  const send = (name, x, y) => canvas.on[name].forEach((call) => call({ pointerId: 1, button: 0, pointerType: "mouse", clientX: x, clientY: y }));
  send("pointerdown", 500, 400); send("pointermove", 560, 300); send("pointerup", 560, 300);
  const way = made && onScreen(made.velocity);
  check("a thrown body starts where it was put and flies where the arrow points", made && near(worldToScreen(made.position, state.camera, size), { x: 500, y: 400 }, 1e-6) && Math.abs(turnOf(way, { x: 60, y: -100 })) < 1e-9);
  const galaxy = { id: "galaxy", object: { kind: "galaxy" }, position: { x: 0, y: 0 } };
  const tapOn = (under, id) => {
    made = null;
    state.ui.adding = true;
    state.ui.newObject = PALETTE.find((item) => item.id === id).object;
    found = under;
    send("pointerdown", 500, 400); send("pointerup", 500, 400);
    return made;
  };
  const cloud = tapOn(galaxy, "halo");
  check("invisible mass is added where the tap is, also on top of a galaxy", cloud?.object.kind === "halo" && near(worldToScreen(cloud.position, state.camera, size), { x: 500, y: 400 }, 1e-6));
  check("a tap on invisible mass, or on a galaxy with another object, chooses it and adds nothing", !tapOn({ ...galaxy, object: { kind: "halo" } }, "halo") && !tapOn(galaxy, "earth"));
}

// What is drawn by directions, not by places, has to point the same way as the map.
{
  const { simulation } = open("earth-moon");
  const [earth, moon] = simulation.bodies;
  const tide = tideOn({ ...simulation, bodies: [earth, moon], sun: null });
  const { pen, points } = paper();
  drawSea(pen, tide, { x: 0, y: 0 }, 20, 1);
  const top = [...points("moveTo"), ...points("lineTo")].reduce((most, point) => (Math.hypot(point.x, point.y) > Math.hypot(most.x, most.y) ? point : most));
  const to = onScreen({ x: moon.position.x - earth.position.x, y: moon.position.y - earth.position.y });
  check("the highest sea is under the Moon or opposite", Math.abs(Math.sin(turnOf(top, to))) < 0.08);
}
{
  const { pen, points } = paper();
  const drawn = (angle) => {
    const waves = { history: [0, 1, 2].map((i) => ({ time: i * 0.1, angle, strength: 1 })), config: { ripple: 1 } };
    drawRipples(pen, { waves, time: 1 }, { ...camera, waveCenter: camera.center }, 1);
    return points("lineTo")[0];
  };
  const at = drawn(0.7);
  const place = worldToScreen({ x: camera.center.x + Math.cos(0.7), y: camera.center.y + Math.sin(0.7) }, camera, size);
  check("a wave leaves towards the side it was sent to", Math.abs(turnOf({ x: at.x - 450, y: at.y - 300 }, { x: place.x - 450, y: place.y - 300 })) < 1e-9);
}
{
  const { pen, points } = paper();
  const point = { x: 1, y: 0, vx: 0.3, vy: 0.8, lit: true, color: "#ffffff" };
  drawRocks(pen, { points: [point] }, camera, { ratio: 1, dots: false });
  const before = worldToScreen({ x: 1 - 0.03, y: -0.08 }, camera, size);
  const head = worldToScreen(point, camera, size);
  const [tail] = points("moveTo");
  check("a meteor leaves its streak behind", near(points("lineTo")[0], head) && Math.abs(turnOf({ x: tail.x - head.x, y: tail.y - head.y }, { x: before.x - head.x, y: before.y - head.y })) < 1e-9);
}
{
  // The night of the Moon in the plain drawing: the dark half lies away from the Sun.
  const state = open("earth-moon");
  Object.assign(state.ui, { beauty: false, moons: "off" });
  const { canvas, told } = paper();
  const renderer = createRenderer(canvas);
  renderer.draw(state, { center: { x: 0, y: 0 }, zoom: 100 });
  const moon = state.simulation.bodies[1];
  const at = worldToScreen(moon.position, { center: { x: 0, y: 0 }, zoom: 100 }, size);
  const sun = sunAt(state.simulation.sun, 0);
  const to = onScreen({ x: sun.x - moon.position.x, y: sun.y - moon.position.y });
  const halves = told.filter(([name, x, y, , from, until]) => name === "arc" && near({ x, y }, at, 1e-6) && Math.abs(Math.abs(until - from) - Math.PI) < 1e-6);
  const dark = halves.map(([, , , , from, until, back]) => { const half = (from + until) / 2 + (back ? Math.PI : 0); return { x: Math.cos(half), y: Math.sin(half) }; });
  check("the night of the Moon lies away from the Sun", dark.length > 0 && dark.every((way) => Math.abs(Math.abs(turnOf(way, to)) - Math.PI) < 1e-6), dark.length);
}
{
  // The arms of a drawn galaxy trail behind its stars.
  const armTurn = (progress) => {
    const { pen, told } = paper();
    drawGlyph(pen, "galaxy", { x: 0, y: 0, r: 100, ratio: 1, color: "#9db8ff", progress });
    const arm = told.filter(([name, x, y]) => name === "arc" && Math.hypot(x, y) > 1).map(([, x, y]) => ({ x, y: y / 0.8 })).filter((_, i) => i % 2 === 0);
    return arm.slice(1).reduce((sum, point, i) => sum + turnOf(arm[i], point), 0);
  };
  const starTurn = (id) => {
    const { simulation } = open("two-turns");
    const body = simulation.bodies.find((item) => item.id === id);
    const star = createDiscs([body]).stars[50];
    return turnOf(onScreen({ x: star.x - body.position.x, y: star.y - body.position.y }), onScreen({ x: star.vx - body.velocity.x, y: star.vy - body.velocity.y }));
  };
  check("a galaxy turns counterclockwise and its other kind clockwise, and the arms trail", GLYPHS.includes("galaxy") && starTurn("along") < 0 && starTurn("against") > 0 && armTurn(0) > 1 && armTurn(1) < -1);
}

{
  const placed = [-50, 50].map((down) => { const { pen, told } = paper(); drawDanger(pen, { x: 100, y: 100 }, 40, 20, 1, 18500, { x: 60, y: 100 + down }); return told.find(([name]) => name === "fillText")[3] - 100; });
  check("the words about the danger stand opposite to the moon they are about", placed[0] > 40 && placed[1] < -40);
}

// The light in the picture of the pillars comes from the upper right, so the star has to stand there.
const [light] = open("pillars").simulation.bodies;
check("the star of the Eagle Nebula shines on its pillars from above", onScreen(light.position).y < 0 && light.position.x > 0);

// Objects side by side are read from the top.
const shown = SCENES.filter(({ still }) => still);
check("exhibits stand in the order of their list, row by row from the top", shown.length > 2 && shown.every(({ bodies }) => {
  const { bodies: placed, zoom } = arrange(bodies, size);
  const at = placed.map(({ position }) => worldToScreen(position, { center: { x: 0, y: 0 }, zoom }, size));
  return at.every((point, i) => !i || point.y > at[i - 1].y + 1 || (Math.abs(point.y - at[i - 1].y) < 1e-6 && point.x > at[i - 1].x));
}));

process.exitCode = failed ? 1 : 0;
