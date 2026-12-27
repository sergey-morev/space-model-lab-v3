// Headless check of the world of Neptune: Triton and Proteus against positions computed by NASA, in opposite directions, its pull and its drawing.
// Run: node src/dev/neptune-check.js. jupiter-check.js and saturn-check.js hold what is common to such planets.
import { KINDS, createObject, describe } from "../objects/catalog.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { NEPTUNE_SHADER, NEPTUNE_THREADS, NEPTUNE_WIDE } from "../render/neptune-look.js";
import { limitOf, stepBreakup } from "../simulation/breakup.js";
import { radiusOnMap } from "../simulation/contact.js";
import { addBody, copyBody, moveBody, spinAround } from "../simulation/edit.js";
import { tipDown } from "../simulation/lay-flat.js";
import { extraEnergyOf, moveBodies } from "../simulation/mover.js";
import { kmOf, rhythmOf } from "../simulation/rings.js";
import { roundOrbits } from "../simulation/round.js";
import { tidesFor } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { createAppState } from "../state.js";
import { DEGREES, check, comparing, drawnOn, from, named, told, turn, turnsOf, worldOf } from "./shared/moons.js";

const NAMES = ["Proteus", "Triton"];
// NASA JPL Horizons, ephemeris NEP098: day after 1 January 2000, noon; for each moon its direction in degrees and its distance in km.
// For Triton along its own tilted orbit: from the equator of Neptune to where it crosses it, and on from there. The start is not among them.
const NASA = [
  [1, [[-125.161, 117693], [58.004, 354726]]],
  [10, [[-118.275, 117687], [-133.289, 354785]]],
  [100, [[-49.376, 117632], [113.549, 354715]]],
  [365, [[-6.478, 117612], [80.366, 354717]]],
  [730, [[73.021, 117588], [41.459, 354736]]]
];

const world = worldOf("neptune-moons");
const { map, start, usual, days, KM } = world;
const seen = (bodies, name) => from(named(bodies, "Neptune"), named(bodies, name), KM);
const against = comparing(world, NAMES, NASA, seen);
const compare = (rules, until) => against(rules, until).worst;

