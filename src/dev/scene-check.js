// Headless check of the scenes and body edits. Run: node src/dev/scene-check.js
import { readFileSync } from "node:fs";
import { APP_CONFIG } from "../config.js";
import { createObject, describe } from "../objects/catalog.js";
import { BLACK_HOLES } from "../objects/black-holes.js";
import { STARS } from "../objects/stars.js";
import { GALAXIES } from "../objects/galaxies.js";
import { SCIENCE, SOURCES } from "../objects/science.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { sourcesText } from "../../tools/build-sources.js";
import { integrateStep } from "../physics/integrator.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import {
  MAX_BODIES, addBody, decodeBodies, encodeBodies, largestSeparation, makeTwin, moveBody, removeBody, setObject
} from "../simulation/edit.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { REACH, sizeOf } from "../render/nebula-glow.js";
import { NEBULAE, ageCenter, speedKmS, storyAt } from "../simulation/nebulae.js";
import { zoneSeen } from "../render/zone.js";
import { lampsOf, lightAt, tailOf, placeOf, balanceTemperature, warmPlanets, zoneOf } from "../simulation/starlight.js";
import { paceOf } from "../simulation/pace.js";
import { RETIRED, SCENES } from "../simulation/scenes.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const dt = APP_CONFIG.physics.timeStep;
const distance = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
// A shared link must bring back every body: mass, place, speed, height and what it is.
const NUMBERS = [(item) => item.mass, (item) => item.position.x, (item) => item.position.y, (item) => item.velocity.x, (item) => item.velocity.y, (item) => item.height ?? 0, (item) => item.climb ?? 0,
  ...["mass", "radius", "temperature", "life"].map((key) => (item) => item.object?.[key] ?? 0)];
const sameBodies = (first, second) => second?.length === first.length && first.every((item, i) =>
  item.object?.kind === second[i].object?.kind && item.object?.named === second[i].object?.named &&
  NUMBERS.every((read) => Math.abs(read(item) - read(second[i])) <= 1e-9 * Math.max(1, Math.abs(read(item)))));
const run = (bodies, steps, watch, options) => {
  let current = bodies;
  for (let step = 1; step <= steps; step += 1) {
    current = integrateStep(current, options).bodies;
    watch?.(current, step);
  }
  return current;
};

const markup = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const tabs = [...markup.matchAll(/id="scene-([^"]+)" type="button"/g)].map((match) => match[1]);
check("the page has one tab per scene, in order", tabs.join() === SCENES.map((scene) => scene.id).join(), tabs.length);

// Clusters and galaxies seen from above have a force of their own: clusters-check.js, galaxies-check.js. The feeding scene loses bodies on purpose: tides-check.js runs it with its own rules.
for (const { id, bodies: first, twin: hasTwin, galaxies, calm } of SCENES.filter((scene) => scene.bodies.length && !scene.still && !scene.nebula && !scene.clusters && !scene.through && scene.id !== "feeding")) {
  const energy = computeTotalEnergy(first);
  let peak = 0;
  let twin = makeTwin(first);
  const last = run(first, 12000, (bodies, step) => {
    if (hasTwin) twin = integrateStep(twin).bodies;
    if (step % 20 === 0) peak = Math.max(peak, Math.abs((computeTotalEnergy(bodies) - energy) / energy));
    // Published period of the figure-eight orbit: 6.32591398.
    if (id === "figure-eight" && step === Math.round(6.32591398 / dt)) {
      const miss = largestSeparation(bodies, first);
      check("figure-eight returns to its start after one period", miss < 0.01, miss.toExponential(2));
    }
  }, galaxies || calm ? { dt: dt * paceOf(first, calm ?? 1) } : undefined); // galaxies and the crowd of stars run on the slow clock of the app; their mergers are in galaxies-check.js
  check(`${id}: energy drift to t=12`, peak <= APP_CONFIG.tolerances.relativeEnergyDrift, peak.toExponential(2));
  if (hasTwin) check(`${id}: twins separate`, largestSeparation(last, twin) > 0.4, largestSeparation(last, twin).toFixed(3));
  const decoded = decodeBodies(encodeBodies(first));
  check(`${id}: link round trip`, sameBodies(first, decoded));
}

