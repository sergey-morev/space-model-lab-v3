// Headless check of visits to a planet: the large map goes on as if nobody had left. Run: node src/dev/worlds-check.js
// Two pages are run with a clock of their own. One visits a planet, the other stays, and both are compared to the last digit.
import { createComeClose } from "../app/come-close.js";
import { createLives } from "../app/lives.js";
import { createNews } from "../app/news.js";
import { createOpening } from "../app/opening.js";
import { createPassing } from "../app/passing.js";
import { createPlanetWorlds } from "../app/planet-worlds.js";
import { createView } from "../app/view.js";
import { writeStart } from "../app/shared-start.js";
import { createWorld } from "../app/world.js";
import { createObject, setSlider } from "../objects/catalog.js";
import { recordTrails } from "../render/trails.js";
import { limitOf } from "../simulation/breakup.js";
import { stepsPerTick } from "../simulation/clock.js";
import { addBody, encodeBodies, removeBody } from "../simulation/edit.js";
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
  const closer = createComeClose(state, { world, view, opening });
  opening.openScene(scene);
  let now = 0; // in whole milliseconds, so that a later hour is not rounded differently
  const run = (frames) => {
    passing.rest();
    passing.move(now);
    for (let i = 0; i < frames; i += 1) { now += 16; lives.play(now); passing.move(now); record.update(state.simulation); }
  };
  const known = (name) => state.simulation.bodies.find((body) => body.object?.named === name);
  const jupiter = () => known("jupiter");
  return { state, world, view, lives, opening, worlds, closer, trails, canvas, box, run, known, jupiter };
}

// Everything a visitor could notice, as text with all digits. The line at the top may differ.
const all = ({ state, trails, view, world, lives }) => JSON.stringify([state.simulation, state.diagnostics, state.camera, { ...state.ui, hint: "" }, [...trails], world.start(), view.isAdjusted(), lives.leave()], (_, value) => (value instanceof Map ? [...value] : value instanceof Set ? [...value] : Object.is(value, -0) ? "-0" : typeof value === "number" && !Number.isFinite(value) ? String(value) : value));
const differ = (a, b) => { const [x, y] = [all(a), all(b)]; if (x === y) return null; const at = [...x].findIndex((sign, i) => sign !== y[i]); return `${x.slice(Math.max(0, at - 60), at + 40)} | ${y.slice(at, at + 40)}`; };

// Each planet with a world: the scene it leads to, a body that is deleted there, and maps that must have the way in.
const PLANETS = { mars: ["mars-moons", "Phobos", ["solar-system", "inner-planets", "asteroids"]], jupiter: ["jupiter-moons", "Io", ["solar-system", "asteroids", "passing-star"]], earth: ["earth-moon", "Moon", ["solar-system", "inner-planets", "meteors"]], saturn: ["saturn-moons", "Mimas", ["solar-system", "passing-star"]], uranus: ["uranus-moons", "Ariel", ["solar-system", "passing-star"]], neptune: ["neptune-moons", "Proteus", ["solar-system", "passing-star"]], pluto: ["pluto-moons", "Nix", ["solar-system"]] };
const waysIn = Object.keys(PLANETS).flatMap((name) => SCENES.filter(({ id }) => {
  const page = openPage(id);
  const planet = page.known(name);
  if (!planet) return false;
  page.world.select(planet.id);
  return page.worlds.look().enter;
}).map(({ id }) => ({ id, name })));
check("the way in is there on maps of the Solar System with that planet, and only there", Object.entries(PLANETS).flatMap(([name, [inside, , maps]]) => [
  ...maps.map((map) => !waysIn.some((way) => way.name === name && way.id === map) && `${name}: missing in ${map}`),
  waysIn.some(({ id }) => id === inside) && `offered in ${inside}`
]), waysIn.map(({ id, name }) => `${name} in ${id}`).join(", "));