for (const { id, name } of SOLVERS) {
  const worst = compare({ ...map, solver: id }, 730);
  check(`${name}: both moons are where NASA has them, for two years`, worst.every(({ angle }) => angle < 1.5) && worst[1].angle < 0.5 && worst.every(({ km }) => km < 1e-3), `degrees ${told(NAMES, worst)}`);
}
{
  const ball = compare({ ...map, flat: null }, 730);
  check("around a round Neptune Proteus would be about 110 degrees off after two years", Math.abs(ball[0].angle - 111) < 1.5, told(NAMES, ball));
  const equal = compare({ ...map, solver: "precise", flat: { neptune: { ...map.flat.neptune, weak: {} } } }, 730)[1].angle;
  const own = compare({ ...map, solver: "precise" }, 730)[1].angle;
  check("Triton is closer to NASA when the tilt of its orbit is counted", own < equal / 2, `${own.toFixed(2)} against ${equal.toFixed(2)}`);
}
{
  // The tilted orbit, tipped down: distance, speed and the speed away from Neptune stay, the third number goes.
  const tilted = [3, -4, 12, 0.3, 0.5, -0.2];
  const down = tipDown(tilted);
  const of = ([x, y, z, u, v, w]) => [Math.hypot(x, y, z), Math.hypot(u, v, w), x * u + y * v + z * w];
  const wayOf = ([x, y, , u, v]) => Math.sign(x * v - y * u);
  check("tipping an orbit down keeps distance, speed, their angle and the direction", of(down).every((value, i) => Math.abs(value - of(tilted)[i]) < 1e-12) && down[2] === 0 && down[5] === 0 && wayOf(down) === wayOf(tilted));
  const equator = [3, -4, 1e-9, 0.3, 0.5, 0];
  check("an orbit in the equator is left as it is", tipDown(equator).every((value, i) => Math.abs(value - equator[i]) < 1e-8));
  const { triton } = map.flat.neptune.weak;
  check("the bulge pulls Triton with 77 percent of its strength, by the formula for its tilt", Math.abs(triton - (3 * Math.cos(156.83 / DEGREES) ** 2 - 1) / 2) < 1e-12 && Math.abs(triton - 0.768) < 1e-3 && !map.flat.neptune.weak.proteus, triton.toFixed(4));
}
{
  // Directions, on the map of its own and after the visitor has changed something.
  const later = moveBodies(start, usual, map);
  const ways = (bodies) => NAMES.map((name) => seen(bodies, name).sense).join();
  check("Proteus goes with the turning of Neptune, Triton against it", ways(start) === "1,-1" && ways(later) === "1,-1" && turn(seen(later, "Triton").angle - seen(start, "Triton").angle) < 0 && describe(named(start, "neptune").object).turn > 0);
  const [neptune, triton, proteus] = ["neptune", "triton", "proteus"].map((name) => named(start, name));
  const put = { x: neptune.position.x + 1.5, y: neptune.position.y + 3 };
  check("dragged somewhere else, both keep their direction", ways(moveBody(start, triton.id, put)) === "1,-1" && ways(moveBody(start, proteus.id, put)) === "1,-1" && ways(moveBody(moveBody(start, triton.id, put), triton.id, { x: put.y, y: -put.x })) === "1,-1");
  check("Round orbits keeps both directions, also twice", ways(roundOrbits(start).bodies) === "1,-1" && ways(roundOrbits(roundOrbits(start).bodies).bodies) === "1,-1");
  const twin = copyBody({ bodies: start }, triton.id, 0.1).bodies;
  const added = addBody(start, createObject("rocky", { mass: 1e-9 }), put);
  check("a copy of Triton goes backwards too, a new moon goes with Neptune", spinAround(neptune, twin.at(-1)) < 0 && spinAround(neptune, added.at(-1)) > 0);
  const [once, around] = [turnsOf(neptune, 16.1 / 24), turnsOf(triton, 5.876854)];
  check("Neptune turns once in 16.1 hours, Triton once while it goes around once, and backwards", Math.abs(once - 1) < 1e-3 && Math.abs(around + 1) < 1e-3, `${once.toFixed(4)}, ${around.toFixed(4)}`);
}
{
  // The pull against the formula of the first two terms above the equator, and its energy, for a moon near the equator and for Triton.
  const { j2, j4, wide, weak } = map.flat.neptune;
  for (const [name, part] of [["proteus", 1], ["triton", weak.triton]]) {
    const [planet, moon] = [named(start, "neptune"), named(start, name)];
    const at = (x) => [{ ...planet, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }, { ...moon, position: { x, y: 0 }, velocity: { x: 0, y: 0 } }];
    const pull = (x, flat) => moveBodies(at(x), 1e-7, { ...map, solver: "precise", flat })[1].velocity.x;
    const wrong = [1.01, 2, 5].filter((times) => !(Math.abs((pull(times * wide, map.flat) / pull(times * wide, null) - 1) / (part * (1.5 * j2 / times ** 2 - 15 / 8 * j4 / times ** 4)) - 1) < 1e-3));
    const [x, dx] = [1.5 * wide, 1e-4 * wide];
    const slope = -(extraEnergyOf(at(x + dx), map) - extraEnergyOf(at(x - dx), map)) / (2 * dx);
    const real = slope / (-planet.mass * moon.mass / x ** 2 * part * (1.5 * j2 / 2.25 - 15 / 8 * j4 / 1.5 ** 4));
    check(`${name}: the extra pull follows the published numbers, and its energy belongs to it`, !wrong.length && j2 === 0.00340843 && j4 === -0.0000334 && Math.abs(wide * KM - 25225) < 1e-6 && Math.abs(real - 1) < 1e-6, wrong.join());
  }
}
{
  // GM in km3/s2 and radius in km, NASA JPL.
  const JPL = { proteus: [2.58342, 208], triton: [1428.49546, 1352.6] };
  const off = Object.entries(JPL).filter(([id, [gm, km]]) => Math.abs(SOLAR_SYSTEM[id].earths * 398600.4418 / gm - 1) > 1e-4 || SOLAR_SYSTEM[id].km !== km || Math.abs(radiusOnMap(named(start, id), map.au) * KM / km - 1) > 1e-4 || Math.abs(named(start, id).mass / KINDS.rocky.unit.mass / SOLAR_SYSTEM[id].earths - 1) > 1e-6);
  check("both moons have their published size and mass", !off.length, off.map(([id]) => id).join());
}

