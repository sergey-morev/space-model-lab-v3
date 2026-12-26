// Headless check of visits to a planet: the large map goes on as if nobody had left. Run: node src/dev/worlds-check.js
// Two pages are run with a clock of their own. One visits Jupiter, the other stays, and both are compared to the last digit.
import { createLives } from "../app/lives.js";
import { createNews } from "../app/news.js";
import { createOpening } from "../app/opening.js";
import { createPassing } from "../app/passing.js";
import { createPlanetWorlds } from "../app/planet-worlds.js";
import { createView } from "../app/view.js";
import { createWorld } from "../app/world.js";
import { createObject, setSlider } from "../objects/catalog.js";
import { recordTrails } from "../render/trails.js";
import { addBody, removeBody } from "../simulation/edit.js";
import { SCENES } from "../simulation/scenes.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad: bad.filter(Boolean), detail });

// Just enough of a browser: nothing is drawn, and no step is ever late.
const paper = {};
const line = (id) => (paper[id] ??= { ownerDocument: { createElement: () => ({}) }, replaceChildren(...parts) { this.parts = parts; } });
globalThis.document = { getElementById: line };
globalThis.window = { devicePixelRatio: 1 };
globalThis.location = { hash: "", pathname: "/", href: "https://example.org/" };
globalThis.history = { replaceState(_, __, to) { location.hash = new URL(to, location.href).hash; } };
globalThis.performance = { now: () => 0 };

function openPage(scene, size = [1000, 600]) {
  const box = { width: size[0], height: size[1] };
  const canvas = { ...box, getBoundingClientRect: () => box };
  const state = createAppState();
  state.ui.paused = false;
  const trails = new Map();
  const record = recordTrails(trails);
  const renderer = { leaveTrails: record.leave, trailsBack: record.comeBack };
  const view = createView(canvas, state);
  const news = createNews(state);
  let passing = null;
  const world = createWorld(state, { onBegin(goesOn) { news.forgetShower(); record.reset(goesOn ? state.simulation.bodies : null); passing?.rest(); } });
  const { bodyById, objectOf, changeObject } = world;
  const lives = createLives({ state, bodyById, objectOf, changeObject });
  const opening = createOpening(state, { world, view, lives, reducedMotion: false });
  passing = createPassing(state, { world, view, news, setNebulaYears: opening.setNebulaYears });
  const worlds = createPlanetWorlds(state, { world, view, opening, lives, passing, news, renderer });
  opening.openScene(scene);
  let now = 0; // in whole milliseconds, so that a later hour is not rounded differently
  const run = (frames) => {
    passing.rest();
    passing.move(now);
    for (let i = 0; i < frames; i += 1) { now += 16; lives.play(now); passing.move(now); record.update(state.simulation); }
  };
  const jupiter = () => state.simulation.bodies.find((body) => body.object?.named === "jupiter");
  return { state, world, view, lives, opening, worlds, trails, canvas, box, run, jupiter };
}

// Everything a visitor could notice, as text with all digits. The line at the top may differ.
const all = ({ state, trails, view, world, lives }) => JSON.stringify([state.simulation, state.diagnostics, state.camera, { ...state.ui, hint: "" }, [...trails], world.start(), view.isAdjusted(), lives.leave()], (_, value) => (value instanceof Map ? [...value] : value instanceof Set ? [...value] : Object.is(value, -0) ? "-0" : typeof value === "number" && !Number.isFinite(value) ? String(value) : value));
const differ = (a, b) => { const [x, y] = [all(a), all(b)]; if (x === y) return null; const at = [...x].findIndex((sign, i) => sign !== y[i]); return `${x.slice(Math.max(0, at - 60), at + 40)} | ${y.slice(at, at + 40)}`; };

const waysIn = SCENES.filter(({ id }) => { const page = openPage(id); const planet = page.jupiter(); if (!planet) return false; page.world.select(planet.id); return page.worlds.look().enter; }).map(({ id }) => id);
check("the way in is there on maps of the Solar System with Jupiter, and only there", [
  ...["solar-system", "asteroids", "passing-star"].map((id) => !waysIn.includes(id) && `missing in ${id}`),
  ...["jupiter-moons"].map((id) => waysIn.includes(id) && `offered in ${id}`)
], waysIn.join(", "));

