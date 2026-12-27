// How long one turn of a body around itself takes. Sources in docs/SOURCES.md.

// Published, in hours; below 0 for bodies that turn backwards. NASA fact sheets; the moons keep one side to their planet.
const KNOWN = {
  "the-sun": 609.12, mercury: 1407.6, venus: -5832.5, earth: 23.9, moon: 655.7, mars: 24.6, phobos: 24 * 0.3187, deimos: 24 * 1.2625, vesta: 5.342, phaethon: 3.604, ceres: 9.074, jupiter: 9.925,
  io: 24 * 1.769, europa: 24 * 3.551, ganymede: 24 * 7.155, callisto: 24 * 16.69, saturn: 10.656, // so does the hexagon at its north pole
 
  mimas: 24 * 0.942, enceladus: 24 * 1.37, tethys: 24 * 1.888, dione: 24 * 2.737, rhea: 24 * 4.518, titan: 24 * 15.945,
  uranus: -17.24, miranda: -24 * 1.4135, ariel: -24 * 2.5204, umbriel: -24 * 4.1442, titania: -24 * 8.7059, oberon: -24 * 13.4632, // seen from the north side of the Solar System all of it goes backwards
  neptune: 16.1, proteus: 24 * 1.1223, triton: -24 * 5.8769, pluto: -153.3, charon: -153.3,
  // Three of the small moons turn against their orbits. Hydra lies almost exactly on its side.
  styx: 24 * 3.24, nix: 24 * 1.829, kerberos: 24 * 5.31, hydra: -24 * 0.4295, "comet-67p": 12.4
};
// Pulsars slow down with age, so these hold for now: 29.947 turns a second in 1991, 16.941 turns a second, and 6.2185 milliseconds.
const TODAY = { "crab-pulsar": 1 / 29.947 / 3600, "psr-b1913": 1 / 16.941 / 3600, "psr-b1257": 0.0062185 / 3600 };
// Bodies that are no known one turn like a measured one of their kind. Real ones differ a lot.
const EXAMPLES = {
  comet: 12.4, asteroid: 5.342, rocky: 23.9, ice: 16.1, gas: 9.9, // 67P, Vesta, Earth, Neptune, Jupiter
  brown: 4.87, // Luhman 16 B
  "white-dwarf": 35, // the mean of those with 0.51 to 0.73 Suns
  neutron: 7.055 / 3600, // RX J1856.5-3754
  pulsar: 0.5 / 3600, // most pulsars are near this
  magnetar: 5 / 3600 // an example: they are known from 1.4 to 12 seconds
};
// Stars, by the speed of their surface in km/s: Betelgeuse for cool giants, the most common one among hot heavy stars, and the Sun.
const speedOf = (glyph, mass, temperature) => (glyph === "giant" && temperature < 7000 ? 5.47 : mass > 1.3 ? 80 : 2);
const AROUND_THE_SUN = 2 * Math.PI * 695700 / 3600; // hours for one turn at 1 km/s

export function turnOf({ named }, { glyph, about, mass, radius, temperature }) {
  if (Object.hasOwn(KNOWN, named ?? "") && (named !== "the-sun" || about === "main")) return { hours: KNOWN[named], known: true };
  if (Object.hasOwn(TODAY, named ?? "")) return { hours: TODAY[named], known: true, today: true };
  if (glyph === "star" || glyph === "giant") return { hours: AROUND_THE_SUN * radius / speedOf(glyph, mass, temperature), known: false };
  return EXAMPLES[glyph] ? { hours: EXAMPLES[glyph], known: false } : null;
}

export function turnRow({ hours, known, today }) {
  const long = Math.abs(hours);
  const [value, unit] = 3600 * long < 0.1 ? [3.6e6 * long, "milliseconds"] : long < 0.1 ? [3600 * long, "seconds"] : long < 48 ? [long, "hours"] : long < 24 * 730 ? [long / 24, "days"] : [long / 8766, "years"];
  return [today ? "One turn today" : known ? "One turn" : "One turn, for example", `${Number(value.toPrecision(value < 100 ? 2 : 3))} ${unit}${hours < 0 ? ", backwards" : ""}`];
}
