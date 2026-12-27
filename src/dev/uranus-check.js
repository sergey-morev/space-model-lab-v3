// Headless check of the world of Uranus: its moons against positions computed by NASA, clockwise as in nature, its pull and its drawing.
// Run: node src/dev/uranus-check.js. jupiter-check.js and saturn-check.js hold what is common to such planets.
import { APP_CONFIG } from "../config.js";
import { KINDS, createObject, describe } from "../objects/catalog.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { createRenderer } from "../render/renderer.js";
import { createSpin } from "../render/spin.js";
import { THREADS, URANUS_SHADER, WIDE } from "../render/uranus-look.js";
import { limitOf, stepBreakup } from "../simulation/breakup.js";
import { radiusOnMap } from "../simulation/contact.js";
import { addBody, moveBody } from "../simulation/edit.js";
import { extraEnergyOf, moveBodies } from "../simulation/mover.js";
import { MOONS } from "../simulation/moons.js";
import { paceOf } from "../simulation/pace.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { kmOf, rhythmOf } from "../simulation/rings.js";
import { roundOrbits } from "../simulation/round.js";
import { prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { createAppState } from "../state.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};

const NAMES = ["Miranda", "Ariel", "Umbriel", "Titania", "Oberon"];
// NASA JPL Horizons, ephemeris URA184: day after 1 January 2000, noon; for each moon its direction in degrees along the
// equator of Uranus and its distance in km. The start of the scene is not among them.
const NASA = [
  [1, [[-42.234, 129700], [-165.886, 190810], [-158.074, 264884], [-143.202, 436744], [160.666, 583712]]],
  [10, [[-174.599, 129880], [-11.674, 191159], [139.675, 265504], [-155.192, 436695], [-80.064, 582888]]],
  [100, [[-56.833, 129706], [93.128, 190715], [-117.852, 265221], [83.439, 437139], [33.463, 582793]]],
  [365, [[129.427, 129943], [41.693, 190898], [-98.012, 265568], [-74.844, 435338], [147.679, 584035]]],
  [730, [[46.772, 130009], [106.830, 190651], [-125.259, 265409], [-48.203, 435571], [107.644, 583985]]]
];

const scene = getScene("uranus-moons");
const map = { ...rulesOf(scene), solver: "newton" };
const start = prepare(scene.bodies, map);
const usual = APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick);
const days = daysPerUnit(map.au);
const KM = 1.495978707e8 * map.au;
const DEGREES = 180 / Math.PI;
const turn = (angle) => ((angle % 360) + 540) % 360 - 180;
const named = (bodies, name) => bodies.find((body) => body.object?.named === name.toLowerCase());
const seen = (bodies, name) => {
  const [uranus, moon] = ["Uranus", name].map((id) => named(bodies, id));
  const [x, y, vx, vy] = ["position", "velocity"].flatMap((key) => ["x", "y"].map((axis) => moon[key][axis] - uranus[key][axis]));
  return { angle: Math.atan2(y, x) * DEGREES, km: Math.hypot(x, y) * KM, sense: Math.sign(x * vy - y * vx) };
};