// What a visitor may have done to the large map before leaving.
const HABITS = {
  "as it opens": () => {},
  "edited, at speed 23, map moved": (page) => { page.world.edit(addBody(page.state.simulation.bodies, createObject("star", { mass: 0.3 }), { x: 6, y: 5 })); page.state.ui.speed = 23; page.view.zoomBy(3, { x: 100, y: 50 }); },
  "with a twin": (page) => page.world.toggleTwin(),
  "a planet followed, precise gravity, measured": (page) => { page.state.simulation.solver = "precise"; page.state.ui.solver = "precise"; page.world.select("Earth"); page.state.ui.following = true; page.state.ui.measuring = true; page.world.restartDrift(); },
  "the planet itself followed": (page, planet) => { page.world.select(page.known(planet).id); page.state.ui.following = true; },
  "a star growing old": (page) => { const { id } = page.state.simulation.bodies[0]; page.world.changeObject(id, setSlider(page.world.objectOf(id), "life", 0.1)); page.lives.start([id]); }
};
// What a visitor may do inside.
const PLAY = (page, lost) => {
  page.run(60);
  page.world.edit(removeBody(page.state.simulation.bodies, lost));
  page.world.edit(addBody(page.state.simulation.bodies, createObject("black-hole", { mass: 5 }), { x: 2, y: 1 }));
  Object.assign(page.state.ui, { speed: 30, solver: "einstein", zone: true, sizes: false, paused: true, adding: true, measuring: false });
  page.state.simulation.solver = "einstein";
  page.view.zoomBy(7, { x: 20, y: 30 });
  page.lives.stop();
  page.run(60);
};

let tried = 0;
check("after a visit the large map is the same to the last digit, then and later", waysIn.flatMap(({ id, name: planetName }) => Object.entries(HABITS).flatMap(([name, prepare]) => {
  if (name.startsWith("a planet") && !openPage(id).world.bodyById("Earth")) return [];
  tried += 1;
  const pages = [openPage(id), openPage(id)];
  for (const page of pages) { prepare(page, planetName); page.run(90); }
  const [guest, home] = pages;
  const bad = [differ(guest, home) && "the two pages differ before the visit"];
  const planet = guest.known(planetName);
  const [scene, lost] = PLANETS[planetName];
  const { selectedBodyId, following } = guest.state.ui;
  if (selectedBodyId !== planet.id || !guest.worlds.look().enter) { for (const page of pages) { page.world.select(planet.id); page.view.centerOn(planet.position); } }
  if (!guest.worlds.look().enter) return [`${id}, ${name}: no way in`];
  guest.worlds.enter();
  if (guest.state.simulation.presetId !== scene) return [`${id}, ${name}: not inside ${scene}`];
  PLAY(guest, lost);
  guest.worlds.back();
  bad.push(differ(guest, home));
  // A life is played by the clock on the wall, so it starts anew on both.
  for (const page of pages) { page.world.select(selectedBodyId); page.state.ui.following = following; page.lives.start(page.lives.leave()); page.run(90); }
  bad.push(differ(guest, home));
  return bad.map((found) => found && `${id}, ${name}: ${found}`);
})), `${tried} visits from ${waysIn.length} places`);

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
  // Links from before the choice of a law name none: they open like the map itself.
  location.hash = `#trappist-1=${encodeBodies(SCENES.find(({ id }) => id === "trappist-1").bodies)}`;
  page.opening.loadLink();
  const oldest = page.state.simulation;
  check("an old link opens with the way of its map", [oldest.presetId !== "shared-link" && "not opened", oldest.solver !== "precise" && oldest.solver]);
  check("a choice made after a link was opened wins over the link", [chosen !== "precise,5" && chosen, written !== "precise,1" && written]);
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

{
  // A very wide screen holds both planets from close by.
  const page = openPage("solar-system", [4000, 500]);
  const [earth, jupiter] = ["earth", "jupiter"].map((name) => page.known(name));
  page.view.zoomBy(280 / (Math.hypot(earth.position.x, earth.position.y) * page.state.camera.zoom));
  const offers = [earth, jupiter].map(({ position }) => { page.view.centerOn(position); return page.worlds.look().enter; });
  page.view.centerOn({ x: (earth.position.x + jupiter.position.x) / 2, y: (earth.position.y + jupiter.position.y) / 2 });
  const chosen = [earth, jupiter].map(({ id }) => { page.world.select(id); return page.worlds.look().enter; });
  const right = (list) => /Earth/.test(list[0]) && /Jupiter/.test(list[1]);
  check("of two planets the selected one is offered, or else the nearer one", [!right(offers) && `nearer: ${offers}`, !right(chosen) && `selected: ${chosen}`]);
}