// Where Triton is torn apart: among the rings, and dragged there it is.
{
  const [neptune, triton] = ["neptune", "triton"].map((name) => named(start, name));
  const limit = limitOf(neptune, triton, map.au);
  const state = createAppState();
  Object.assign(state.simulation, map, { bodies: start });
  state.simulation.tides = tidesFor(state.simulation, false);
  state.simulation.bodies = moveBody(start, triton.id, { x: neptune.position.x + 0.9 * limit, y: neptune.position.y });
  stepBreakup(state.simulation, usual);
  check("Triton is torn apart at about 56,000 km, inside of the outermost ring", Math.abs(kmOf(limit, map.au) - 56070) < 100 && kmOf(limit, map.au) < NEPTUNE_THREADS.at(-1).at && !named(state.simulation.bodies, "triton") && state.simulation.tides.stones.length > 0, kmOf(limit, map.au).toFixed(0));
}

// The rings. NASA NSSDCA, Neptunian Rings Fact Sheet: radius and width in km. The sheet gives the inner edge of Lassell, and its width up to Arago.
{
  const SHEET = { Galle: [41900, 2000], "Le Verrier": [53200, 100], Lassell: [53200 + 4000 / 2, 4000], Arago: [57200, 100], Adams: [62933, 15] };
  check("five rings have their published place and width", NEPTUNE_THREADS.length === 5 && NEPTUNE_THREADS.every(({ name, at, wide }) => SHEET[name]?.join() === [at, wide].join()));
  check("the shader has the same numbers", NEPTUNE_THREADS.every(({ at, wide }) => NEPTUNE_SHADER.includes(`vec4(${(at / 1e5).toFixed(6)}, ${(wide / 2e5).toFixed(6)},`)) && NEPTUNE_SHADER.includes(NEPTUNE_WIDE.toFixed(6)) && Math.abs(NEPTUNE_WIDE - 24764 / 24622) < 1e-12);

  // What the plain drawing puts on the map.
  const drawn = (zoom, dots = 1, select = null, bodies = start) => {
    const { arcs, words } = drawnOn(map, bodies, zoom, { dots, selected: select && named(start, select).id });
    const km = KM / zoom; // of one pixel
    return { arcs: arcs.map((arc) => ({ ...arc, km: arc.r * km })), words, find: (at) => arcs.find(({ r, seen }) => seen && Math.abs(r * km - at) < 60) };
  };
  const bad = [120, 600, 4000].flatMap((zoom) => { const { find, arcs } = drawn(zoom); return [...NEPTUNE_THREADS.filter(({ at }) => !find(at)).map(({ name }) => `${zoom}: ${name}`), arcs.some(({ km }) => Math.abs(km - 24764) < 60) ? "" : `${zoom}: planet`]; }).filter(Boolean);
  check("the plain drawing puts every ring at its place on the map, at any zoom, and the planet inside", !bad.length, bad.join(", "));
  const [near, far, fine] = [drawn(300), drawn(27), drawn(300, 2)];
  check("a narrow ring is one thin line on every screen, a broad one has its width", Math.abs(near.find(62933).wide - 1.1) < 1e-9 && Math.abs(fine.find(62933).wide - 2.2) < 1e-9 && Math.abs(near.find(55200).wide / (4000 / KM * 300) - 1) < 1e-3);
  check("Adams is the clearest ring, those of dust are hardly there, and from afar the narrow ones fade", NEPTUNE_THREADS.every(({ at, name }) => name === "Adams" || near.find(at).seen < near.find(62933).seen) && near.find(55200).seen <= 0.1 && near.find(41900).seen <= 0.1 && far.find(62933).seen < 0.3 * near.find(62933).seen);
  const names = NEPTUNE_THREADS.map(({ name }) => name);
  const apart = [60, 100, 140, 200, 300, 600].filter((zoom) => { const at = drawn(zoom).words.filter(([text]) => names.includes(text)).map(([, , y]) => y).sort((a, b) => a - b); return at.some((y, i) => i && y - at[i - 1] < 12); });
  check("the names of the rings never lie on each other, and close up all five are there", !apart.length && names.every((name) => drawn(600).words.some(([text]) => text === name)) && !far.words.some(([text]) => names.includes(text)), apart.join());
  check("Neptune has no rhythm of rings, that is for Saturn", rhythmOf({ ...map, bodies: start }) === null);
  check("on other maps Neptune keeps its plain face", named(getScene("solar-system").bodies, "neptune").glyph === "ice");
}
