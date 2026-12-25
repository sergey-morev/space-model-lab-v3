// Headless check of asteroids, meteor streams, the visiting star and the moons of Jupiter. Run: node src/dev/rocks-check.js
import { PALETTE } from "../objects/catalog.js";
import { addBody } from "../simulation/edit.js";
import { roundOrbits } from "../simulation/round.js";
import { paceOf } from "../simulation/pace.js";
import { sizesOf } from "../simulation/rocks.js";
import { prepare, rocksFor, rulesOf, tidesFor } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const open = (id, given = getScene(id).bodies, before = undefined) => {
  const state = createAppState();
  const { simulation } = state;
  Object.assign(simulation, rulesOf(getScene(id)));
  simulation.bodies = prepare(given, simulation);
  Object.assign(simulation, { tides: tidesFor(simulation, false), rocks: rocksFor(simulation, before), pace: paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick) });
  return state;
};
const years = ({ time, daysPerUnit }) => time * daysPerUnit / 365.25;
const until = (state, end, each = () => {}) => {
  while (years(state.simulation) < end) {
    stepSimulation(state);
    each(state.simulation);
  }
  return state.simulation;
};
const named = ({ bodies }, name) => bodies.find((body) => body.name === name);
const angle = (from, { position, x = position.x, y = position.y }) => Math.atan2(y - from.position.y, x - from.position.x);
const turnBetween = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)) * 180 / Math.PI;
const share = (list, test) => list.filter(test).length / list.length;

// The belt: 120 years, ten turns of Jupiter.
const state = open("asteroids");
const { au } = getScene("asteroids");
const { simulation } = state;
const kinds = { trojan: "#8fb7c9", hilda: "#d8a07a" };
const pick = (points, kind) => points.filter((point) => (kind === "belt" ? !Object.values(kinds).includes(point.color) : point.color === kinds[kind]));
// All 900 dots are looked at in the start, a third of them is followed, in groups of ten with all kinds. The groups are picked unevenly: every third one would repeat the pattern of the spread.
const everyThird = (points) => points.filter((_, i) => (Math.floor(i / 10) * 0.618034) % 1 < 1 / 3);
const inGaps = (sizes) => share(sizes, (size) => [[2.502, 0.02], [2.825, 0.014], [2.958, 0.008]].some(([middle, half]) => Math.abs(size - middle) < half));
const first = sizesOf(simulation, au);
check("the belt lies between 2.1 and 3.3 AU", pick(simulation.rocks.points, "belt").length === 630 && share(first.filter((_, i) => i % 10 < 7), (size) => size > 2.05 && size < 3.35) === 1);
check("the Kirkwood gaps are empty at the start", inGaps(first) < 0.003, inGaps(first).toFixed(4));
simulation.rocks.points = everyThird(simulation.rocks.points);
const total = simulation.rocks.points.length;
let nearest = Infinity;
until(state, 120, ({ rocks, bodies, stepCount }) => {
  if (stepCount % 50) return;
  const jupiter = bodies.find((body) => body.name === "Jupiter");
  for (const point of pick(rocks.points, "hilda")) nearest = Math.min(nearest, au * Math.hypot(point.x - jupiter.position.x, point.y - jupiter.position.y));
});
const [sun, jupiter] = [named(simulation, "Sun"), named(simulation, "Jupiter")];
const away = pick(simulation.rocks.points, "trojan").map((point) => Math.abs(turnBetween(angle(sun, point), angle(sun, jupiter))));
check("Trojans still keep about 60 degrees from Jupiter after 120 years", away.length >= 58 && share(away, (degrees) => degrees > 30 && degrees < 110) > 0.98, `${Math.min(...away).toFixed(0)} to ${Math.max(...away).toFixed(0)} degrees`);
check("Hildas never come close to Jupiter", nearest > 1, `${nearest.toFixed(2)} AU`);
check("the gaps are still there after 120 years", inGaps(sizesOf(simulation, au)) < 0.02, inGaps(sizesOf(simulation, au)).toFixed(4));
check("hardly any asteroid is lost", simulation.rocks.points.length > 0.98 * total, `${simulation.rocks.points.length} of ${total}`);