// The button that brings a moon next to the place where it is torn apart, and back.
for (const [scene, planetName, moonName] of [["earth-moon", "earth", "moon"], ["jupiter-moons", "jupiter", "io"], ["saturn-moons", "saturn", "titan"], ["uranus-moons", "uranus", "miranda"], ["neptune-moons", "neptune", "triton"]]) {
  const page = openPage(scene);
  const { state, closer, view, known } = page;
  const fresh = openPage(scene);
  const away = () => Math.hypot(known(moonName).position.x - known(planetName).position.x, known(moonName).position.y - known(planetName).position.y);
  const middle = (key) => ["x", "y"].map((axis) => state.simulation.bodies.reduce((sum, body) => sum + body.mass * body[key][axis], 0) / state.simulation.bodies.reduce((sum, body) => sum + body.mass, 0));
  const limit = limitOf(known(planetName), known(moonName), state.simulation.au);
  const [bad, back, torn] = [[], [], []];
  const said = closer.offer();
  const [place, motion] = [middle("position"), middle("velocity")];
  closer.press();
  if (!/^Bring/.test(said) || !/^Put/.test(closer.offer())) bad.push(`${said}, then ${closer.offer()}`);
  if (Math.abs(away() / limit - 1.35) > 1e-9) bad.push(`${away() / limit} limits away`);
  if (Math.hypot(...middle("position").map((value, i) => value - place[i])) > 1e-15 || Math.hypot(...middle("velocity").map((value, i) => value - motion[i])) > 1e-15) bad.push("the center of mass moved");
  if (!view.sees(known(moonName).position) || limit * state.camera.zoom < 100) bad.push(`the circle is ${(limit * state.camera.zoom).toFixed(0)} pixels wide`);
  if (state.ui.selectedBodyId !== known(moonName).id) bad.push("the moon is not selected, so there is no circle");
  const turn = 2 * Math.PI * Math.sqrt(away() ** 3 / known(planetName).mass);
  const frames = (seconds) => Math.round(1000 * seconds / 16);
  const lasts = turn / (60 * stepsPerTick(state.ui.speed) * 0.001 * state.simulation.pace);
  if (lasts < 8 || lasts > 20) bad.push(`one turn takes ${lasts.toFixed(1)} s`);
  const seen = [];
  for (let i = 0; i < 20; i += 1) { page.run(frames(lasts / 4)); seen.push(known(moonName) ? away() / limit : 0); }
  if (Math.min(...seen) < 1.25 || Math.max(...seen) > 1.45) bad.push(`its orbit runs from ${Math.min(...seen).toFixed(2)} to ${Math.max(...seen).toFixed(2)} limits`);
  check(`${moonName}: brought close it circles in view, just outside the circle`, bad, `one turn in ${lasts.toFixed(0)} s, circle of ${(limit * state.camera.zoom).toFixed(0)} pixels, ${seen.at(-1).toFixed(2)} limits away after five turns`);

  closer.press();
  if (Math.abs(away() - Math.hypot(...["x", "y"].map((axis) => fresh.known(moonName).position[axis] - fresh.known(planetName).position[axis]))) > 0 || state.camera.zoom !== fresh.state.camera.zoom || state.ui.speed !== fresh.state.ui.speed || !/^Bring/.test(closer.offer())) back.push("not as at the beginning");
  check(`${moonName}: put back, the map is as at the beginning`, back);

  closer.press();
  const planet = known(planetName).position;
  page.world.edit(state.simulation.bodies.map((body) => (body === known(moonName) ? { ...body, position: { x: planet.x + 0.9 * (body.position.x - planet.x) / 1.35, y: planet.y + 0.9 * (body.position.y - planet.y) / 1.35 } } : body)));
  page.run(10); // before its pieces can fall into the planet
  if (known(moonName) || !state.simulation.tides.stones.length) torn.push("it is still whole");
  if (!/^Put/.test(closer.offer())) torn.push(`the button says ${closer.offer()}`);
  closer.press();
  if (!known(moonName)) torn.push("it does not come back");
  check(`${moonName}: pulled inside the circle it breaks up, and the button brings it back`, torn);
}
check("the button is on the five maps of planets only", SCENES.filter(({ id }) => Boolean(openPage(id).closer.offer()) !== ["earth-moon", "jupiter-moons", "saturn-moons", "uranus-moons", "neptune-moons"].includes(id)).map(({ id }) => id));
// A moon moved by hand to a number of limits away from its planet.
const moveTo = ({ state, world, known }, planetName, moonName, limits) => {
  const [planet, moon] = [known(planetName), known(moonName)];
  const [x, y] = ["x", "y"].map((axis) => moon.position[axis] - planet.position[axis]);
  const share = limits * limitOf(planet, moon, state.simulation.au) / Math.hypot(x, y);
  world.edit(state.simulation.bodies.map((body) => (body === moon ? { ...body, position: { x: planet.position.x + share * x, y: planet.position.y + share * y } } : body)));
};
{
  // The speed that comes back is the one chosen on this map, before this moon was brought close.
  const after = (between) => {
    const page = openPage("jupiter-moons");
    page.state.ui.speed = 20;
    page.closer.press();
    between(page);
    page.state.ui.speed = 12;
    const [planetName, moonName] = page.known("earth") ? ["earth", "moon"] : ["jupiter", "io"];
    moveTo(page, planetName, moonName, 1.5);
    page.closer.press();
    return page.state.ui.speed;
  };
  const other = after((page) => page.opening.openScene("earth-moon"));
  const same = after((page) => { page.opening.openScene("jupiter-moons"); page.closer.offer(); });
  check("a moon put back brings no speed from another map or an earlier try", [other !== 12 && `${other} after another map`, same !== 12 && `${same} on the same map`]);

  const page = openPage("earth-moon");
  page.closer.press();
  page.world.toggleTwin();
  const said = page.closer.offer();
  page.closer.press();
  const alone = openPage("earth-moon");
  alone.world.toggleTwin();
  check("beside a second map a moon brought close can go back, and none can be brought close", [said !== "Put the Moon back" && `the button says ${said}`, page.state.simulation.twin && "the second map stays", Math.abs(page.known("moon").position.x - openPage("earth-moon").known("moon").position.x) > 0 && "not back", alone.closer.offer() && "offered although nothing is torn apart there"]);

  const back = openPage("earth-moon");
  const turnOf = () => { const [p, m] = [back.known("earth"), back.known("moon")]; return (m.position.x - p.position.x) * (m.velocity.y - p.velocity.y) - (m.position.y - p.position.y) * (m.velocity.x - p.velocity.x); };
  const mirror = (body) => ({ ...body, velocity: { x: -body.velocity.x, y: -body.velocity.y } });
  back.world.edit(back.state.simulation.bodies.map(mirror));
  const before = turnOf();
  back.closer.press();
  check("a moon that goes around the other way still does when it is brought close", [!(before < 0 && turnOf() < 0) && `${before}, then ${turnOf()}`]);

  const marked = ["scene", "link"].filter((way) => {
    const guest = openPage("saturn-moons");
    guest.state.ui.rhythm = true;
    if (way === "scene") guest.opening.openScene("jupiter-moons");
    else { location.hash = writeStart("jupiter-moons", guest.state.simulation, { bodies: openPage("jupiter-moons").state.simulation.bodies }); guest.opening.loadLink(); location.hash = ""; }
    return guest.state.ui.rhythm || guest.state.simulation.bodies.some(({ object }) => object.named === "saturn");
  });
  check("the mark in the rings is not carried to another map", marked);
}
{
  const [visitor, home] = [openPage("solar-system"), openPage("solar-system")];
  visitor.world.select(visitor.known("earth").id); home.world.select(home.known("earth").id);
  visitor.worlds.enter();
  visitor.closer.press(); visitor.run(50); visitor.closer.press(); visitor.closer.press(); visitor.run(50);
  const inside = visitor.worlds.look().days !== null;
  visitor.worlds.back();
  check("on a visit the button leaves the way back and the large map alone", [!inside && "no way back", differ(visitor, home)]);
}