// Orbit sizes follow from published masses and periods. Compare them with published sizes in AU,
// and the simulated time of one turn with the published period in days.
// Kepler-16 b is the exception: the published 228.776 days are not its average year but hold for one moment, as if its two
// suns were one (last flag). From the published places the year is 225.7 days. The first transits came 230.3 and 221.5 days
// apart, 225.9 on average, and the theory of Leung and Lee (2012) gives 226.0.
// Size in AU and period in years of an orbit around the first body.
function aroundCenter({ bodies, au }, id) {
  const [sun, item] = [bodies[0], bodies.find((other) => other.id === id)];
  const speed2 = (item.velocity.x - sun.velocity.x) ** 2 + (item.velocity.y - sun.velocity.y) ** 2;
  const size = au / (2 / distance(sun, item) - speed2 / sun.mass);
  return { size, years: size ** 1.5 };
}
const scene = (id) => [...SCENES, ...RETIRED].find((item) => item.id === id);
const center = (bodies) => {
  const mass = bodies.reduce((sum, item) => sum + item.mass, 0);
  const mean = (key, axis) => bodies.reduce((sum, item) => sum + item.mass * item[key][axis], 0) / mass;
  return { mass, position: { x: mean("position", "x"), y: mean("position", "y") }, velocity: { x: mean("velocity", "x"), y: mean("velocity", "y") } };
};
for (const [id, inner, outer, days, au, merged] of [
  ["inner-planets", [0], [1], 87.969, 0.3871], ["inner-planets", [0, 1, 2], [3], 365.256, 1], ["inner-planets", [0, 1, 2, 3], [4], 686.98, 1.5237],
  ["solar-system", [0], [1], 87.969, 0.3871], ["solar-system", [0, 1, 2, 3, 4, 5], [6], 4332.589, 5.203], ["solar-system", [0, 1, 2, 3, 4, 5, 6], [7], 10755.7, 9.58],
  ["solar-system", [0, 1, 2, 3, 4, 5, 6, 7], [8], 30685, 19.2], ["solar-system", [0, 1, 2, 3, 4, 5, 6, 7, 8], [9], 60189, 30.18], ["solar-system", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [10], 90560, 39.48],
  ["mars-moons", [0], [1], 0.31891, 9378 / 149597870.7], ["mars-moons", [0, 1], [2], 1.26244, 23459 / 149597870.7],
  ["jupiter-moons", [0], [1], 1.769, 0.00282], ["jupiter-moons", [0, 1], [2], 3.551, 0.00449], ["jupiter-moons", [0, 1, 2], [3], 7.155, 0.00716], ["jupiter-moons", [0, 1, 2, 3], [4], 16.69, 0.01259],
  ["saturn-moons", [0], [1], 0.942, 0.001243], ["saturn-moons", [0, 1], [2], 1.37, 0.001594], ["saturn-moons", [0, 1, 2], [3], 1.888, 0.001972], ["saturn-moons", [0, 1, 2, 3], [4], 2.737, 0.002525], ["saturn-moons", [0, 1, 2, 3, 4], [5], 4.518, 0.003524], ["saturn-moons", [0, 1, 2, 3, 4, 5], [6], 15.945, 0.008168],
  ["uranus-moons", [0], [1], 1.413479, 129900 / 149597870.7], ["uranus-moons", [0, 1], [2], 2.520379, 190900 / 149597870.7], ["uranus-moons", [0, 1, 2], [3], 4.144176, 266000 / 149597870.7], ["uranus-moons", [0, 1, 2, 3], [4], 8.705867, 436300 / 149597870.7], ["uranus-moons", [0, 1, 2, 3, 4], [5], 13.463234, 583500 / 149597870.7],
  ["neptune-moons", [0], [1], 1.122315, 117647 / 149597870.7], ["neptune-moons", [0, 1], [2], 5.876854, 354760 / 149597870.7],
  ["pluto-moons", [0], [1], 6.3872, 19596 / 149597870.7], ["pluto-moons", [0, 1], [3], 24.85463, 48694 / 149597870.7], ["pluto-moons", [0, 1], [4], 32.16756, 57783 / 149597870.7], ["pluto-moons", [0, 1], [5], 38.20177, 64738 / 149597870.7],
  ["asteroids", [0, 1, 2], [3], 1325, 2.362],
  ["sirius", [0], [1], 50.1284 * 365.25, 19.783], ["kepler-16", [0], [1], 41.0792, 0.2243], ["kepler-16", [0, 1], [2], 225.7, 0.7048], ["kepler-16", [0, 1], [2], 228.776, 0.7048, true],
  ["trappist-1", [0], [1], 1.510826, 0.01154], ["trappist-1", [0, 1, 2, 3, 4, 5, 6], [7], 18.772866, 0.06189],
  ["pulsar-planets", [0], [1], 25.262, 0.19], ["pulsar-planets", [0, 1, 2], [3], 98.2114, 0.46],
  ["triple-star", [0], [1], 1.8, null], ["triple-star", [0, 1], [2], 24.5, null], ["cygnus-x1", [0], [1], 5.6, 0.244],
  ["gaia-bh1", [0], [1], 185.387, null], ["galactic-center", [0], [1], 16.0518 * 365.25, 1034.2], ["hulse-taylor", [0], [1], 0.322997, null], ["black-holes", [0], [1], 0.02476, 1e6 / 149597870.7]
]) {
  const { au: unit, bodies: listed, quick = 1 } = scene(id);
  const dt = APP_CONFIG.physics.timeStep * quick; // around a planet the clock runs faster, as on the page
  const bodies = merged ? [center(inner.map((i) => listed[i])), listed[outer[0]]] : listed;
  const pair = (list) => merged ? list : [center(inner.map((i) => list[i])), center(outer.map((i) => list[i]))];
  const heading = ([p, q]) => Math.atan2(q.position.y - p.position.y, q.position.x - p.position.x);
  const [a, b] = pair(bodies);
  const speed2 = (a.velocity.x - b.velocity.x) ** 2 + (a.velocity.y - b.velocity.y) ** 2;
  const size = unit / (2 / distance(a, b) - speed2 / (a.mass + b.mass));
  if (au && !merged) check(`${id}: orbit size matches the published ${Number(au.toPrecision(4))} AU`, Math.abs(size / au - 1) < 0.015, size.toPrecision(4));
  const sense = Math.sign((b.position.x - a.position.x) * (b.velocity.y - a.velocity.y) - (b.position.y - a.position.y) * (b.velocity.x - a.velocity.x)); // around Uranus the other way, and so does Triton
  let turned = 0;
  let last = heading([a, b]);
  let period = null;
  run(bodies, Math.round(1.1 * days / daysPerUnit(unit) / dt), (now, step) => {
    if (period) return;
    const next = heading(pair(now));
    const change = sense * Math.atan2(Math.sin(next - last), Math.cos(next - last));
    if (turned + change >= 2 * Math.PI) period = (step - 1 + (2 * Math.PI - turned) / change) * dt * daysPerUnit(unit);
    turned += change;
    last = next;
  }, { dt });
  check(`${id}${merged ? " with merged suns" : ""}: one simulated turn takes ${Number(days.toPrecision(5))} days`, period && Math.abs(period / days - 1) < 0.01, period?.toPrecision(5));
}
{
  const { bodies } = scene("kepler-16");
  const heading = ([a, b, planet]) => Math.atan2(planet.position.y - center([a, b]).position.y, planet.position.x - center([a, b]).position.x);
  let [turned, last, steps] = [0, heading(bodies), 0];
  run(bodies, Math.round(10.2 * 225.7 / daysPerUnit(1) / dt), (now) => {
    if (turned >= 20 * Math.PI) return;
    const next = heading(now);
    turned += Math.atan2(Math.sin(next - last), Math.cos(next - last));
    [last, steps] = [next, steps + 1];
  });
  const year = steps * dt * daysPerUnit(1) / (turned / (2 * Math.PI));
  check("Kepler-16 b: ten years average within 0.2% of 225.7 days, the result of a separate program", Math.abs(year / 225.7 - 1) < 0.002, year.toFixed(2));
}
const NOT_TOLD = ["empty", "all-objects"]; // an empty map and our own line-up of objects claim nothing
const bare = SCENES.filter((item) => !NOT_TOLD.includes(item.id) && !(item.about && item.source?.[1].startsWith("https://"))).map((item) => item.id);
check("every scene that tells something names a source", bare.length === 0, bare.join(", ") || `${SCENES.length - NOT_TOLD.length} scenes`);
{
  // Every list of sources: a name, an address, a name, an address. Guide entries keep theirs in third place.
  const lists = [...Object.values(SOURCES), ...SCENES.map((item) => item.source), ...[...Object.values(SOLAR_SYSTEM), ...Object.values(STARS), ...Object.values(BLACK_HOLES), ...Object.values(GALAXIES)].map((item) => item.source),
    ...SCIENCE.flatMap(([, entries]) => entries.map((entry) => entry[2]))].filter(Boolean);
  const links = lists.flatMap((list) => list.filter((_, i) => i % 2));
  const printed = readFileSync(new URL("../../docs/SOURCES.md", import.meta.url), "utf8");
  check("docs/SOURCES.md is what tools/build-sources.js writes", printed.replaceAll("\r\n", "\n") === sourcesText());
  const missing = links.filter((link) => !link.startsWith("https://") || !printed.includes(`(${link})`));
  check("every entry of the field guide, body, star, black hole and galaxy names a source", [...SCIENCE.flatMap(([, entries]) => entries.map((entry) => entry[2])),
    ...[...Object.values(SOLAR_SYSTEM), ...Object.values(STARS), ...Object.values(BLACK_HOLES), ...Object.values(GALAXIES)].map((item) => item.source)].every((list) => list?.length >= 2));
  // This compares addresses only. Whether a source supports the sentence above it has to be read by a person.
  check("every link on the page is an address from docs/SOURCES.md", links.length > 150 && lists.every((list) => list.length % 2 === 0) && missing.length === 0, missing[0] ?? `${links.length} links`);
  const page = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const foreign = [...page.matchAll(/(?:href|src|action|content)\s*=\s*["']?((?:https?:)?\/\/[^\s"'>]+)/gi)].map(([, link]) => link)
    .filter((link) => !link.startsWith("https://sergey-morev.github.io/") && !printed.includes(`(${link})`));
  check("index.html itself has no other link outside docs/SOURCES.md", foreign.length === 0, foreign[0] ?? "");
  const titles = new Map();
  for (const [, title, link] of printed.matchAll(/\| \[([^\]]+)\]\((https:\/\/.+?)\)(?=,| \|)/g)) titles.set(link, (titles.get(link) ?? new Set()).add(title));
  const renamed = [...titles].filter(([, names]) => names.size > 1);
  check("one address has one title in docs/SOURCES.md", titles.size > 150 && renamed.length === 0, renamed[0]?.[0] ?? `${titles.size} addresses`);
}

// Starlight against published temperatures and zones. The brightness of the stars comes from the star model.
const lit = (id) => {
  const { bodies, au } = scene(id);
  const lamps = lampsOf(bodies);
  return { lamps, au, warmed: warmPlanets(bodies, au), at: (name) => lightAt(lamps, au, bodies.find((body) => body.id === name).position) };
};
const home = lit("inner-planets");
const kelvin = (name) => describe(home.warmed.find((body) => body.id === name).object).temperature;
check("Earth is at about 288 K", Math.abs(kelvin("Earth") - 288) < 4, kelvin("Earth").toFixed(0));
const k16 = lit("kepler-16");
const planet = describe(k16.warmed[2].object);
// The paper averages over several orbits, because both suns and the planet move: here it swings between 180 and 196 K.
const k16Light = [];
run(scene("kepler-16").bodies, Math.round(3 * 225.7 / daysPerUnit(1) / dt), (now, step) => {
  if (step % 20 === 0) k16Light.push(lightAt(lampsOf(now), 1, now[2].position).flux);
});
const k16Mean = balanceTemperature(k16Light.reduce((sum, flux) => sum + flux, 0) / k16Light.length);
check("Kepler-16 b: about 190 K from its two suns on average, as published", Math.abs(k16Mean - 189.8) < 8, `${k16Mean.toFixed(0)} K, ${planet.temperature.toFixed(0)} K with its own heat, ${placeOf(k16.at("planet"))}`);
const [zoneIn, zoneOut] = zoneOf(home.lamps[0], 1);
check("zone of the Sun: 0.95 to 1.68 AU", Math.abs(zoneIn - 0.95) < 0.02 && Math.abs(zoneOut - 1.676) < 0.03, `${zoneIn.toFixed(3)} to ${zoneOut.toFixed(3)}`);
const seenIn = (id, zoom) => {
  const { bodies, au } = scene(id);
  return zoneSeen(bodies, au, { center: { x: 0, y: 0 }, zoom }, { width: 430, height: 330 }, 1, () => 19).state;
};
check("the hint knows whether green can be seen", [["inner-planets", 70], ["solar-system", 20], ["solar-system", 200], ["triple-star", 70], ["triple-star", 0.3], ["pulsar-planets", 70]].map((view) => seenIn(...view)).join() === "seen,covered,seen,outside,seen,none");
check("Mercury and Venus too hot, Earth and Mars in the zone", ["Mercury", "Venus", "Earth", "Mars"].map((name) => placeOf(home.at(name))).join() === "hot,hot,zone,zone");
const tiny = lit("trappist-1");
// Published for a black planet, 2017: 400, 342, 288, 251, 219, 199 K.
const published = { b: 400, c: 342, d: 288, e: 251, f: 219, g: 199 };
const ratios = Object.entries(published).map(([name, value]) => balanceTemperature(tiny.at(name).flux, 0) / value);
check("TRAPPIST-1: temperatures within 10% of the published ones", ratios.every((ratio) => Math.abs(ratio - 1) < 0.1), ratios.map((ratio) => ratio.toFixed(2)).join(" "));
check("TRAPPIST-1: e, f and g in the zone", ["e", "f", "g"].every((name) => placeOf(tiny.at(name)) === "zone"), ["b", "c", "d", "e", "f", "g", "h"].map((name) => placeOf(tiny.at(name))).join());
const farOut = warmPlanets(home.warmed.map((body) => (body.id === "Earth" ? { ...body, position: { x: 3 * body.position.x, y: 3 * body.position.y } } : body)), 1);
const earths = [home.warmed, farOut].map((bodies) => bodies.find((body) => body.id === "Earth"));
check("three times farther: colder by the square root of three", Math.abs(earths[1].object.temperature / earths[0].object.temperature * Math.sqrt(3) - 1) < 0.02);
check("light never changes masses or motion", scene("inner-planets").bodies.every((body, i) => ["mass", "position", "velocity"].every((key) => home.warmed[i][key] === body[key])));
const oldSun = setObject(scene("inner-planets").bodies, "sun", createObject("star", { mass: 1, life: 0.8 }));
check("a red giant pushes its zone past Mars", zoneOf(lampsOf(oldSun)[0], 1)[0] > 1.7, zoneOf(lampsOf(oldSun)[0], 1).map((r) => r.toFixed(1)).join(" to "));
const halley = aroundCenter(scene("solar-system"), "Halley's comet");
check("Halley's comet comes back after about 76 years", Math.abs(halley.years - 76) < 2, `${halley.years.toFixed(1)} years, ${halley.size.toFixed(1)} AU`);
// Comets against published orbits: 67P (3.46 AU, 6.45 years) and 3I/ATLAS (58 km/s far from the Sun).
const comets = scene("comets");
const aroundSun = (bodies, id) => {
  const [sun, item] = [bodies[0], bodies.find((other) => other.id === id)];
  const speed2 = (item.velocity.x - sun.velocity.x) ** 2 + (item.velocity.y - sun.velocity.y) ** 2;
  return { away: distance(sun, item), energy: speed2 / 2 - sun.mass / distance(sun, item) };
};
const size67 = -1 / (2 * aroundSun(comets.bodies, "67P").energy);
check("67P: orbit of 3.46 AU and 6.45 years", Math.abs(size67 - 3.46) < 0.02 && Math.abs(size67 ** 1.5 - 6.45) < 0.03, `${size67.toFixed(3)} AU, ${(size67 ** 1.5).toFixed(2)} years`);
const excess = Math.sqrt(2 * aroundSun(comets.bodies, "3I/ATLAS").energy) * 29.785;
check("3I/ATLAS: 58 km/s left far from the Sun", Math.abs(excess - 58) < 0.3, excess.toFixed(2));
const nearest = { "67P": Infinity, "3I/ATLAS": Infinity };
const tailAt = {};
run(comets.bodies, 14000, (bodies) => {
  for (const id of Object.keys(nearest)) {
    const { away } = aroundSun(bodies, id);
    if (away < nearest[id]) {
      nearest[id] = away;
      tailAt[id] = describe(warmPlanets([bodies[0], bodies.find((item) => item.id === id)], 1)[1].object).progress;
    }
  }
});
check("both comets pass the Sun at the published distance", Math.abs(nearest["67P"] - 1.243) < 0.02 && Math.abs(nearest["3I/ATLAS"] - 1.356) < 0.01, `${nearest["67P"].toFixed(3)} and ${nearest["3I/ATLAS"].toFixed(3)} AU`);
const asleep = describe(warmPlanets([comets.bodies[0], { ...comets.bodies.at(-1), position: { x: 6, y: 0 } }], 1)[1].object);
check("tails grow near the Sun and are gone at 6 AU", Object.values(tailAt).every((value) => value > 0.6) && asleep.progress === 0, `${asleep.temperature.toFixed(0)} K at 6 AU`);
const pointing = tailOf(lampsOf([comets.bodies[0]]), { position: { x: 2, y: 0 }, velocity: { x: 0, y: 1 } });
check("tails point away from the Sun and dust lags behind", pointing.away.x > 0.99 && pointing.lean < 0, `lean ${pointing.lean.toFixed(2)}`);
check("no star, no light", placeOf(lightAt([], 1, { x: 0, y: 0 })) === "dark");

// Nebulae against published sizes and speeds. The size of the Crab and the speed of the Ring are inputs;
// the speed of the Crab and the size of the Ring are results.
const crabSpeed = speedKmS("crab", NEBULAE.crab.today);
check("Crab: its edge moves at 1,000 to 2,000 km/s today", crabSpeed > 1000 && crabSpeed < 2000, crabSpeed.toFixed(0));
const meet = 2026 - NEBULAE.crab.radius(NEBULAE.crab.today) * 299792.458 / crabSpeed;
check("Crab: threads traced back meet in about 1105", Math.abs(meet - 1105) < 2, meet.toFixed(0));
const ringLength = 2 * NEBULAE.ring.radius(NEBULAE.ring.today);
check("Ring: about one light-year long today", ringLength > 0.8 && ringLength < 2, ringLength.toFixed(2));
check("nebulae grow all the time, the Pillars shrink, and all have a story", Object.entries(NEBULAE).every(([kind, { end, radius, shrinks }]) =>
  Array.from({ length: 100 }, (_, i) => i / 99 * end).every((years) => storyAt(kind, years) && (shrinks ? radius(years) > radius(years + 1) || years + 1 > end : radius(years + 1) > radius(years)))));
// Size and speed of these two are inputs, their ages are results.
check("Orion: 13 km/s today, and the wind needs 80,000 to 100,000 years", Math.abs(speedKmS("orion", NEBULAE.orion.today) - 13) < 0.01 && NEBULAE.orion.today > 8e4 && NEBULAE.orion.today < 1e5, NEBULAE.orion.today.toFixed(0));
check("Tarantula: its age fits the 1.5 (+0.3, -0.7) million years of its cluster", Math.abs(speedKmS("tarantula", NEBULAE.tarantula.today) - 50) < 0.01 && NEBULAE.tarantula.today > 0.8e6 && NEBULAE.tarantula.today < 1.8e6, `${(NEBULAE.tarantula.today / 1e6).toFixed(2)} million years`);
check("Pillars: gone in about 3 million years", Math.abs(NEBULAE.pillars.end / 3e6 - 1) < 0.1 && NEBULAE.pillars.radius(NEBULAE.pillars.end) === 0, (NEBULAE.pillars.end / 1e6).toFixed(2));
const drawn = Object.entries(NEBULAE).flatMap(([kind, { radius, end, shrinks }]) => [0, 0.1, 0.4, 0.8, 1].map((part) => {
  const { unit, light, left } = sizeOf(kind, part * end, 30);
  const true_ = shrinks ? unit * left : unit; // pillars sink in front of a sky that stays
  return Math.abs(true_ - 30 * radius(part * end)) < 1e-9 && light >= 0 && light <= 1.2 && left >= 0 && left <= 1;
}));
check("with Beauty on, every nebula is as large as its formula says, at any age", Object.keys(NEBULAE).join() === Object.keys(REACH).toSorted((a, b) => Object.keys(NEBULAE).indexOf(a) - Object.keys(NEBULAE).indexOf(b)).join() && drawn.every(Boolean));
check("living stars in a nebula stay as they are", ageCenter(scene("orion").bodies, 1e5) === scene("orion").bodies);
const aged = ageCenter(scene("crab").bodies, 972)[0];
check("the Crab pulsar is as old as its cloud", /97\d years old|970 years old/.test(describe(aged.object).ageText), describe(aged.object).ageText);

const core = describe(ageCenter(scene("ring").bodies, 6000)[0].object);
check("the core of the Ring is hotter than 100,000 K at 6,000 years", core.temperature > 1e5, `${core.temperature.toFixed(0)} K, ${core.ageText}`);

const doomed = scene("supernova");
const wrecked = run(setObject(doomed.bodies, doomed.life[0], createObject("star", { mass: 12, life: 0.9 })), 8000);
check("supernova: the star starts whole and all planets leave after it", describe(doomed.bodies[0].object).mass > 10
  && wrecked.slice(1).every((item) => distance(item, wrecked[0]) > 6), wrecked.slice(1).map((item) => distance(item, wrecked[0]).toFixed(0)).join());

const star = { id: "star", mass: 1, position: { x: 0.2, y: -0.1 }, velocity: { x: 0.3, y: 0 } };
const spread = (pair) => {
  const radius = distance(pair[0], pair[1]);
  let widest = 0;
  run(pair, 5000, (bodies) => { widest = Math.max(widest, Math.abs(distance(bodies[0], bodies[1]) - radius)); });
  return widest;
};
const placed = addBody([star], 0.03, { x: 0.9, y: -0.1 });
check("a tapped body gets a circular orbit around a moving star", spread(placed) < 1e-4, spread(placed).toExponential(2));

const before = JSON.stringify(placed);
const moved = moveBody(placed, "added-1", { x: 0.2, y: 1.1 });
check("a dragged planet lands where it was dropped", moved[1].position.x === 0.2 && moved[1].position.y === 1.1);
check("a dragged planet gets a circular orbit there", spread(moved) < 1e-4, spread(moved).toExponential(2));
check("dragging leaves the other bodies and the input unchanged", moved[0] === star && JSON.stringify(placed) === before);

const dragged = moveBody(placed, "star", { x: 0, y: 0.5 });
check("a dragged star keeps its velocity", dragged[0].position.y === 0.5 && dragged[0].velocity === star.velocity);

const lone = addBody([], 1, { x: 0, y: 0 });
check("a first body starts at rest", lone[0].velocity.x === 0 && lone[0].velocity.y === 0);
check("a thrown body keeps the given velocity", addBody([star], 1, { x: 1, y: 1 }, { x: 0.5, y: -2 })[1].velocity.y === -2);
const three = addBody(addBody(placed, 1, { x: 3, y: 3 }), 1, { x: -3, y: 3 });
const refilled = addBody(removeBody(three, "added-2"), 1, { x: 5, y: 5 });
check("body ids stay unique after a delete", new Set(refilled.map((item) => item.id)).size === 4);

for (const text of ["", "1,2,3", "1,0,0,0,x", "-1,0,0,0,0", "1,0,0,0,1e9", "1,,0,0,0", Array(MAX_BODIES + 1).fill("1,0,0,0,0").join(";")]) {
  check(`rejects bad link "${text.slice(0, 12)}"`, decodeBodies(text) === null);
}

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