const quarters = (points, center) => Math.min(...[0, 1, 2, 3].map((quarter) => share(points, (point) => Math.floor((angle(center, point) + Math.PI) / (Math.PI / 2)) % 4 === quarter)));
check("the belt goes all the way around", quarters(pick(simulation.rocks.points, "belt"), sun) > 0.15, quarters(pick(simulation.rocks.points, "belt"), sun).toFixed(2));

// Without Jupiter the same Trojans spread along the whole orbit: only its pull keeps them together. 500 years.
const lonely = open("asteroids", getScene("asteroids").bodies.filter((body) => body.name !== "Jupiter"), { ...open("asteroids").simulation.rocks, points: pick(open("asteroids").simulation.rocks.points, "trojan") });
lonely.simulation.pace = 8; // nothing here is near anything, so a longer step does no harm
until(lonely, 500);
const empty = quarters(lonely.simulation.rocks.points, named(lonely.simulation, "Sun"));
check("without Jupiter the Trojans spread along the whole orbit", empty > 0.1, `emptiest quarter ${empty.toFixed(2)}`);

// Meteors: showers come when Earth meets the stream, and Phaethon keeps its published orbit.
const shower = open("meteors");
const showers = [];
let on = false;
let closest = Infinity;
until(shower, 4, (now) => {
  const { inside } = now.rocks;
  if (inside > 2 && !on) showers.push(years(now));
  on = inside > 2 || (on && inside > 0);
  const [center, rock] = [named(now, "Sun"), named(now, "Phaethon")];
  closest = Math.min(closest, Math.hypot(rock.position.x - center.position.x, rock.position.y - center.position.y));
});
check("Earth meets the stream twice a year on a flat map", showers.length >= 7 && showers.length <= 9, showers.map((year) => year.toFixed(2)).join(", "));
check("the showers come back after a year", showers.slice(2).every((year, i) => Math.abs(year - showers[i] - 1) < 0.05));
check("Phaethon passes the Sun at 0.14 AU", Math.abs(closest - 0.14) < 0.01, closest.toFixed(3));

// The visitor comes as close as the text says, and leaves.
const visit = open("passing-star");
let pass = Infinity;
visit.simulation.rocks.points = []; // only the star matters here
until(visit, 110, (now) => {
  const [center, star] = [named(now, "Sun"), named(now, "Visitor")];
  pass = Math.min(pass, 5 * Math.hypot(star.position.x - center.position.x, star.position.y - center.position.y));
});
check("the visiting star passes between the orbits of Saturn and Uranus", pass > 10 && pass < 19, `${pass.toFixed(1)} AU`);

// Moons: the inner three never line up on one side.
const moons = open("jupiter-moons");
let widest = 360;
until(moons, 60 / 365.25, (now) => {
  const [center, ...list] = ["Jupiter", "Io", "Europa", "Ganymede"].map((name) => named(now, name));
  const at = list.map((moon) => angle(center, moon));
  widest = Math.min(widest, Math.max(...at.flatMap((a) => at.map((b) => Math.abs(turnBetween(a, b))))));
});
check("Io, Europa and Ganymede never line up on one side", widest > 45, `never within ${widest.toFixed(0)} degrees`);

// Heavy newcomers act on the dots too. Round orbits for everyone keep more of them.
const hole = PALETTE.find((item) => item.id === "black-hole").object;
const solar = open("solar-system");
const place = { x: 5, y: 3 };
const crowd = addBody(solar.simulation.bodies, hole, place);
const round = roundOrbits(crowd);
const heldWith = (bodies, rocks) => {
  const joined = open("solar-system", bodies, rocks);
  for (let i = 0; i < 6000; i += 1) stepSimulation(joined);
  return joined.simulation.rocks.points.filter(({ x, y }) => Math.hypot(x, y) < 20).length / rocks.points.length;
};
const [held, loose] = [heldWith(round.bodies, round.settle(solar.simulation.rocks)), heldWith(crowd, solar.simulation.rocks)];
check("with a black hole on the map more asteroids stay after Round orbits", held > loose && held > 0.7, `${held.toFixed(2)}, without new orbits ${loose.toFixed(2)}`);
check("maps of the Solar System carry rocks", ["passing-star", "solar-system", "asteroids", "meteors"].every((id) => open(id).simulation.rocks.points.length >= 400) && SCENES.filter((scene) => scene.rocks).length === 4);

for (const { name, pass: good, detail } of results) console.log(`${good ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some((item) => !item.pass)) process.exitCode = 1;
