// The rings of Saturn at their true width, and the place in them that keeps time with Mimas (D-v3-120).
// Published: the edges in km from the center of Saturn (docs/SOURCES.md). Computed: the place of the rhythm.
// The rings are a drawing. They pull nothing here, and nothing disturbs them.
import { AU_KM } from "../config.js";

export const RINGS = Object.freeze([
  { name: "C", from: 74658, to: 91975 },
  { name: "B", from: 91975, to: 117507 },
  { name: "Cassini Division", from: 117507, to: 122340 },
  { name: "A", from: 122340, to: 136780 }
]);
// Inside the A ring. Its inner edge is in the table, its width of 325 km too small to see from afar.
export const ENCKE = Object.freeze({ from: 133410, to: 133735 });
export const REACH_KM = RINGS.at(-1).to;

// On the map of its own moons we look straight down on the equator of such a planet, and its rings lie in it.
const RINGED = new Set(["saturn", "uranus", "neptune"]);
export const liesFlat = (body, flat) => Boolean(flat) && RINGED.has(body.object?.named);

export const kmOf = (length, au) => length * au * AU_KM;

// How fast a small stone runs around the planet, and how fast it swings in and out meanwhile, both squared.
// The bulge makes the two differ a little, so the long way of an oval orbit turns slowly.
function squares(r, mass, { wide, j2, j4 = 0 }) {
  const [one, two] = [j2 * (wide / r) ** 2, j4 * (wide / r) ** 4];
  return { run: mass / r ** 3 * (1 + 1.5 * one - 1.875 * two), swing: mass / r ** 3 * (1 - 1.5 * one + 5.625 * two) };
}
const runAt = (r, mass, shape) => Math.sqrt(squares(r, mass, shape).run);
const energyAt = (r, mass, { wide, j2, j4 = 0 }) => -mass / r - 0.5 * mass * j2 * wide ** 2 / r ** 3 + 0.375 * mass * j4 * wide ** 4 / r ** 5;

// The zero of something that falls from low to high.
function zeroOf(value, low, high) {
  if (!(value(low) > 0 && value(high) < 0)) return null;
  for (let i = 0; i < 60; i += 1) {
    const middle = (low + high) / 2;
    if (value(middle) > 0) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

// How fast the moon goes around on average, from where it is now and how it moves. A round orbit with the same swing
// comes first, then a correction for the oval, exact for a round planet. Null for a moon that flies away.
function meanRun(planet, moon, shape) {
  const mass = planet.mass + moon.mass;
  const [x, y, vx, vy] = ["position", "velocity"].flatMap((key) => ["x", "y"].map((axis) => moon[key][axis] - planet[key][axis]));
  const [r, turn] = [Math.hypot(x, y), Math.abs(x * vy - y * vx)];
  const energy = (vx * vx + vy * vy) / 2 + energyAt(r, mass, shape);
  const round = zeroOf((at) => turn - at * at * runAt(at, mass, shape), shape.wide, 100 * r);
  if (!round || energy >= 0) return null;
  const least = (round * runAt(round, mass, shape)) ** 2 / 2 + energyAt(round, mass, shape);
  const oval = Math.max(0, (energy - least) / -least); // the square of the eccentricity
  return oval < 1 ? runAt(round, mass, shape) * (1 - oval) ** 1.5 : null;
}

// Where a stone gets the same tug from Mimas at the same place of its swing again and again: it runs around
// about twice while Mimas does it once. In units of the map and in km from the center of Saturn, or null.
export function rhythmOf({ bodies, flat, au }) {
  const planet = flat && bodies.find((body) => body.object?.named === "saturn");
  const moon = planet && bodies.find((body) => body.object?.named === "mimas");
  if (!moon) return null;
  const shape = flat.saturn;
  const run = meanRun(planet, moon, shape);
  if (!run) return null;
  const off = (r) => {
    const { run: own, swing } = squares(r, planet.mass, shape);
    return 2 * (Math.sqrt(own) - run) - Math.sqrt(swing);
  };
  const radius = zeroOf(off, shape.wide, 100);
  return radius && { planet, moon, radius, km: kmOf(radius, au), turn: 2 * Math.PI / run };
}
