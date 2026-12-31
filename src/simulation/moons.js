// Moons of the Solar System as a drawing: they run along known circles around their planet and feel nothing else.
// Published: periods, radii and how many are known (docs/SOURCES.md). Distances follow from the periods.
// Invented: where each moon starts, and the paths of the small ones without a name here.
// Real gravity for them would need steps of minutes; the scene Moons of Jupiter has it.
import { AU_KM } from "../config.js";
import { EARTHS_IN_SUN } from "../objects/catalog.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";

// Every planet has a clock of its own for its moons, chosen for the eye: at speed 10 its fastest large moon needs so many
// seconds for a turn. The clock grows and shrinks with the root of the speed, so at speed 1 a turn takes 50 seconds.
// With one clock for all, set for Io, our Moon would seem to stand still: it needs 15 times longer than Io.
export const FASTEST_TURN = 3.5;
export const LEVELS = Object.freeze(["off", "large", "all"]);

// Id, as a real body of the same moon has it, name, period in days (negative: against the turn of the planets), radius in km, color, and the start in radians.
export const MOONS = Object.freeze({
  earth: { known: 1, large: [["moon", "Moon", 27.3217, 1737.4, "#bdbab3"]] },
  mars: { known: 2, large: [["phobos", "Phobos", 0.31891, 11, "#8f857a"], ["deimos", "Deimos", 1.26244, 6.2, "#a39a8c"]] },
  jupiter: {
    known: 115,
    large: [["io", "Io", 1.769, 1821.6, "#e6cf6a", 2.14], ["europa", "Europa", 3.551, 1560.8, "#d9cdb8", 1], ["ganymede", "Ganymede", 7.155, 2631, "#a89c8c", 2], ["callisto", "Callisto", 16.69, 2410, "#7f7469", 5]]
  },
  saturn: {
    known: 293,
    large: [["mimas", "Mimas", 0.942, 198.2, "#b9b9b9"], ["enceladus", "Enceladus", 1.37, 252.1, "#f2f6f8"], ["tethys", "Tethys", 1.8878, 531, "#d9d9d6"], ["dione", "Dione", 2.737, 561.4, "#c9c7c2"],
      ["rhea", "Rhea", 4.518, 763.5, "#bcb8b0"], ["titan", "Titan", 15.9454, 2574.8, "#cf9a3e"], ["iapetus", "Iapetus", 79.331, 734.3, "#8a7c6a"]]
  },
  uranus: {
    known: 29,
    large: [["miranda", "Miranda", -1.4135, 235.8, "#b7bcc0"], ["ariel", "Ariel", -2.5204, 578.9, "#c9ced1"], ["umbriel", "Umbriel", -4.1442, 584.7, "#7d8184"], ["titania", "Titania", -8.7059, 788.9, "#b9aea5"], ["oberon", "Oberon", -13.4632, 761.4, "#a1948b"]]
  },
  neptune: { known: 16, large: [["triton", "Triton", -5.8769, 1353.4, "#e0cfc6"]] },
  pluto: { known: 5, large: [["charon", "Charon", -6.387, 606, "#a8a29b"]] }
});

const part = (i, step) => (i * step + 0.37) % 1; // evenly spread numbers from 0 to 1, always the same
const sunsOf = (planet) => SOLAR_SYSTEM[planet].earths / EARTHS_IN_SUN;

// Kepler's third law: distance from the planet in km, for a period in days, and back.
export const distanceKm = (planet, days) => AU_KM * Math.cbrt(sunsOf(planet) * (days / 365.256) ** 2);
const periodDays = (planet, km) => 365.256 * Math.sqrt((km / AU_KM) ** 3 / sunsOf(planet));

const named = (planet) => MOONS[planet].large.map(([id, name, days, km, color, start], i) => ({
  id, name, color, days, size: km / SOLAR_SYSTEM[planet].km, far: distanceKm(planet, Math.abs(days)) / SOLAR_SYSTEM[planet].km, start: start ?? 2.4 * i + 0.8
}));

// The many small ones: captured bodies far out, about half of them moving backwards.
const small = (planet) => Array.from({ length: MOONS[planet].known - MOONS[planet].large.length }, (_, i) => {
  const far = 90 * 4 ** part(i, 0.8191725);
  return { id: null, name: null, color: "#a59c90", size: 0, far, days: (i % 2 ? -1 : 1) * periodDays(planet, far * SOLAR_SYSTEM[planet].km), start: 2 * Math.PI * part(i, 0.7548777) };
});

const lists = Object.fromEntries(Object.keys(MOONS).map((planet) => {
  const large = named(planet);
  return [planet, { off: [], large, all: [...large, ...small(planet)] }];
}));

// Within a third of the reach of the planet's gravity (its Hill radius) a real body can be its moon.
function circles(moon, planet, bodies) {
  const apart = (body) => Math.hypot(body.position.x - planet.position.x, body.position.y - planet.position.y);
  const heaviest = bodies.reduce((most, body) => (body.mass > most.mass ? body : most));
  return heaviest === planet || apart(moon) < apart(heaviest) * Math.cbrt(planet.mass / (3 * heaviest.mass)) / 3;
}

// Moons to draw around a body. One that is there as a real body is not drawn twice. The same moon put somewhere else on
// the map is one more body, and the planet keeps its own.
export function moonsOf(body, bodies, level) {
  const list = lists[body.object?.named]?.[level] ?? [];
  return list.filter(({ id }) => !id || !bodies.some((other) => other.object?.named === id && circles(other, body, bodies)));
}

export const hasMoons = (bodies) => bodies.some((body) => MOONS[body.object?.named]);

export const angleOf = ({ start, days }, clock) => start + 2 * Math.PI * clock / days;

// How many days the moons of a planet move on in "seconds" of watching, where the map runs at "pace" days per second and makes
// "perTick" steps per tick. They are never faster than the map itself.
const fastest = Object.fromEntries(Object.entries(MOONS).map(([planet, { large }]) => [planet, Math.min(...large.map(([, , days]) => Math.abs(days)))]));
export const moonDays = (planet, seconds, pace, perTick = 10) => seconds * Math.min(fastest[planet] / FASTEST_TURN * Math.sqrt(perTick / 10), pace);

// The clocks of all planets a little later.
export const laterMoons = (clocks, ...passed) => Object.fromEntries(Object.keys(MOONS).map((planet) => [planet, (clocks?.[planet] ?? 0) + moonDays(planet, ...passed)]));