// How far each moon is from its real place, at worst, up to the given day. Steps as on the page for the simple way, longer ones for the exact two.
function compare(rules, until) {
  let [bodies, day] = [start, 0];
  const worst = NAMES.map(() => ({ angle: 0, km: 0 }));
  for (const [next, places] of NASA.filter(([at]) => at <= until)) {
    const count = Math.ceil((next - day) / days / usual / (rules.solver === "newton" ? 1 : 8));
    for (let i = 0; i < count; i += 1) bodies = moveBodies(bodies, (next - day) / days / count, rules);
    day = next;
    places.forEach(([angle, km], i) => {
      const now = seen(bodies, NAMES[i]);
      worst[i] = { angle: Math.max(worst[i].angle, Math.abs(turn(now.angle - angle))), km: Math.max(worst[i].km, Math.abs(now.km / km - 1)) };
    });
  }
  return worst;
}
const told = (worst) => worst.map(({ angle, km }, i) => `${NAMES[i]} ${angle.toFixed(2)} (${(100 * km).toFixed(2)}%)`).join(", ");
for (const { id, name } of SOLVERS) {
  const worst = compare({ ...map, solver: id }, 730);
  check(`${name}: the five moons are where NASA has them, for two years`, worst.every(({ angle }, i) => angle < (i ? 0.5 : 1.5)) && worst.every(({ km }) => km < 2e-3), `degrees ${told(worst)}`);
}
{
  const ball = compare({ ...map, flat: null }, 730)[0].angle;
  check("around a round Uranus Miranda would be about 75 degrees off after two years", Math.abs(ball - 75.5) < 1, ball.toFixed(1));
  // Where Miranda ends with and without the second term.
  const end = (uranus) => { let bodies = start; const count = Math.ceil(365 / days / usual / 8); for (let i = 0; i < count; i += 1) bodies = moveBodies(bodies, 365 / days / count, { ...map, solver: "precise", flat: { uranus } }); return seen(bodies, "Miranda").angle; };
  const moved = turn(end({ ...map.flat.uranus, j4: 0 }) - end(map.flat.uranus));
  check("the second term counts, and moves it by less than a tenth of a degree in a year", moved > 0.01 && moved < 0.1, moved.toFixed(3));
}
{
  // The direction is the one of NASA from the first day on, and the planet turns the same way under its moons.
  const later = moveBodies(start, usual, map);
  check("planet and moons go clockwise, seen from the north side of the Solar System", NAMES.every((name) => seen(start, name).sense === -1 && turn(seen(later, name).angle - seen(start, name).angle) < 0) && describe(named(start, "uranus").object).turn < 0);
  const put = { x: named(start, "uranus").position.x + 3.2, y: named(start, "uranus").position.y + 1 };
  const senseOf = (bodies, { position, velocity }) => { const { position: p, velocity: v } = named(bodies, "uranus"); return Math.sign((position.x - p.x) * (velocity.y - v.y) - (position.y - p.y) * (velocity.x - v.x)); };
  const dragged = moveBody(start, named(start, "ariel").id, put);
  const added = addBody(start, createObject("rocky", { mass: 1e-6 }), put);
  const round = roundOrbits(start).bodies;
  const large = getScene("solar-system").bodies;
  check("a moon dragged or added here, and Round orbits, go clockwise too; around the Sun nothing changes", senseOf(dragged, named(dragged, "ariel")) === -1 && senseOf(added, added.at(-1)) === -1 && NAMES.every((name) => seen(round, name).sense === -1)
    && (() => { const all = addBody(large, createObject("rocky", { mass: 1e-6 }), { x: 3, y: 0 }); const [sun, last] = [all[0], all.at(-1)]; return (last.position.x - sun.position.x) * (last.velocity.y - sun.velocity.y) - (last.position.y - sun.position.y) * (last.velocity.x - sun.velocity.x) > 0; })());
  const spin = createSpin();
  const uranus = named(start, "uranus");
  const moon = named(start, "miranda");
  const turned = (body, length) => { let [sum, before] = [0, spin([body], 0, 0)(body)]; for (let i = 1; i <= 1200; i += 1) { const now = spin([body], i / 60, length * i / 1200)(body); sum += (((now - before) / (2 * Math.PI) + 1.5) % 1 + 1) % 1 - 0.5; before = now; } return sum; };
  const [once, around] = [turned(uranus, 17.24 / 24), turned(moon, 1.413479)];
  check("Uranus turns once in 17.24 hours, Miranda once while it goes around once, both clockwise", Math.abs(once + 1) < 1e-3 && Math.abs(around + 1) < 1e-3, `${once.toFixed(4)}, ${around.toFixed(4)}`);
}
{
  // The pull against the formula of the first two terms above the equator, and its energy.
  const { j2, j4, wide } = map.flat.uranus;
  const at = (x) => [{ ...start[0], position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }, { ...start[1], position: { x, y: 0 }, velocity: { x: 0, y: 0 } }];
  const pull = (x, flat) => moveBodies(at(x), 1e-7, { ...map, solver: "precise", flat })[1].velocity.x;
  const wrong = [1.01, 2, 5].filter((times) => !(Math.abs((pull(times * wide, map.flat) / pull(times * wide, null) - 1) / (1.5 * j2 / times ** 2 - 15 / 8 * j4 / times ** 4) - 1) < 1e-3));
  check("the extra pull follows the published numbers", !wrong.length && j2 === 0.003509291 && j4 === -0.000035522 && Math.abs(wide * KM - 25559) < 1e-6, wrong.join());
  const [x, dx] = [1.5 * wide, 1e-4 * wide];
  const slope = -(extraEnergyOf(at(x + dx), map) - extraEnergyOf(at(x - dx), map)) / (2 * dx);
  check("its energy belongs to the same pull", Math.abs(slope / (-start[0].mass * start[1].mass / x ** 2 * (1.5 * j2 / 2.25 - 15 / 8 * j4 / 1.5 ** 4)) - 1) < 1e-6);
}
{
  const kept = start.slice(1).filter((body) => {
    const { km, earths } = SOLAR_SYSTEM[body.object.named];
    return Math.abs(radiusOnMap(body, map.au) * KM / km - 1) < 1e-4 && Math.abs(body.mass / KINDS.rocky.unit.mass / earths - 1) < 1e-6;
  });
  // GM in km3/s2 and radius in km, NASA JPL.
  const JPL = { miranda: [4.3, 235.8], ariel: [83.5, 578.9], umbriel: [85.1, 584.7], titania: [226.9, 788.9], oberon: [205.3, 761.4] };
  const off = Object.entries(JPL).filter(([id, [gm, km]]) => Math.abs(SOLAR_SYSTEM[id].earths * 398600.4418 / gm - 1) > 1e-4 || SOLAR_SYSTEM[id].km !== km);
  check("every moon has its published size and mass", kept.length === 5 && !off.length, off.map(([id]) => id).join());
}