// What a visitor may have done to the large map before leaving.
const HABITS = {
  "as it opens": () => {},
  "edited, at speed 23, map moved": (page) => { page.world.edit(addBody(page.state.simulation.bodies, createObject("star", { mass: 0.3 }), { x: 6, y: 5 })); page.state.ui.speed = 23; page.view.zoomBy(3, { x: 100, y: 50 }); },
  "with a twin": (page) => { const { bodies, twin } = page.world.start(); page.world.begin(bodies, !twin); },
  "a planet followed, precise gravity, measured": (page) => { page.state.simulation.solver = "precise"; page.state.ui.solver = "precise"; page.world.select("Earth"); page.state.ui.following = true; page.state.ui.measuring = true; page.world.restartDrift(); },
  "Jupiter followed": (page) => { page.world.select(page.jupiter().id); page.state.ui.following = true; },
  "a star growing old": (page) => { const { id } = page.state.simulation.bodies[0]; page.world.changeObject(id, setSlider(page.world.objectOf(id), "life", 0.1)); page.lives.start([id]); }
};
// What a visitor may do inside.
const PLAY = (page) => {
  page.run(60);
  page.world.edit(removeBody(page.state.simulation.bodies, "Io"));
  page.world.edit(addBody(page.state.simulation.bodies, createObject("black-hole", { mass: 5 }), { x: 2, y: 1 }));
  Object.assign(page.state.ui, { speed: 30, solver: "einstein", zone: true, sizes: false, paused: true, adding: true, measuring: false });
  page.state.simulation.solver = "einstein";
  page.view.zoomBy(7, { x: 20, y: 30 });
  page.lives.stop();
  page.run(60);
};

let tried = 0;
check("after a visit the large map is the same to the last digit, then and later", waysIn.flatMap((id) => Object.entries(HABITS).flatMap(([name, prepare]) => {
  if (name.startsWith("a planet") && !openPage(id).world.bodyById("Earth")) return [];
  tried += 1;
  const pages = [openPage(id), openPage(id)];
  for (const page of pages) { prepare(page); page.run(90); }
  const [guest, home] = pages;
  const bad = [differ(guest, home) && "the two pages differ before the visit"];
  const planet = guest.jupiter();
  const { selectedBodyId, following } = guest.state.ui;
  if (!guest.worlds.look().enter) { for (const page of pages) { page.world.select(planet.id); page.view.centerOn(planet.position); } }
  if (!guest.worlds.look().enter) return [`${id}, ${name}: no way in`];
  guest.worlds.enter();
  if (guest.state.simulation.presetId !== "jupiter-moons") return [`${id}, ${name}: not inside`];
  PLAY(guest);
  guest.worlds.back();
  bad.push(differ(guest, home));
  // A life is played by the clock on the wall, so it starts anew on both.
  for (const page of pages) { page.world.select(selectedBodyId); page.state.ui.following = following; page.lives.start(page.lives.leave()); page.run(90); }
  bad.push(differ(guest, home));
  return bad.map((found) => found && `${id}, ${name}: ${found}`);
})), `${tried} visits to ${waysIn.length} maps`);

