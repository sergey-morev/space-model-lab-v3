// Headless check of the drawn moons, of sizes in proportion and of the asteroid switch. Run: node src/dev/moons-check.js
import { PALETTE, createObject } from "../objects/catalog.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { placeMoons } from "../render/moons-view.js";
import { relativeRadius, trueRadius, yardstickOf } from "../render/proportions.js";
import { addBody } from "../simulation/edit.js";
import { SLOWEST, stepsPerTick } from "../simulation/clock.js";
import { FASTEST_TURN, LEVELS, MOONS, angleOf, distanceKm, hasMoons, laterMoons, moonDays, moonsOf } from "../simulation/moons.js";
import { EXCEPTIONS, prepare, rocksFor, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const object = (id) => PALETTE.find((item) => item.id === id).object;
const scene = getScene("solar-system");
const bodies = prepare(scene.bodies, rulesOf(scene));
const body = (name) => bodies.find((item) => item.object.named === name);
const planets = Object.keys(MOONS);

// Distances are not typed in: they follow from the periods and the masses of the planets. Published ones, in km.
const PUBLISHED = [["earth", "Moon", 384400], ["mars", "Phobos", 9378], ["mars", "Deimos", 23459], ["uranus", "Miranda", 129390], ["uranus", "Ariel", 191020], ["uranus", "Umbriel", 266000], ["uranus", "Titania", 436300], ["uranus", "Oberon", 583500]];
const off = PUBLISHED.map(([planet, name, km]) => Math.abs(distanceKm(planet, MOONS[planet].large.find(([id]) => id === name.toLowerCase())[2]) / km - 1));
check("distances from the periods match eight published ones", Math.max(...off) < 0.01, `worst ${(100 * Math.max(...off)).toFixed(2)}%`);

check("all levels have the right number of moons", planets.every((planet) => moonsOf(body(planet), bodies, "all").length === MOONS[planet].known && moonsOf(body(planet), bodies, "large").length === MOONS[planet].large.length && !moonsOf(body(planet), bodies, "off").length),
  `${planets.reduce((sum, planet) => sum + MOONS[planet].known, 0)} known`);
check("large moons run inside the swarm of small ones", planets.every((planet) => {
  const list = moonsOf(body(planet), bodies, "all");
  return Math.max(...list.filter(({ name }) => name).map(({ far }) => far)) < Math.min(Infinity, ...list.filter(({ name }) => !name).map(({ far }) => far));
}));
const [io, europa, ganymede] = moonsOf(body("jupiter"), bodies, "large");
const line = (clock) => angleOf(io, clock) - 3 * angleOf(europa, clock) + 2 * angleOf(ganymede, clock);
check("Io, Europa and Ganymede keep their rhythm", [0, 5, 10].every((clock) => Math.cos(line(clock)) < -0.95));
check("Triton moves against the planets", moonsOf(body("neptune"), bodies, "large")[0].days < 0);

// A moon that is there as a real body is found by its id. Its name is only shown, and may be written in another language.
const ids = planets.flatMap((planet) => moonsOf(body(planet), bodies, "large").map(({ id }) => id));
const twice = planets.flatMap((planet) => moonsOf(body(planet), bodies, "large").filter(({ id }) => {
  const host = body(planet);
  const real = { id: "x", name: "a name nobody knows", object: { named: id }, position: { ...host.position }, mass: 1e-12 };
  return moonsOf(host, [...bodies, real], "large").some((moon) => moon.id === id);
}).map(({ id }) => id));
check("every named moon has an id of its own, and is not drawn twice when it is there as a real body", new Set(ids).size === ids.length && ids.every(Boolean) && !twice.length, twice.join(", ") || `${ids.length} moons`);
const moonsWith = (place) => {
  const all = addBody(bodies, object("moon"), place);
  return moonsOf(all.find((item) => item.object.named === "earth"), all, "large").length;
};
const { x: earthX, y: earthY } = body("earth").position;
check("a moon that circles its planet as a real body is not drawn twice", moonsWith({ x: earthX + 0.0005, y: earthY }) === 0);
check("the Moon put somewhere else on the map does not take away the Moon of the Earth", moonsWith({ x: 3, y: 3 }) === 1 && moonsWith({ x: earthX + 0.05, y: earthY }) === 1);
check("moons keep the clock of the map when it is slow, and their own when it is fast", planets.every((planet) => moonDays(planet, 3, 1e-3) === 3e-3 && moonDays(planet, 3, 400) < 1200));
const turn = (planet, speed) => Math.min(...MOONS[planet].large.map(([, , days]) => Math.abs(days))) / moonDays(planet, 1, 400, stepsPerTick(speed)); // seconds
check("moons can be seen to move at every planet: the fastest needs 3.5 seconds at 10, 50 at 1, and longer below", planets.every((planet) => Math.abs(turn(planet, 10) - FASTEST_TURN) < 1e-9 && Math.abs(turn(planet, 1) - 49.5) < 1 && turn(planet, SLOWEST) > 4 * turn(planet, 1)),
  `${[10, 1, SLOWEST].map((speed) => turn("earth", speed).toFixed(1)).join(", ")} s for the Moon`);
const later = laterMoons(laterMoons(null, 2, 400), 1, 400);
check("every planet has a clock of its own, and it goes on", planets.every((planet) => Math.abs(later[planet] - moonDays(planet, 3, 400)) < 1e-12) && later.earth > 10 * later.jupiter);

const planet = { x: 0, y: 0, r: 8, reach: 1 };
const options = { clock: 0, ratio: 1 };
const { dots } = placeMoons(moonsOf(body("jupiter"), bodies, "large"), planet, { ...options, room: 100 });
check("drawn moons keep their order outside the planet", dots.every(({ away }, i) => away > (i ? dots[i - 1].away : planet.r)));
check("drawn moons keep to their room, and none is drawn where there is no room", LEVELS.slice(1).every((level) => [12, 20, 40, 80, 300].every((room) => placeMoons(moonsOf(body("jupiter"), bodies, level), planet, { ...options, room }).dots.every(({ away }) => away <= room + 1e-9)))
  && !placeMoons(moonsOf(body("jupiter"), bodies, "large"), planet, { ...options, room: 10 }).dots.length);
check("a moon is drawn smaller than its planet", planets.every((name) => placeMoons(moonsOf(body(name), bodies, "all"), planet, { ...options, room: 500 }).dots.every(({ r }) => r < planet.r)));

// Sizes in proportion.
const yardstick = yardstickOf(bodies);
const drawn = (item) => relativeRadius(item, yardstick, 60);
const sorted = bodies.filter((item) => item.object.kind !== "comet").sort((a, b) => trueRadius(a) - trueRadius(b));
check("sizes in proportion keep the order of all bodies", sorted.every((item, i) => !i || drawn(item) >= drawn(sorted[i - 1])), sorted.map((item) => `${item.name} ${drawn(item).toFixed(1)}`).join(", "));
const [sun, earth] = [body("the-sun"), body("earth")];
check("a thousand times wider is drawn ten times wider", Math.abs((drawn(sun) / drawn(earth)) ** 3 / (trueRadius(sun) / trueRadius(earth)) - 1) < 1e-9, `the Sun is ${(SOLAR_SYSTEM["the-sun"].suns * trueRadius(sun) / trueRadius(earth)).toFixed(0)} Earths wide, drawn ${(drawn(sun) / drawn(earth)).toFixed(1)}`);
const widths = Array.from({ length: 40 }, (_, i) => drawn({ object: createObject("star", { mass: 1, own: { radius: 0.05 * 1.3 ** i } }) }));
check("a swelling star grows on the map all the way, and does not cover it", widths.every((width, i) => !i || width > widths[i - 1]) && widths.at(-1) < 60, `${widths[0].toFixed(1)} to ${widths.at(-1).toFixed(1)} pixels`);
check("an empty map is measured by the Sun", yardstickOf([]) === 1 && Math.abs(relativeRadius(sun, yardstickOf([]), 60) - drawn(sun)) < 0.01);
check("every object can be drawn in proportion", PALETTE.filter(({ object: { kind } }) => !["galaxy", "halo"].includes(kind)).every(({ object: item }) => drawn({ object: item, visualRadius: 5 }) > 0));

// The switches in every scene.
const open = SCENES.filter((item) => !EXCEPTIONS.moons(item));
check("planets of the Sun have moons in every scene without a reason against it", open.every((item) => hasMoons(prepare(addBody(item.bodies, object("jupiter"), { x: 50, y: 0 }), rulesOf(item)))), `${open.length} of ${SCENES.length}`);
const rocky = SCENES.filter((item) => !EXCEPTIONS.rocks(item));
check("the asteroid switch works in every scene that has them", rocky.length > 2 && rocky.every((item) => {
  const simulation = { ...rulesOf(item) };
  simulation.bodies = prepare(item.bodies, simulation);
  const count = (many) => rocksFor({ ...simulation, many })?.points.length ?? 0;
  return count(0) === 0 && count(1) > 0 && count(5) === 5 * count(1);
}), rocky.map((item) => item.id).join(", "));
const simulation = { ...rulesOf(scene) };
simulation.bodies = addBody(bodies, object("black-hole"), { x: 5, y: 3 });
const around = rocksFor(simulation).points.filter(({ x, y }) => Math.hypot(x - simulation.bodies[0].position.x, y - simulation.bodies[0].position.y) < 1.3).length;
check("asteroids switched on next to a black hole still circle the Sun", around === simulation.rocky.belt, `${around} of ${simulation.rocky.belt}`);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
