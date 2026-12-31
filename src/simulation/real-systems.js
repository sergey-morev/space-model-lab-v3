import { KINDS, PALETTE, createObject } from "../objects/catalog.js";
import { AGING, settledLife } from "../objects/aging.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { birthMassFor } from "../objects/stellar.js";
import { setObject } from "./edit.js";
import { EARTH_IN_SUNS, MOON_IN_SUNS, moonOfEarth } from "./earth-start.js";
import { JUPITER_IN_SUNS, moonStart } from "./jupiter-start.js";
import { MARS_IN_SUNS, moonOfMars } from "./mars-start.js";
import { SATURN_IN_SUNS, moonOfSaturn } from "./saturn-start.js";
import { NEPTUNE_IN_SUNS, moonOfNeptune } from "./neptune-start.js";
import { PLUTO_IN_SUNS, moonOfPluto } from "./pluto-start.js";
import { URANUS_IN_SUNS, moonOfUranus } from "./uranus-start.js";

// Real systems built from published masses, periods and eccentricities.
// Masses are in Suns and G = 1, so with a length unit of "au" astronomical units
// one time unit lasts daysPerUnit(au) days. Orbit sizes are not typed in: they follow
// from Kepler's third law, and scene-check compares them with the published ones.
// Orbits are drawn flat and start at their widest point, or where a paper puts them.

const YEAR = 365.2569; // days a massless body needs for one orbit at 1 AU around one solar mass
export const daysPerUnit = (au) => YEAR * au ** 1.5 / (2 * Math.PI);

// Speed of light in units of the map: light needs 499.005 seconds for one AU.
export const lightSpeed = (au) => daysPerUnit(au) * 86400 / (499.005 * au);

const EARTH = KINDS.rocky.unit.mass;
const JUPITER = KINDS.gas.unit.mass;