const inside = () => { const page = openPage("solar-system"); page.world.select("Jupiter"); page.run(30); page.worlds.enter(); return page; };
{
  const page = inside();
  const first = page.worlds.look();
  page.run(120);
  const later = page.worlds.look();
  const start = page.world.start().bodies.length;
  check("inside the days are counted from zero, and there is one way out", [first.days !== 0 && `starts at day ${first.days}`, !(later.days > 0) && "no days pass", (first.enter || later.enter) && "a way in is offered inside", start !== 5 && `${start} bodies`]);
}
{
  const page = inside();
  const { simulation } = page.state;
  page.worlds.enter();
  const same = page.state.simulation === simulation;
  page.worlds.back();
  const home = page.state.simulation;
  page.worlds.back();
  check("a second press changes nothing", [!same && "entered twice", page.state.simulation !== home && "came back twice", home.presetId !== "solar-system" && home.presetId]);
}
{
  // The page went to a screen with twice as many pixels while the visitor was inside.
  const page = openPage("solar-system");
  page.view.zoomBy(3);
  const { zoom } = page.state.camera;
  page.world.select("Jupiter");
  page.worlds.enter();
  window.devicePixelRatio = 2;
  page.view.resize();
  page.worlds.back();
  check("a finer screen shows the same part of the map after a visit", [Math.abs(page.state.camera.zoom / zoom - 2) > 1e-12 && `${page.state.camera.zoom / zoom} times instead of 2`]);
  window.devicePixelRatio = 1;
}
{
  // The speed test opens the link again and brings back what was chosen after it.
  const page = openPage("solar-system");
  await page.opening.share();
  page.opening.loadLink({ solver: "precise", many: 5 });
  const chosen = [page.state.simulation.solver, page.state.simulation.many].join();
  page.opening.loadLink();
  const written = [page.state.simulation.solver, page.state.simulation.many].join();
  check("a choice made after a link was opened wins over the link", [chosen !== "precise,5" && chosen, written !== "newton,1" && written]);
  location.hash = "";
}
{
  const page = inside();
  page.opening.openScene("inner-planets");
  const { days } = page.worlds.look();
  page.opening.openScene("jupiter-moons");
  page.worlds.back();
  check("opening another scene is a way out without a way back", [days !== null && "still inside", page.worlds.look().days !== null && "inside again", page.state.simulation.presetId !== "jupiter-moons" && "the old map came back"]);
}
{
  const page = openPage("solar-system");
  page.run(30);
  await page.opening.share();
  const link = location.hash;
  page.opening.loadLink();
  page.world.select("Jupiter");
  page.worlds.enter();
  const within = location.hash;
  page.worlds.back();
  check("a map from a link keeps its address and has no text about a scene", [!link.startsWith("#start=") && "no link", within && "the address stays inside", location.hash !== link && "the address is lost", paper["scene-about"].hidden !== true && "a text is shown"]);
  location.hash = "";
}
{
  const page = openPage("solar-system");
  const about = paper["scene-about-text"].textContent;
  page.world.select("Jupiter");
  page.worlds.enter();
  const other = paper["scene-about-text"].textContent;
  Object.assign(page.box, { width: 600, height: 1000 });
  page.view.resize();
  page.worlds.back();
  const turned = openPage("solar-system", [600, 1000]);
  check("text and view fit after a phone was turned inside", [other === about && "the text did not change", paper["scene-about-text"].textContent !== about && "the text is lost", Math.abs(page.state.camera.zoom / turned.state.camera.zoom - 1) > 1e-12 && `zoom ${page.state.camera.zoom} instead of ${turned.state.camera.zoom}`]);
}
{
  const page = openPage("solar-system");
  const far = page.worlds.look().enter;
  page.view.centerOn(page.jupiter().position);
  page.view.zoomBy(10);
  const close = page.worlds.look().enter;
  page.worlds.enter();
  page.worlds.back();
  const { zoom } = page.state.camera;
  Object.assign(page.box, { width: 600, height: 1000 });
  page.view.resize();
  const moved = page.state.camera.zoom !== zoom;
  page.view.centerOn({ x: 100, y: 100 });
  check("the way in shows up on coming close, and only while Jupiter is on view", [far && "offered from afar", !close && "not offered close by", moved && "a view chosen by hand is lost after a visit", page.worlds.look().enter && "offered out of sight"]);
}

{
  const page = openPage("jupiter-moons");
  page.state.simulation.twin = page.state.simulation.bodies.map((body) => ({ ...body }));
  page.state.ui.speed = 10;
  page.run(120);
  const { bodies, twin } = page.state.simulation;
  check("a twin feels the same pull as the first map", bodies.map((body, i) => (body.position.x !== twin[i].position.x || body.position.y !== twin[i].position.y) && body.id));
  check("the page finds no loss of energy around a flattened planet", [!(page.state.diagnostics.comparison.relativeEnergyDrift < 3e-9) && String(page.state.diagnostics.comparison.relativeEnergyDrift)], page.state.diagnostics.comparison.relativeEnergyDrift.toExponential(1));
}

let failed = 0;
for (const { name, bad, detail } of results) {
  if (bad.length) failed += 1;
  console.log(`${bad.length ? "FAIL" : "PASS"} ${name}${detail ? `: ${detail}` : ""}`);
  for (const text of bad.slice(0, 5)) console.log(`  ${text}`);
}
if (failed) process.exitCode = 1;
