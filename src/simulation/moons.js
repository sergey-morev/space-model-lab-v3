// Moons of the Solar System as a drawing: they run along known circles around their planet and feel nothing else.
// Published: periods, radii and how many are known (docs/SOURCES.md). Distances follow from the periods.
// Invented: where each moon starts, and the paths of the small ones without a name here.
// Real gravity for them would need steps of minutes; the scene Moons of Jupiter has it.
import { SOLAR_SYSTEM } from "../objects/solar-system.js";

const EARTHS_IN_SUN = 332946;
const AU_KM = 1.495978707e8;
// The most days per second at speed 10. It grows and shrinks with the root of the speed: Io needs 3.5 seconds for a turn
// at 10 and 50 seconds at 1. A clock of their own, chosen for the eye.
export const DAYS_PER_SECOND = 0.5;
export const LEVELS = Object.freeze(["off", "large", "all"]);

// Name, period in days (negative: against the turn of the planets), radius in km, color, and the start in radians.
export const MOONS = Object.freeze({
  earth: { known: 1, large: [["Moon", 27.3217, 1737.4, "#bdbab3"]] },
  mars: { known: 2, large: [["Phobos", 0.31891, 11, "#8f857a"], ["Deimos", 1.26244, 6.2, "#a39a8c"]] },
  jupiter: {
    known: 115,
    large: [["Io", 1.769, 1821.6, "#e6cf6a", 2.14], ["Europa", 3.551, 1560.8, "#d9cdb8", 1], ["Ganymede", 7.155, 2631, "#a89c8c", 2], ["Callisto", 16.69, 2410, "#7f7469", 5]]
  },
  saturn: {
    known: 293,
    large: [["Mimas", 0.942, 198.2, "#b9b9b9"], ["Enceladus", 1.37, 252.1, "#f2f6f8"], ["Tethys", 1.8878, 531, "#d9d9d6"], ["Dione", 2.737, 561.4, "#c9c7c2"],
      ["Rhea", 4.518, 763.5, "#bcb8b0"], ["Titan", 15.9454, 2574.8, "#dba64e"], ["Iapetus", 79.331, 734.3, "#8a7c6a"]]
  },
  uranus: {
    known: 29,
    large: [["Miranda", 1.4135, 235.8, "#b7bcc0"], ["Ariel", 2.5204, 578.9, "#c9ced1"], ["Umbriel", 4.1442, 584.7, "#7d8184"], ["Titania", 8.7059, 788.9, "#b9aea5"], ["Oberon", 13.4632, 761.4, "#a1948b"]]
  },
  neptune: { known: 16, large: [["Triton", -5.8769, 1353.4, "#e0cfc6"]] },
  pluto: { known: 5, large: [["Charon", 6.387, 606, "#a8a29b"]] }
});

const part = (i, step) => (i * step + 0.37) % 1; // evenly spread numbers from 0 to 1, always the same
const sunsOf = (planet) => SOLAR_SYSTEM[planet].earths / EARTHS_IN_SUN;

// Kepler's third law: distance from the planet in km, for a period in days, and back.
export const distanceKm = (planet, days) => AU_KM * Math.cbrt(sunsOf(planet) * (days / 365.256) ** 2);
const periodDays = (planet, km) => 365.256 * Math.sqrt((km / AU_KM) ** 3 / sunsOf(planet));

const named = (planet) => MOONS[planet].large.map(([name, days, km, color, start], i) => ({
  name, color, days, size: km / SOLAR_SYSTEM[planet].km, far: distanceKm(planet, Math.abs(days)) / SOLAR_SYSTEM[planet].km, start: start ?? 2.4 * i + 0.8
}));

// The many small ones: captured bodies far out, about half of them moving backwards.
const small = (planet) => Array.from({ length: MOONS[planet].known - MOONS[planet].large.length }, (_, i) => {
  const far = 90 * 4 ** part(i, 0.8191725);
  return { name: null, color: "#a59c90", size: 0, far, days: (i % 2 ? -1 : 1) * periodDays(planet, far * SOLAR_SYSTEM[planet].km), start: 2 * Math.PI * part(i, 0.7548777) };
});

const lists = Object.fromEntries(Object.keys(MOONS).map((planet) => {
  const large = named(planet);
  return [planet, { off: [], large, all: [...large, ...small(planet)] }];
}));

// Moons to draw around a body. One that is on the map as a real body is not drawn twice.
export function moonsOf(body, bodies, level) {
  const list = lists[body.object?.named]?.[level] ?? [];
  return list.filter(({ name }) => !name || !bodies.some((other) => other.object?.named === name.toLowerCase()));
}

export const hasMoons = (bodies) => bodies.some((body) => MOONS[body.object?.named]);

export const angleOf = ({ start, days }, clock) => start + 2 * Math.PI * clock / days;

// How many days the moons move on in "seconds" of watching, where the map runs at "pace" days per second and makes "perTick" steps per tick.
export const moonDays = (seconds, pace, perTick = 10) => seconds * Math.min(DAYS_PER_SECOND * Math.sqrt(perTick / 10), pace);