export function body(id, name, kind, values) {
  const plain = { id, name, role: "real system", position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  // The published mass is the mass now; heavy stars were born heavier.
  const mass = kind === "star" ? birthMassFor(values.mass, values.life, KINDS.star.mass) : values.mass;
  return setObject([plain], id, createObject(kind, { ...values, mass }));
}

// Period of an orbit of a given size in scene units, for a unit of "au" astronomical units.
export const periodDays = (au, size, mass) => 2 * Math.PI * Math.sqrt(size ** 3 / mass) * daysPerUnit(au);

// The same motion seen from the center of mass, so the scene does not drift off the screen.
export function inRestFrame(bodies) {
  const mass = bodies.reduce((sum, item) => sum + item.mass, 0);
  const vx = bodies.reduce((sum, item) => sum + item.mass * item.velocity.x, 0) / mass;
  const vy = bodies.reduce((sum, item) => sum + item.mass * item.velocity.y, 0) / mass;
  return bodies.map((item) => ({ ...item, velocity: { x: item.velocity.x - vx, y: item.velocity.y - vy } }));
}

const massOf = (bodies) => bodies.reduce((sum, item) => sum + item.mass, 0);
const shift = (bodies, part, { x, y, vx, vy }) => bodies.map((item) => ({
  ...item,
  position: { x: item.position.x + part * x, y: item.position.y + part * y },
  velocity: { x: item.velocity.x + part * vx, y: item.velocity.y + part * vy }
}));

// Place and speed on an orbit from its published numbers, by Kepler's equation.
function placeOn(mass, size, e, nearest, place) {
  let swept = place - nearest;
  for (let i = 0; i < 30; i += 1) swept -= (swept - e * Math.sin(swept) - (place - nearest)) / (1 - e * Math.cos(swept));
  const [far, wide] = [size * (Math.cos(swept) - e), size * Math.sqrt(1 - e * e) * Math.sin(swept)];
  const pace = Math.sqrt(mass / size) / (1 - e * Math.cos(swept));
  const [vFar, vWide] = [-pace * Math.sin(swept), pace * Math.sqrt(1 - e * e) * Math.cos(swept)];
  const [cos, sin] = [Math.cos(nearest), Math.sin(nearest)];
  return { x: far * cos - wide * sin, y: far * sin + wide * cos, vx: vFar * cos - vWide * sin, vy: vFar * sin + vWide * cos };
}

// Puts two groups on an orbit around their common center of mass. It starts at the widest point, seen in the direction "angle".
// With a published place it starts there: nearest is the direction of the closest point, place the mean longitude, both in degrees.
export function orbit(au, inner, outer, { days, e = 0, angle = 0, nearest = null, place = 0 }) {
  const mass = massOf(inner) + massOf(outer);
  const size = (mass * (days / daysPerUnit(au) / (2 * Math.PI)) ** 2) ** (1 / 3);
  const distance = size * (1 + e);
  const speed = Math.sqrt(mass / size * (1 - e) / (1 + e));
  const step = nearest === null
    ? { x: distance * Math.cos(angle), y: distance * Math.sin(angle), vx: -speed * Math.sin(angle), vy: speed * Math.cos(angle) }
    : placeOn(mass, size, e, nearest * Math.PI / 180, place * Math.PI / 180);
  return [...shift(inner, -massOf(outer) / mass, step), ...shift(outer, massOf(inner) / mass, step)];
}

const planets = (au, center, list) => list.reduce((bodies, [name, kind, mass, days, angle, e]) =>
  orbit(au, bodies, body(name, name, kind, { mass, temperature: 288 }), { days, angle, e }), center);

const known = (id) => body(SOLAR_SYSTEM[id].name, SOLAR_SYSTEM[id].name, SOLAR_SYSTEM[id].kind, PALETTE.find((item) => item.id === id).object);
const sun = () => body("sun", "Sun", "star", PALETTE.find((item) => item.id === "the-sun").object);
// Planets of the Sun by name, each with the direction in which it starts.
const aroundSun = (au, angles) => Object.entries(angles).reduce((bodies, [id, angle]) =>
  orbit(au, bodies, known(id), { days: SOLAR_SYSTEM[id].days, e: SOLAR_SYSTEM[id].e, angle }), sun());

// A planet and its large moons, from where they really were.
const withMoons = (id, suns, moons, startOf, au) => {
  const planet = known(id);
  const { object } = planet[0];
  return inRestFrame([
    ...setObject(planet, planet[0].id, createObject(object.kind, { ...object, mass: suns })),
    ...moons.flatMap((moon) => shift(known(moon), 1, startOf(moon, au, daysPerUnit(au))))
  ]);
};
const aroundMars = (au) => withMoons("mars", MARS_IN_SUNS, ["phobos", "deimos"], moonOfMars, au);
const aroundJupiter = (au) => withMoons("jupiter", JUPITER_IN_SUNS, ["io", "europa", "ganymede", "callisto"], moonStart, au);
const aroundSaturn = (au) => withMoons("saturn", SATURN_IN_SUNS, ["mimas", "enceladus", "tethys", "dione", "rhea", "titan"], moonOfSaturn, au);
const aroundUranus = (au) => withMoons("uranus", URANUS_IN_SUNS, ["miranda", "ariel", "umbriel", "titania", "oberon"], moonOfUranus, au);
const aroundNeptune = (au) => withMoons("neptune", NEPTUNE_IN_SUNS, ["proteus", "triton"], moonOfNeptune, au);
// Pluto and Charon circle the middle of the map, not Pluto itself.
const aroundPluto = (au) => {
  const bodies = withMoons("pluto", PLUTO_IN_SUNS, ["charon", "styx", "nix", "kerberos", "hydra"], moonOfPluto, au);
  const mass = bodies.reduce((sum, body) => sum + body.mass, 0);
  const mean = (axis) => bodies.reduce((sum, body) => sum + body.mass * body.position[axis], 0) / mass;
  const [x, y] = [mean("x"), mean("y")];
  return bodies.map((body) => ({ ...body, position: { x: body.position.x - x, y: body.position.y - y } }));
};

// Earth and Moon from where they really were, with their center of mass at rest in the middle of the map.
const aroundEarth = (au) => {
  const weighing = (id, mass) => { const [plain] = known(id); return setObject([plain], plain.id, createObject(plain.object.kind, { ...plain.object, mass })); };
  const [earth, moon, start] = [weighing("earth", EARTH_IN_SUNS), weighing("moon", MOON_IN_SUNS), moonOfEarth(au, daysPerUnit(au))];
  const share = MOON_IN_SUNS / (EARTH_IN_SUNS + MOON_IN_SUNS);
  return [...shift(earth, -share, start), ...shift(moon, 1 - share, start)];
};

// A comet on its way in: q is the closest distance in AU, from the distance where it starts,
// angle the direction of the closest point, turn -1 for a path against the planets. Works for e above 1 too.
function incoming(au, bodies, comet, { q, e, from, angle, turn }) {
  const [sun] = bodies;
  const { x, y, vx, vy } = pathAt(sun.mass, { q: q / au, e, from: from / au, angle, turn });
  return [...bodies, ...shift(comet, 1, { x: sun.position.x + x, y: sun.position.y + y, vx: sun.velocity.x + vx, vy: sun.velocity.y + vy })];
}

// The same in scene units: place and speed relative to a mass, while coming closer.
export function pathAt(mass, { q, e, from, angle, turn = 1 }) {
  const width = q * (1 + e);
  const anomaly = -Math.acos((width / from - 1) / e);
  const swing = Math.sqrt(mass / width);
  const [out, along] = [swing * e * Math.sin(anomaly), turn * swing * (1 + e * Math.cos(anomaly))];
  const [cos, sin] = [Math.cos(angle + turn * anomaly), Math.sin(angle + turn * anomaly)];
  return { x: from * cos, y: from * sin, vx: out * cos - along * sin, vy: out * sin + along * cos };
}
const comet = (id, tonnes, radiusKm, years) => body(id, id, "comet", {
  mass: tonnes * KINDS.comet.unit.mass, radius: radiusKm / 695700, temperature: 100, life: settledLife(AGING.comet.years, years)
});

const NOTE = "Published masses, periods and shapes, drawn flat. Real orbits are tilted. Not an ephemeris: positions do not match any date.";
const arxiv = (id) => `https://arxiv.org/abs/${id}`;

// Stars around the giant black hole. Young ones have 8 to 14 Suns (Habibi et al. 2017); which one has how many is invented, except S2.
const YOUNG = (mass) => ({ mass, life: 0.3 });
const OLD = { mass: 1.5, life: 0.82 };
const CROWD_AU = 16;
const PARSECS = 8277; // to the center of the Galaxy; an arcsecond there is as many AU
// Name, size of the orbit in arcseconds, its shape, the star, and its id: Gillessen et al. 2017.
export const S_STARS = Object.freeze([
  ["S1", 0.595, 0.556, YOUNG(12), "s1"], ["S2", 0.1255, 0.8839, YOUNG(14), "s2"], ["S4", 0.357, 0.3905, YOUNG(12), "s4"], ["S6", 0.6574, 0.84, YOUNG(9), "s6"],
  ["S8", 0.4047, 0.8031, YOUNG(13), "s8"], ["S9", 0.2724, 0.644, YOUNG(8), "s9"], ["S12", 0.2987, 0.8883, YOUNG(8), "s12"], ["S14", 0.2863, 0.9761, YOUNG(9), "s14"],
  ["S21", 0.219, 0.764, OLD, "s21"], ["S24", 0.944, 0.897, OLD, "s24"], ["S29", 0.428, 0.728, YOUNG(10), "s29"], ["S31", 0.449, 0.5497, YOUNG(11), "s31"],
  ["S38", 0.1416, 0.8201, OLD, "s38"], ["S39", 0.37, 0.9236, YOUNG(9), "s39"], ["S55", 0.1078, 0.7209, YOUNG(10), "s55"], ["S60", 0.3877, 0.7179, YOUNG(10), "s60"]
]);
export const sizeInAu = (arcseconds) => arcseconds * PARSECS;
function crowdOfStars() {
  const hole = body("hole", "Sagittarius A*", "supermassive", { mass: 4.3e6, named: "sagittarius-a" });
  return inRestFrame([...hole, ...S_STARS.flatMap(([name, arcseconds, e, star, id], i) => {
    const size = sizeInAu(arcseconds) / CROWD_AU;
    const from = size * (1 - e * Math.cos(Math.PI * (0.25 + 0.7 * ((i * 0.618) % 1))));
    const { x, y, vx, vy } = pathAt(hole[0].mass, { q: size * (1 - e), e, from, angle: 1.9 * i, turn: i % 3 ? 1 : -1 });
    const way = i % 2 ? 1 : -1; // half of them are on their way in, half on their way out
    return shift(body(id, name, "star", star), 1, { x, y, vx: way * vx, vy: way * vy });
  })]);
}

const PHAETHON_TURN = 0.8; // which way the orbit of Phaethon points, any would do
const SMALL_TIDES = { radius: 0.16, inner: 0.06, sink: 0.012 }; // on a map this wide the usual ones would swallow the inner planets
const finished = (scene) => Object.freeze({ note: NOTE, group: "stars", ...scene });

// The Playground opens with it: our own system and a visitor that has not come.
export const PASSING_STAR = {
  id: "passing-star", au: 5, sizes: true, view: { x: 10, y: 7.5 }, rocks: { belt: 400 }, tides: SMALL_TIDES,
  hint: "What if a star flew through the Solar System? Drag it, or give it more mass.",
  about: "An invented visit by a red dwarf of 0.6 Suns, which passes between the orbits of Uranus and Saturn. Try it heavier, closer or slower and see which planets the Sun keeps. Nothing like this is expected: the closest visitor known, Gliese 710, will pass in about 1.3 million years some 13,000 times farther away than the Earth is from the Sun. Planets and asteroids are the real ones, at places of our choice.",
  source: ["Bailer-Jones 2022, close encounters from Gaia", arxiv("2207.06258")],
  note: "Published masses and orbits of the planets, drawn flat. The visiting star is invented.",
  bodies: inRestFrame(incoming(5, aroundSun(5, { earth: 4.6, mars: 5.8, jupiter: 3.6, saturn: 0.2, uranus: 2.2, neptune: 5.2 }),
    body("visitor", "Visitor", "star", { mass: 0.6, life: 0.3 }), { q: 14, e: 2.2, from: 52, angle: 1.1 }))
};

export const REAL_SYSTEMS = [
  {
    id: "solar-system", group: "planets", au: 5, sizes: true, view: { x: 9.6, y: 8 }, rocks: { belt: 400 }, tides: SMALL_TIDES,
    hint: "From Mercury to Pluto. Zoom in on a planet to see its moons, or tap the Earth, Mars, Jupiter, Saturn, Uranus, Neptune or Pluto to visit them. Halley's comet is on its way in.",
    about: "Eight planets, the dwarf planets Ceres and Pluto and Halley's comet, on orbits of real size and shape. Mercury needs 88 days for one turn, Neptune 165 years. Most of the space is empty: Neptune is 30 times farther from the Sun than Earth. In true proportion even the Sun would be smaller than a dot here, so sizes are only compared: a body a thousand times wider is drawn ten times wider. The dots are asteroids, most of them between Mars and Jupiter. Moons appear when you zoom in. They keep their real order and periods, but they are drawn much too close to their planets and on a clock of their own, two days per second at most, because Io would otherwise turn hundreds of times a second.",
    source: ["Planetary fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    bodies: incoming(5, aroundSun(5, {
      mercury: 0.6, venus: 2.6, earth: 4.6, mars: 5.8, ceres: 1.7, jupiter: 3.6, saturn: 0.2, uranus: 2.2, neptune: 5.2, pluto: 3.3
    }), known("halley"), { q: 0.587, e: 0.967, from: 20, angle: 1.2, turn: -1 })
  },
  {
    id: "inner-planets", group: "planets", au: 1, sizes: true, zone: true,
    hint: "Green: water could be liquid. Drag a planet in or out, or tap the Sun and play its life.",
    about: "Mercury, Venus, Earth and Mars. The green belt is where a planet with the right air could keep liquid water: from 0.95 to 1.68 times the distance of Earth. Temperatures assume air like Earth's. Real Venus is about 465 °C hot because of its thick carbon dioxide, and Mars has almost no air. As the Sun brightens, the belt moves outwards.",
    source: ["Kopparapu et al. 2014", arxiv("1404.5292")],
    bodies: aroundSun(1, { mercury: 0.6, venus: 2.6, earth: 4.6, mars: 5.8 })
  },
  {
    id: "earth-moon", group: "planets", au: 0.00257, sizes: true, sunlit: true, sun: true, sea: true, close: ["earth", "moon"], calm: EARTH, quick: 256, view: { x: 1.35, y: 1.25 },
    hint: "Drag the Moon closer: the sea rises, drawn far too high here. The yellow arrow points to the Sun, which pulls too.",
    about: "Earth and Moon at their true distance, 60 times the radius of the Earth. They start where they really were on 1 January 2000 at noon. The Sun is 390 times farther away than the Moon and still pulls on it more than twice as hard as the Earth does. It does not take the Moon away, because it pulls on the Earth almost as much, and both fall around it together. The small difference that is left makes the orbit wider, narrower and faster in turn, and it counts here: without it the Moon would be 57 degrees ahead after one year. With it the Moon agrees with the positions computed by NASA to a third of a degree after two years. Brought closer to the Earth than about 18,500 km, counted as a drop of fluid, the Moon would be torn apart and become a ring: press the button and try it. It is in no such danger in nature: it moves away from us by 3.8 cm a year. Earth and Moon are drawn too big, or they would be dots: the button True sizes shows them in the scale of their distance. The sea is shown as it would stand on a calm Earth covered by water, and drawn far too high: the Moon alone makes about half a meter between low and high water, the Sun a quarter. At new and full Moon they pull along one line, a spring tide; at half Moon they work against each other, a neap tide. At half its distance the Moon would raise the sea more than eight times as high. The clock runs 256 times faster here than on the large maps, because the Earth is so much lighter than the Sun.",
    source: ["Positions of Moon and Sun, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Masses, NASA JPL", "https://ssd.jpl.nasa.gov/astro_par.html", "Moon fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html", "Tides, NASA", "https://science.nasa.gov/moon/tides/", "Moon phases, NASA", "https://science.nasa.gov/moon/moon-phases/", "Coasts, Natural Earth", "https://github.com/nvkelso/natural-earth-vector", "Balbus, 2014, height of the tide", arxiv("1406.0323")],
    note: "Published masses, and the real start of 1 January 2000, drawn flat. The map looks from the north, like all maps here, so everything circles counterclockwise and the Arctic faces us. Day and night, the tilt of the Earth and the place of its continents are computed; colors and clouds are drawn. Real tides differ from coast to coast: shores, depth, friction and the turning of the Earth decide, and high water does not stand right under the Moon. The real orbit of the Moon is tilted by 5 degrees, so it mostly misses the shadow of the Earth; the map shows no eclipses. The pull of the other planets, the flattening of the Earth and the slow effect of the tides are left out.",
    bodies: aroundEarth(0.00257)
  },
  {
    id: "mars-moons", group: "planets", au: 0.00003, sizes: true, sunlit: true, flat: true, calm: MARS_IN_SUNS, quick: 8500, view: { x: 6.2, y: 5.8 },
    hint: "Phobos goes around Mars more than three times a day, faster than Mars turns. Deimos needs 30 hours.",
    about: "Two small dark moons, found by Asaph Hall in 1877. Phobos is about 22 km across and Deimos about 12, and both are lumpy like asteroids. They start where they really were on 1 January 2000 at noon. Phobos runs only 6,000 km above the ground. It overtakes the turning of Mars, so seen from there it rises in the west and sets in the east. Mars pulls it back a little, because the bulge that Phobos raises in the ground lags behind. So it sinks by 1.8 meters in a hundred years, says NASA, and in about 50 million years it will either crash into Mars or break up into a ring. This map does not play that: the fall is far too slow to be seen here. A drop of fluid as dense as Phobos would be torn apart closer than about 10,700 km, and Phobos already runs inside, at 9,400. It lasts because a body this small is held together by its firmness, not by its weight; so nothing here is torn apart. Mars is flattened, and along its equator it is a little longer one way than the other. Both change its pull, and both are counted; the second turns with Mars. Without the second Phobos would be some 20 degrees off after two years.",
    source: ["Positions of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Phobos, NASA", "https://science.nasa.gov/mars/moons/phobos/", "Mars fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html", "Lainey et al. 2021, moons and gravity of Mars", arxiv("2009.06482")],
    note: "Published masses, and the real start of 1 January 2000, drawn flat. Real orbits are tilted by 1 to 2 degrees. For two years Phobos stays within about a degree of its place at NASA, Deimos within half a degree. Left out are the finer details of the pull of Mars and the pull of the Sun; each would move them by a degree or two. The moons are drawn far too big, and their shape and the ground of Mars are invented. The clock runs 8,500 times faster here than on the large maps, because Mars is three million times lighter than the Sun.",
    bodies: aroundMars(0.00003)
  },
  {
    id: "jupiter-moons", group: "planets", au: 0.00282, sizes: true, sunlit: true, flat: true, close: ["jupiter", "io"], calm: JUPITER, quick: 32, view: { x: 5.4, y: 5 },
    hint: "Io goes around four times while Europa does it twice and Ganymede once. Select a moon, then drag it inside the dashed circle: it is torn apart.",
    about: "The four moons Galileo found in 1610, the first bodies known to circle something other than the Earth or the Sun. The inner three keep a rhythm of 1:2:4, so they never line up on one side. They start where they really were on 1 January 2000 at noon. Jupiter turns so fast that it is 7 percent wider across its middle than from pole to pole, and the extra pull of that belt counts here: without it Io would fall behind by half a turn within two years. Left alone, the four agree with the positions computed by NASA to a third of a degree after two years. Too close to Jupiter a moon is torn apart and becomes a ring: Io closer than about 124,000 km, counted as a drop of fluid. Large bodies are held together by their gravity and not by firmness; still, Io is mostly solid, and for loose rubble the estimates run from 111,000 down to 76,000 km, just above the clouds. Jupiter and the moons are drawn too big. The bands and the Great Red Spot sit where they belong, but the weather is drawn, not computed. The clock runs 32 times faster here than on the large maps, because Jupiter is a thousand times lighter than the Sun.",
    source: ["Positions of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Jupiter fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html", "Lari 2018, motion of the Galilean moons", arxiv("1802.07878")],
    note: "Published masses, and the real start of 1 January 2000, drawn flat. Real orbits are tilted by up to half a degree. The pull of the Sun and of small moons is left out.",
    bodies: aroundJupiter(0.00282)
  },
  {
    id: "saturn-moons", group: "planets", au: 0.00124, sizes: true, sunlit: true, flat: true, close: ["saturn", "titan"], calm: JUPITER, quick: 96, view: { x: 7.4, y: 7 },
    hint: "Enceladus, the second moon, goes around twice while Dione, the fourth, does it once. Zoom in on Saturn: there is a hexagon around its north pole.",
    about: "Six moons of Saturn, from little Mimas, which needs less than a day for a turn, to Titan, which is larger than Mercury. They start where they really were on 1 January 2000 at noon. Saturn is the flattest of the planets, and the extra pull of its bulge is counted: without it Mimas would be 20 degrees behind after only ten days. Saturn and its rings have their true size here; the moons are drawn too big. A moon that comes too close is torn apart: Titan closer than about 102,000 km, in the middle of the bright B ring, Mimas closer than about 121,000. The outer edge of the B ring is held by Mimas: a piece of ice there goes around about twice while Mimas does it once. Press Rhythm of the rings to see where this place is computed to be. How old the rings are is an open question: at most a few hundred million years, or several billion. Around the north pole, in the middle of the disc, runs a strong wind in the shape of a hexagon. Each of its sides is longer than the Earth is wide, and it turns once in 10 hours and 39 minutes. The clock runs 96 times faster here than on the large maps, because Saturn is 3,500 times lighter than the Sun.",
    source: ["Positions of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Saturn fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html", "Fortney et al. 2023, gravity of Saturn", arxiv("2304.09215"), "Rings fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html", "Charnoz et al. 2017, origin of rings", arxiv("1703.09741"), "Rings young: Estrada and Durisen, 2023", arxiv("2305.13609"), "Rings maybe old: Ricerchi and Crida, 2026", arxiv("2603.04102"), "Sánchez-Lavega et al. 2014, hexagon", arxiv("2402.06371"), "Saturn's north pole, NASA", "https://science.nasa.gov/photojournal/the-rose/"],
    note: "Published masses, and the real start of 1 January 2000, drawn flat. Real orbits are tilted by up to 1.6 degrees. Left out: Iapetus, whose orbit is tilted by 15 degrees, about 280 small moons, and the pull of the rings and of the Sun. The edges of the rings are measured, their colors, grooves and shadows are drawn. Nothing disturbs them here: how Mimas cleared the edge took far longer than this clock can show. We look straight down on them; the faint D, F, G and E rings are left out. In 2000 it was winter there and the north pole lay in the dark. The hexagon is shown as if in sunlight, in which the spacecraft Cassini saw it later, and it starts at a chosen angle. Bands and colors are drawn.",
    bodies: aroundSaturn(0.00124)
  },
  {
    id: "uranus-moons", group: "planets", au: 0.00065, sizes: true, sunlit: true, flat: true, close: ["uranus", "miranda"], calm: JUPITER, quick: 400, view: { x: 6.5, y: 6.2 },
    hint: "Here everything goes clockwise, and that is real: Uranus lies on its side, tipped a little past it. Zoom in to see its thin rings.",
    about: "The five large moons of Uranus, from little Miranda, 470 km across, to Titania, not half as wide as our Moon. They start where they really were on 1 January 2000 at noon. All maps here look down from the north side of the Solar System. The axis of Uranus is tilted by 98 degrees, so from this side the planet, its rings and its moons go around clockwise. How it was tipped over is not known; perhaps a body as large as the Earth struck it. Uranus bulges at its middle, and the extra pull of the bulge is counted: without it Miranda would be about 75 degrees off after two years. The planet and the places of its rings have their true size; the moons are drawn too big. A moon that comes too close is torn apart, counted as a drop of fluid: Miranda closer than about 64,000 km, outside of the main rings. The rings are narrow and very dark: they throw back less than 2 percent of the light. The widest, epsilon, is 20 to 96 km wide, most of the others only a few. Far outside lie two broad rings of fine dust, one reddish and one blue. The clock runs 400 times faster here than on the large maps, because Uranus is 23,000 times lighter than the Sun.",
    source: ["Positions of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Uranus fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranusfact.html", "Uranus: Facts, NASA", "https://science.nasa.gov/uranus/facts/", "French et al. 2024, gravity of Uranus from its rings", arxiv("2401.04634"), "Rings fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranringfact.html", "The bright pole of Uranus, NASA", "https://science.nasa.gov/missions/webb/nasas-webb-scores-another-ringed-world-with-new-image-of-uranus/"],
    note: "Published masses, and the real start of 1 January 2000, drawn flat. The orbit of Miranda is really tilted by 4.3 degrees, the others by almost nothing. For two years every moon stays within a degree of its place at NASA. Left out are the 24 smaller moons known, the pull of the rings and that of the Sun. The rings are drawn as round lines, much wider and brighter than they are, or nothing of them could be seen. The innermost ring, zeta, is left out. We look down on the north pole. In 2000 the Sun stood 31 degrees south of the equator and this pole lay in the dark; today it lies in the light. Then a bright cap forms around the pole, and it is drawn here. The colors are drawn too.",
    bodies: aroundUranus(0.00065)
  },
  {
    id: "neptune-moons", group: "planets", au: 0.0004, sizes: true, sunlit: true, flat: true, close: ["neptune", "triton"], calm: JUPITER, quick: 450, view: { x: 6.7, y: 6.4 },
    hint: "Triton, the large outer moon, really goes backwards: against little Proteus and against Neptune itself. Zoom in to see the thin rings.",
    about: "Neptune with its largest moon, Triton, and the second largest, Proteus. They start where they really were on 1 January 2000 at noon. Triton is the only large moon in the Solar System that goes around against the turning of its planet. So it was probably not born there: it may have circled the Sun once, like Pluto, until Neptune caught it. A study of 2011 shows how: Triton came as one of a pair, and the other one flew on. Its backward way has a price: the tides it raises on Neptune pull it slowly closer. A study of 2025 gives it about 28 billion years, far longer than the Sun will shine. You need not wait: bring Triton close and drag it inside the dashed circle. Counted as a drop of fluid it is torn apart at about 56,000 km, among the rings. Neptune bulges at its middle, and the extra pull of the bulge is counted: without it Proteus would be about 110 degrees off after two years. The planet and the places of its rings have their true size; the moons are drawn too big. The blue is pale on purpose: the famous deep blue pictures of 1989 were tuned to show the clouds. The real Neptune looks much like Uranus. The clock runs 450 times faster here than on the large maps, because Neptune is 19,000 times lighter than the Sun.",
    source: ["Positions of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Triton, NASA", "https://science.nasa.gov/neptune/moons/triton/", "Neptune: Facts, NASA", "https://science.nasa.gov/neptune/neptune-facts/", "Neptune fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html", "Nettelmann et al. 2013, gravity of Neptune", arxiv("1207.2309"), "Nogueira et al. 2011, capture of Triton", arxiv("1105.1179"), "Wang et al. 2025, tides and the future of Triton", "https://doi.org/10.1134/S0038094624601440", "Rings fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/nepringfact.html", "De Pater et al. 2018, the rings of Neptune", arxiv("1906.11728")],
    note: "Published masses, and the real start of 1 January 2000. That of Proteus is hardly known: the error is almost as large as the number. The map is flat, and Triton does not fit on it: its real orbit is tilted by 157 degrees, that is backwards and 23 degrees out of the plane of Proteus. Here it is tipped down into that plane. So its distance from Neptune is right, but not the one from Proteus. The bulge pulls less on such a tilted orbit; the average over one turn is counted. For two years both stay within a degree of their places at NASA. Left out are 14 smaller moons, among them Nereid on its long path of 360 days, the pull of the rings and that of the Sun. The rings are drawn much brighter than they are, the narrow ones wider. The ring Adams has brighter arcs that change: of the four seen in 1989 two were gone by 2009, so none are drawn. We look down on the north pole. It has lain in its winter night since about 1964 and will until about 2046, so nobody has a good picture of it: bands, clouds and the light are drawn.",
    bodies: aroundNeptune(0.0004)
  },
  {
    id: "pluto-moons", group: "planets", au: 0.0001, sizes: true, sunlit: true, pair: ["pluto", "charon"], calm: PLUTO_IN_SUNS, quick: 23000, view: { x: 5, y: 4.8 },
    hint: "Pluto and Charon circle a point in the empty space between them, marked with a cross. Zoom in to see it. Everything goes clockwise, and that is real.",
    about: "Two worlds that go around each other. Charon is half as wide as Pluto and has an eighth of its mass, so the point both circle, their common center of mass, lies about 2,130 km from the center of Pluto. Pluto itself reaches only 1,188 km. Both turn exactly as fast as they circle, so each always shows the other the same face, and from Pluto Charon hangs still in the sky. Four small moons, Styx, Nix, Kerberos and Hydra, go around both. For each turn of Charon they need about 3, 4, 5 and 6 times as long, close to a rhythm but not quite in one. How the pair came to be is open. The usual view is a giant collision; a study of 2025 finds it more likely that Pluto caught Charon. All start where they really were on 1 January 2000 at noon. Pluto lies on its side and turns backwards, so seen from the north side of the Solar System everything here goes clockwise. Pluto and Charon have their true size; the small moons are drawn far too big, or you would not see them. The clock runs 23,000 times faster here than on the large maps, because Pluto is 150 million times lighter than the Sun.",
    source: ["Positions of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/", "Charon, NASA", "https://science.nasa.gov/dwarf-planets/pluto/moons/charon/", "Pluto: Facts, NASA", "https://science.nasa.gov/dwarf-planets/pluto/facts/", "Giuppone et al. 2021, motion of the small moons", arxiv("2112.11972"), "Correia 2020, the pair after a collision", arxiv("2012.02576"), "Efroimsky et al. 2025, a caught Charon", arxiv("2511.17832"), "Weaver et al. 2016, the small moons", arxiv("1604.05366")],
    note: "Published masses, and the real start of 1 January 2000, drawn flat. For two years all five moons stay within 0.3 degrees of their places at NASA; the small ones are measured from the common center of mass. The masses of Styx and Kerberos are hardly known, but they are so light that nothing depends on them. No dashed circle here: the rule for tearing a moon apart is meant for a light body beside a heavy one, and Charon is too heavy for it. The four small moons turn much faster than they circle and lie on their sides, which a flat map cannot show. The pull of the Sun is left out. The pole of Pluto under our eyes has lain in its winter night since about 1988 and will until about 2108. The only spacecraft there came in 2015, so the ground and the light are drawn.",
    bodies: aroundPluto(0.0001)
  },
  {
    id: "asteroids", group: "planets", au: 2, sizes: true, view: { x: 3.3, y: 3.1 }, rocks: { belt: 900, chart: true },
    hint: "Jupiter herds them. Follow the blue groups ahead of it and behind it, and read the gaps in the chart.",
    about: "Most asteroids circle between Mars and Jupiter. Where an orbit would keep time with Jupiter, three turns to its one for example, its pull adds up and few are left: the Kirkwood gaps. Trojans, blue here, share the orbit of Jupiter 60 degrees ahead and behind. Hildas, orange, make three turns while it makes two and form a triangle. Real gaps took many millions of years to clear, so here they are there from the start, drawn a little too wide. Number and places of the dots are invented, and there are too many Hildas and Trojans.",
    source: ["Kirkwood gaps, NASA JPL", "https://ssd.jpl.nasa.gov/diagrams/mb_hist.html", "Hilda asteroids, Wikipedia", "https://en.wikipedia.org/wiki/Hilda_asteroid"],
    bodies: aroundSun(2, { earth: 4.6, mars: 5.8, vesta: 0.9, ceres: 2.7, jupiter: 5.9 })
  },
  {
    id: "meteors", group: "planets", au: 1, sizes: true, view: { x: 2.7, y: 2.5 },
    rocks: { stream: { count: 700, size: 1.271, e: 0.89, turn: PHAETHON_TURN }, near: { id: "Earth", reach: 0.07 } },
    hint: "Grains lost by the asteroid Phaethon circle with it. Watch Earth run into them.",
    about: "Every year in mid-December the Earth crosses a stream of grains, and they burn up in the air at about 35 km/s: the Geminids, one of the richest meteor showers. Most showers come from comets, this one from an asteroid. Each dot stands for a swarm of grains. The orbit is really tilted by 22 degrees and meets ours in December only; drawn flat, it is crossed twice a year. The stream is drawn wider than it is.",
    source: ["Geminids, NASA", "https://science.nasa.gov/solar-system/meteors-meteorites/geminids/"],
    bodies: incoming(1, aroundSun(1, { venus: 2.6, earth: 4.6 }), known("phaethon"), { q: 0.14, e: 0.89, from: 2.2, angle: PHAETHON_TURN })
  },
  {
    id: "mercury", group: "planets", au: 1, watch: "Mercury", solver: "einstein", view: { x: 0.52, y: 0.5 },
    compare: "The two stay on top of each other: the difference is far too small to see. Read both numbers below.",
    hint: "The turn is far too small to see. Read it at the bottom, then try the other two kinds of gravity.",
    about: "Every century the orbit of Mercury turns by 575 arcseconds, less than a sixth of a degree. The pull of the other planets explains 532 of them. The missing 43 puzzled astronomers for half a century, until Einstein's new theory gave exactly this number in 1915. Here Mercury is alone with the Sun, so only Einstein's part is left. Newton, precise gives zero. The simple Newton of this sandbox turns the orbit too, but by an error of its own, more than a hundred times larger and the wrong way.",
    source: ["Park et al. 2017, ranging to MESSENGER", "https://dspace.mit.edu/bitstream/handle/1721.1/109312/Park-2017-Precession%20of%20Mercury%27s%20Perihelion%20f.pdf?sequence=1"],
    bodies: inRestFrame(aroundSun(1, { mercury: 0.6 }))
  },
  {
    id: "comets", group: "planets", au: 1, sizes: true, view: { x: 6.2, y: 5.6 },
    hint: "67P will be back in six years. 3I/ATLAS never will. Watch the tails near the Sun.",
    about: "67P/Churyumov-Gerasimenko circles the Sun every 6.4 years; Rosetta flew with it from 2014 to 2016. 3I/ATLAS came from another star and passed the Sun in October 2025, against the direction of the planets. Here the tails point away from the Sun: blue gas straight, pale dust bent. Seen from Earth, a dust tail can seem to point at the Sun. Their length is drawn, not to scale. The mass of 3I/ATLAS is a guess, and the push of its own gas is left out.",
    source: ["Orbit of 3I/ATLAS, 2025", arxiv("2507.15755"), "67P, Wikipedia", "https://en.wikipedia.org/wiki/67P/Churyumov%E2%80%93Gerasimenko", "Comets, an overview, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Comets_an_overview"],
    bodies: incoming(1, incoming(1, aroundSun(1, { earth: 1.2, mars: 3.4, jupiter: 5.3 }), known("comet-67p"), { q: 1.243, e: 0.641, from: 3.6, angle: 0.5 }),
    comet("3I/ATLAS", 5, 1.3, 7e9), { q: 1.356, e: 6.14, from: 6, angle: 2.2, turn: -1 })
  },
  {
    id: "sirius", au: 15,
    hint: "The brightest star in the night sky is two stars.",
    about: "Sirius B was predicted in 1844 from the wobble of Sirius A and seen in 1862. It is a white dwarf: about one Sun of mass in a ball the size of Earth. One orbit takes 50 years.",
    source: ["Bond et al. 2017, Hubble", arxiv("1703.10625")],
    bodies: orbit(15, body("sirius-a", "Sirius A", "star", { mass: 2.063, life: 0.3, named: "sirius-a" }), body("sirius-b", "Sirius B", "white-dwarf", { mass: 1.018, temperature: 25000 }), { days: 50.1284 * 365.25, e: 0.59142 })
  },
  {
    id: "kepler-16", group: "planets", au: 1, zone: true,
    hint: "A planet with two suns, like Tatooine. Drag it closer in.",
    about: "In 2011 the Kepler telescope confirmed a planet about the size of Saturn that circles two stars at once. Its year lasts about 226 days. The 229 days that are often quoted hold only for one moment: the pull of two moving suns changes the orbit all the time.",
    source: ["Doyle et al. 2011, Kepler", arxiv("1109.3432"), "Leung and Lee, 2013, on its year", "https://arxiv.org/abs/1212.2545"],
    // Published for one moment, 15 January 2010. With the stars elsewhere on their orbit the same numbers give a year of 220 to 227 days.
    note: "Published masses, periods and shapes, drawn flat. Real orbits are tilted. The scene starts where the paper puts the stars and the planet on 15 January 2010.",
    bodies: orbit(1,
      orbit(1, body("a", "Kepler-16 A", "star", { mass: 0.6897, life: 0.25 }), body("b", "Kepler-16 B", "star", { mass: 0.2026, life: 0.25 }), { days: 41.0792, e: 0.1594, nearest: 263.464, place: 92.352 }),
      body("planet", "Kepler-16 b", "gas", { mass: 0.333 * JUPITER, temperature: 188 }), { days: 228.776, e: 0.0069, nearest: 318, place: 106.51 })
  },
  {
    id: "trappist-1", group: "planets", au: 0.1, zone: true,
    hint: "Seven planets packed around a tiny star.",
    about: "All seven planets are about as big as Earth or smaller, and all orbit far closer than Mercury does around the Sun. Their years last from 1.5 to 19 days and keep near-simple ratios, like notes in a chord. Planets e, f and g could have oceans, if their air is like that of Earth.",
    source: ["Agol et al. 2021", arxiv("2010.01074"), "Gillon et al., 2017", "https://arxiv.org/abs/1703.01424"],
    // A red dwarf a few billion years old has hardly begun its life.
    bodies: planets(0.1, body("star", "TRAPPIST-1", "star", { mass: 0.0898, life: 0.222 }), [
      ["b", 1.374, 1.510826, 0], ["c", 1.308, 2.421937, 2.1], ["d", 0.388, 4.049219, 4.4], ["e", 0.692, 6.101013, 1.2],
      ["f", 1.039, 9.20754, 5.4], ["g", 1.321, 12.352446, 3.2], ["h", 0.326, 18.772866, 0.6]
    ].map(([name, mass, days, angle]) => [name, "rocky", mass * EARTH, days, angle]))
  },
  {
    id: "pulsar-planets", group: "planets", au: 0.5,
    hint: "Three planets around a dead star.",
    about: "PSR B1257+12 has the first planets confirmed outside the Solar System, announced in 1992. Tiny shifts in the pulsar's ticking gave them away. They probably formed after the supernova.",
    source: ["Konacki & Wolszczan 2003", arxiv("astro-ph/0305536")],
    bodies: planets(0.5, body("pulsar", "PSR B1257+12", "pulsar", { mass: 1.4, named: "psr-b1257" }), [
      ["b", "rocky", 0.02 * EARTH, 25.262, 0], ["c", "rocky", 4.3 * EARTH, 66.5419, 2.4], ["d", "rocky", 3.9 * EARTH, 98.2114, 4.5]
    ])
  },
  {
    id: "triple-star", au: 0.15,
    hint: "Two stars circle each other while a third circles both.",
    about: "TIC 290061484, reported in 2024 from NASA's TESS data, had the shortest outer orbit of any known triple star: 24.5 days. The inner pair takes 1.8 days. Drawn here with circular orbits; a distant fourth star is left out.",
    source: ["Kostov et al. 2024, TESS", arxiv("2410.01711")],
    bodies: orbit(0.15,
      orbit(0.15, body("aa", "Star Aa", "star", { mass: 6.85, life: 0.35 }), body("ab", "Star Ab", "star", { mass: 6.11, life: 0.35 }), { days: 1.8 }),
      body("b", "Star B", "star", { mass: 7.9, life: 0.35 }), { days: 24.5, angle: 2 })
  },
  {
    id: "cygnus-x1", au: 0.1,
    tides: { radius: 0.42, inner: 0.09, sink: 0.11, donor: ["star", "hole"], start: 0.35 },
    hint: "A blue supergiant feeding a black hole.",
    about: "This X-ray source was found in 1964 and became the first widely accepted black hole. Gas blown off the star falls in, heats up and shines in X-rays. The two are four times closer to each other than the Earth is to the Sun. The gas here is a drawing: masses do not change.",
    source: ["Miller-Jones et al. 2021", arxiv("2102.09091"), "Cygnus X-1, Wikipedia", "https://en.wikipedia.org/wiki/Cygnus_X-1"],
    bodies: orbit(0.1, body("star", "Blue supergiant", "star", { mass: 40.6, life: 0.7 }), body("hole", "Cygnus X-1", "black-hole", { mass: 21.2, named: "cygnus-x1" }), { days: 5.6, e: 0.0189 })
  },
  {
    id: "gaia-bh1", au: 1,
    hint: "A Sun-like star circling something dark.",
    about: "Reported in 2022: the Gaia telescope saw a star wobble around nothing visible. The black hole swallows almost no gas: neither X-rays nor radio waves were found. Here its disc is drawn faintly, so that you can find it. It is about 1,600 light-years away.",
    source: ["Nagarajan et al. 2024", arxiv("2312.05313"), "El-Badry et al., 2022", "https://arxiv.org/abs/2209.06833"],
    bodies: orbit(1, body("hole", "Gaia BH1", "black-hole", { mass: 9.27, life: 0.94, named: "gaia-bh1" }), body("star", "Star", "star", { mass: 0.93, life: 0.4 }), { days: 185.387, e: 0.4323 })
  },
  {
    id: "hulse-taylor", au: 0.01, watch: "companion",
    compare: "The two stay on top of each other: the difference is far too small to see. Read both numbers below.",
    hint: "Two neutron stars, one orbit every 7.75 hours.",
    about: "Found in 1974. The orbit shrinks as fast as Einstein's gravitational waves require, to within 0.2%. The discovery earned the 1993 Nobel Prize. Here it never shrinks, because nothing on this map carries energy away. But choose Einstein's correction under Tools and the orbit turns by 4.2 degrees per year, as observed: 35,000 times faster than Mercury's.",
    source: ["Weisberg & Huang 2016", arxiv("1606.02744"), "Nobel laureates in physics, Wikipedia", "https://en.wikipedia.org/wiki/List_of_Nobel_laureates_in_Physics"],
    bodies: orbit(0.01, body("pulsar", "PSR B1913+16", "pulsar", { mass: 1.438, named: "psr-b1913" }), body("companion", "Neutron star", "neutron", { mass: 1.39 }), { days: 0.322997, e: 0.61713 })
  },
  {
    id: "galactic-center", group: "core", au: 5, watch: "s2",
    // Wider than usual: closer in, one step of the clock would jump over the edge.
    tides: { radius: 12, inner: 4.4, sink: 0.012 },
    compare: "They part slowly, by a few percent of the orbit in twenty turns. Raise the speed and read both numbers below.",
    hint: "Stars racing around the giant black hole in the middle of our Galaxy.",
    about: "The black hole Sagittarius A* weighs 4.3 million Suns. The star S2 goes around it in 16 years. In May 2018 it passed only 120 times farther than the Earth is from the Sun, at almost 3% of the speed of light. Following such stars for decades earned a share of the 2020 Nobel Prize. The masses of the stars are rough. Choose Einstein's correction under Tools, and the orbit of S2 turns by 12 arcminutes each time, as the GRAVITY telescope measured in 2020.",
    source: ["GRAVITY Collaboration 2022", arxiv("2112.07478"), "The turn of 2020", arxiv("2004.07187"), "Nobel laureates in physics, Wikipedia", "https://en.wikipedia.org/wiki/List_of_Nobel_laureates_in_Physics"],
    // Published sizes in AU at 8,277 parsecs, and shapes; the periods follow from the mass of the hole.
    bodies: [["s2", "S2", YOUNG(14), 1034.2, 0.884, 0.5], ["s38", "S38", OLD, 1179.8, 0.818, 2.7], ["s55", "S55", YOUNG(10), 864.1, 0.722, 4.6]].reduce(
      (bodies, [id, name, star, size, e, angle]) => orbit(5, bodies, body(id, name, "star", star), { days: periodDays(5, size / 5, 4.3e6), e, angle }),
      body("hole", "Sagittarius A*", "supermassive", { mass: 4.3e6, named: "sagittarius-a" }))
  },
  {
    id: "rosette", group: "core", au: 0.3, watch: "star", solver: "einstein", trail: 4000, calm: 1e6,
    tides: { radius: 5, inner: 2.4, sink: 0.012 },
    crowd: { rings: [8, 11, 14.5, 18].map((size) => ({ count: 48, size: size / 0.3, e: 0.55, turn: 0.5 })) },
    compare: "By Newton the ellipse stays where it is, by Einstein it turns. The two also need slightly different times for one turn, so one runs ahead.",
    hint: "Orbits that never close. Choose Newton, precise and they become plain ellipses.",
    about: "What Einstein does to an orbit, seen with the eye. An invented star circles the black hole of our Galaxy 70 times closer than S2, at up to 13% of the speed of light. Each time around, its orbit turns by about six degrees. The faint stars are strung along four more orbits, all pointing the same way at first. The closer to the hole, the faster an orbit turns, so the four fan out; by Newton they would point the same way for ever. The speed of light is the real one, nothing is exaggerated but the places of the stars. This close the first correction is itself off by a few percent. The hole is drawn much larger than it is. No star is known on such an orbit.",
    source: ["GRAVITY Collaboration 2020, the orbit of S2 turns", arxiv("2004.07187")],
    note: "The black hole has its published mass. The stars and their orbits are invented.",
    bodies: orbit(0.3, body("hole", "Sagittarius A*", "supermassive", { mass: 4.3e6, named: "sagittarius-a" }), body("star", "Invented star", "star", { mass: 1, life: 0.4 }), { days: periodDays(0.3, 15 / 0.3, 4.3e6), e: 0.7, angle: 0.5 })
  },
  {
    id: "star-crowd", group: "core", au: CROWD_AU, view: { x: 480, y: 380 },
    calm: 5e4, heavy: 4.3e6, // a slower clock: S14 rushes past the hole
    tides: { radius: 2.2, inner: 0.9, sink: 0.012 }, // S14 has to get through
    crowd: { count: 320, reach: 420 }, names: ["hole", "s2", "s14"],
    hint: "Sixteen real stars and a swarm of faint ones. Delete the black hole and see who stays.",
    about: "The stars with names follow their published orbits. S14 dives to about 57 times the distance from the Earth to the Sun and rushes past at almost 4% of the speed of light. Most of the bright ones are young and blue, S21, S24 and S38 are old and red. The small points stand for old faint stars, which crowd toward the hole. Real orbits are tilted in all directions; here they lie flat, and where each star starts, which way it goes and the number of points are invented. With Einstein's correction every orbit turns, but here by less than one degree each time around, too little for the eye: Rosette shows it.",
    source: ["Gillessen et al., 2017", arxiv("1611.09144")],
    bodies: crowdOfStars()
  }
].map(finished);

// No longer a tab, but links to it still open.
export const RETIRED = [
  {
    id: "black-holes", au: 0.005,
    hint: "The pair behind the first gravitational waves ever caught.",
    about: "On 14 September 2015 LIGO heard holes of 36 and 29 Suns merge into one of 62. Three Suns of mass left as gravitational waves. Shown roughly 9,000 years earlier, a million kilometres apart: that distance is our choice. Waves this slow are what LISA is built for, three spacecraft planned for launch in 2035. Gravity here is Newton's, so they never meet. See Black hole merger in Events for the end.",
    source: ["LIGO and Virgo 2016", arxiv("1602.03839")],
    bodies: orbit(0.005, body("a", "Hole A", "black-hole", { mass: 36 }), body("b", "Hole B", "black-hole", { mass: 29 }), { days: 0.02476 })
  }
].map(finished);