// The Sun outside the map of the Earth and the Moon, on the page.
const place = (page, name) => page.world.bodyById(name).position;
{
  const page = openPage("earth-moon");
  page.state.simulation.twin = page.state.simulation.bodies.map((body) => ({ ...body }));
  page.state.ui.speed = 10;
  page.run(600);
  const { bodies, twin, outsideWork } = page.state.simulation;
  const { relativeEnergyDrift: drift, relativeAngularMomentumDrift: spin } = page.state.diagnostics.comparison;
  check("a twin feels the same Sun as the first map", bodies.map((body, i) => (body.position.x !== twin[i].position.x || body.position.y !== twin[i].position.y) && body.id));
  check("the energy that the Sun brings in is no error", [!(drift < 1e-6) && String(drift), !outsideWork && "no work was counted"], `${drift.toExponential(1)}, angular momentum ${spin.toExponential(1)}`);

  // An edit sets the clock back to zero, but not the Sun. Two pages, one edited in a way that changes nothing.
  const [edited, whole] = [openPage("earth-moon"), openPage("earth-moon")];
  for (const other of [edited, whole]) { other.state.ui.speed = 10; other.run(600); }
  edited.world.edit(edited.state.simulation.bodies);
  const late = edited.state.simulation.clockBefore;
  for (const other of [edited, whole]) other.run(600);
  const apart = Math.hypot(place(edited, "Moon").x - place(whole, "Moon").x, place(edited, "Moon").y - place(whole, "Moon").y);
  check("after an edit the Sun goes on from where it was", [!(late > 0) && "it went back to January", !(apart < 1e-9) && `the Moon is off by ${apart}`]);

  // The same for the lump of Mars, which turns with it. There is no Sun on that map.
  const [cut, uncut] = [openPage("mars-moons"), openPage("mars-moons")];
  for (const other of [cut, uncut]) { other.state.ui.speed = 10; other.run(600); }
  cut.world.edit(cut.state.simulation.bodies);
  for (const other of [cut, uncut]) other.run(600);
  const gap = Math.hypot(place(cut, "Phobos").x - place(uncut, "Phobos").x, place(cut, "Phobos").y - place(uncut, "Phobos").y);
  const energy = uncut.state.diagnostics.comparison.relativeEnergyDrift;
  await cut.opening.share();
  const copied = location.hash;
  const reader = openPage("solar-system");
  location.hash = copied;
  reader.opening.loadLink();
  const turned = (reader.state.simulation.clockBefore - cut.state.simulation.clockBefore) * cut.state.simulation.daysPerUnit;
  check("after an edit and in a copied link Mars and its lump go on turning from where they were", [!(cut.state.simulation.clockBefore > 0) && "back to January", !(gap < 1e-9) && `Phobos is off by ${gap}`, !(Math.abs(turned) < 1e-3) && `the link is ${turned} days off`]);
  check("the energy that the lump brings in is no error", [!(energy < 1e-6) && String(energy), !uncut.state.simulation.outsideWork && "no work was counted"], energy.toExponential(1));

  whole.world.toggleTwin();
  check("a twin that is switched on later finds the Sun where it is", [Math.abs(whole.state.simulation.clockBefore - 2 * late) > 1e-6 * late && `${whole.state.simulation.clockBefore} instead of ${2 * late}`]);

  const { start } = edited.world;
  edited.world.begin(start().bodies, start().twin, start());
  check("Restart puts the Sun where it was at that start", [Math.abs(edited.state.simulation.clockBefore - late) > 1e-9 && `${edited.state.simulation.clockBefore} instead of ${late}`]);
  await edited.opening.share();
  const { hash } = location;
  const guest = openPage("solar-system"); // which clears the address
  location.hash = hash;
  guest.opening.loadLink();
  const { clockBefore, daysPerUnit } = guest.state.simulation;
  check("a link says where the Sun was", [Math.abs(clockBefore - late) * daysPerUnit > 1e-3 && `${clockBefore} instead of ${late}`]);
  const switches = hash.split("/")[3];
  const refused = ["-5", "x", "1e9", "", "99999999", "3,4"].filter((wrong) => { location.hash = hash.replace(switches, `${switches.split(",").slice(0, 4)},${wrong}`); return guest.opening.loadLink(); });
  check("a link with a wrong place of the Sun is refused", refused);
  location.hash = "";
}

let failed = 0;
for (const { name, bad, detail } of results) {
  if (bad.length) failed += 1;
  console.log(`${bad.length ? "FAIL" : "PASS"} ${name}${detail ? `: ${detail}` : ""}`);
  for (const text of bad.slice(0, 5)) console.log(`  ${text}`);
}
if (failed) process.exitCode = 1;