// Where Miranda is torn apart: outside of all main rings, and dragged there it is.
{
  const [uranus, miranda] = ["uranus", "miranda"].map((name) => named(start, name));
  const limit = limitOf(uranus, miranda, map.au);
  const state = createAppState();
  Object.assign(state.simulation, map, { bodies: start });
  state.simulation.tides = tidesFor(state.simulation, false);
  state.simulation.bodies = start.map((body) => (body === miranda ? { ...body, position: { x: uranus.position.x + 0.9 * limit, y: uranus.position.y }, velocity: { x: uranus.velocity.x, y: uranus.velocity.y - Math.sqrt(uranus.mass / (0.9 * limit)) } } : body));
  stepBreakup(state.simulation, usual);
  check("Miranda is torn apart at about 64,000 km, outside of the main rings", Math.abs(kmOf(limit, map.au) - 64070) < 100 && !named(state.simulation.bodies, "miranda") && state.simulation.tides.stones.length > 0, kmOf(limit, map.au).toFixed(0));
}

// The rings. NASA NSSDCA, Uranus Rings Fact Sheet: radius and least and largest width in km.
{
  const SHEET = { 6: [41837, 1.5, 1.5], 5: [42234, 2, 2], 4: [42571, 2, 2], alpha: [44718, 4, 10], beta: [45661, 5, 11], eta: [47176, 1.6, 1.6], gamma: [47627, 1, 4], delta: [48300, 3, 7], lambda: [50024, 2, 2], epsilon: [51149, 20, 96], nu: [67300, 3800, 3800], mu: [97700, 17000, 17000] };
  check("twelve rings have their published place and width", THREADS.length === 12 && THREADS.every(({ name, at, wide }) => SHEET[name]?.[0] === at && wide >= SHEET[name][1] && wide <= SHEET[name][2]));
  check("the shader has the same numbers", THREADS.every(({ at, wide }) => URANUS_SHADER.includes(`vec3(${(at / 1e5).toFixed(6)}, ${(wide / 2e5).toFixed(6)},`)) && URANUS_SHADER.includes(WIDE.toFixed(6)) && Math.abs(WIDE - 25559 / 25362) < 1e-12);

  // What the plain drawing puts on the map, with a pen that writes down what it is told.
  const drawn = (zoom, dots = 1, select = null, bodies = start) => {
    const [arcs, words] = [[], []];
    let wide = 0;
    globalThis.window = { devicePixelRatio: dots };
    const canvas = { width: 1000 * dots, height: 600 * dots, clientWidth: 1000 };
    const soft = () => ({ addColorStop() {} });
    const own = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: soft, createLinearGradient: soft, arc: (x, y, r) => arcs.push({ r }), stroke: () => { if (arcs.length) Object.assign(arcs.at(-1), { wide, seen: own.globalAlpha }); }, fillText: (text, x, y) => words.push([text, y]) };
    const pen = new Proxy(own, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => { if (key === "lineWidth") wide = value; else if (key !== "canvas") all[key] = value; return true; } });
    canvas.getContext = () => pen;
    globalThis.document = { createElement: () => ({ ...canvas, getContext: () => pen }) };
    const state = createAppState();
    Object.assign(state.simulation, map, { bodies });
    state.simulation.tides = tidesFor(state.simulation, false);
    Object.assign(state.ui, { beauty: false, moons: "off", selectedBodyId: select && named(start, select).id });
    createRenderer(canvas).draw(state, { center: { x: 0, y: 0 }, zoom });
    const km = KM / zoom; // of one pixel
    return { arcs: arcs.map((arc) => ({ ...arc, km: arc.r * km })), words, find: (at) => arcs.find(({ r, seen }) => seen && Math.abs(r * km - at) < 60) };
  };
  const bad = [120, 600, 4000].flatMap((zoom) => { const { find, arcs } = drawn(zoom); return [...THREADS.filter(({ at }) => !find(at)).map(({ name }) => `${zoom}: ${name}`), arcs.some(({ km }) => Math.abs(km - 25559) < 60) ? "" : `${zoom}: planet`]; }).filter(Boolean);
  check("the plain drawing puts every ring at its place on the map, at any zoom, and the planet inside", !bad.length, bad.join(", "));
  const [near, far, fine] = [drawn(600), drawn(27), drawn(600, 2)];
  check("a narrow ring is one thin line on every screen, a broad one has its width", Math.abs(near.find(42234).wide - 1.1) < 1e-9 && Math.abs(fine.find(42234).wide - 2.2) < 1e-9 && Math.abs(near.find(97700).wide / (17000 / KM * 600) - 1) < 1e-3);
  check("epsilon is the clearest ring, the two outer ones are hardly there, and from afar all narrow ones fade", THREADS.every(({ at, name }) => name === "epsilon" || near.find(at).seen < near.find(51149).seen / 1.5) && near.find(97700).seen <= 0.1 && far.find(51149).seen < 0.2 * near.find(51149).seen);
  const names = drawn(120);
  // With Miranda below Uranus on the screen and with it above.
  const sides = [start, start.map((body) => ({ ...body, position: { x: body.position.x, y: -body.position.y } }))].map((bodies) => {
    const { words } = drawn(120, 1, "miranda", bodies);
    return [/^torn apart/, /^epsilon$/].map((said) => Math.sign((words.find(([text]) => said.test(text))?.[1] ?? NaN) - 300));
  });
  check("the names come when there is room, on the side where no other words are", !far.words.some(([text]) => ["epsilon", "nu", "mu"].includes(text)) && ["epsilon", "nu", "mu"].every((name) => names.words.some(([text, y]) => text === name && y > 300)) && sides.every(([torn, ring]) => torn === -ring) && sides[0][0] === -sides[1][0], JSON.stringify(sides));
  check("Uranus has no rhythm of rings, that is for Saturn", rhythmOf({ ...map, bodies: start }) === null);
  check("on other maps Uranus keeps its plain face", named(getScene("solar-system").bodies, "uranus").glyph === "ice");
}

process.exitCode = failed ? 1 : 0;
