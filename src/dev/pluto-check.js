// Headless check of the world of Pluto: a pair around a point in empty space, four small moons around both, against positions computed by NASA.
// Run: node src/dev/pluto-check.js
import { KINDS, createObject, describe } from "../objects/catalog.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { dangerFor } from "../simulation/breakup.js";
import { radiusOnMap } from "../simulation/contact.js";
import { addBody, moveBody } from "../simulation/edit.js";
import { MOONS } from "../simulation/moons.js";
import { moveBodies } from "../simulation/mover.js";
import { moonOfPluto } from "../simulation/pluto-start.js";
import { roundOrbits } from "../simulation/round.js";
import { tidesFor } from "../simulation/rules.js";
import { DEGREES, check, comparing, drawnOn, from as fromCenter, named, told, turn, worldOf } from "./shared/moons.js";

const NAMES = ["Charon", "Styx", "Nix", "Kerberos", "Hydra"];
// NASA JPL Horizons, ephemeris PLU060: day after 1 January 2000, noon; for each moon its direction in degrees along the equator of
// Pluto, seen from the north side of the Solar System, and its distance in km. Charon from the center of Pluto, the small moons
// from the common center of mass. The start of the scene is not among them.
const NASA = [
  [1, [[-0.476, 19599], [151.180, 42366], [-106.434, 48543], [81.020, 57897], [117.782, 64363]]],
  [10, [[-147.744, 19593], [-9.109, 42330], [122.765, 48617], [-19.360, 57713], [32.205, 64594]]],
  [100, [[179.618, 19593], [-176.398, 42718], [-100.220, 48587], [53.177, 57898], [-95.198, 65059]]],
  [365, [[3.562, 19599], [131.897, 42233], [21.048, 48865], [-32.270, 57818], [-72.902, 65011]]],
  [730, [[-48.750, 19597], [94.684, 42228], [134.659, 48640], [-157.266, 57565], [88.198, 64430]]]
];

const world = worldOf("pluto-moons");
const { map, start, usual, days, KM } = world;
const centerOf = (bodies) => {
  const mass = bodies.reduce((sum, body) => sum + body.mass, 0);
  const mean = (key) => Object.fromEntries(["x", "y"].map((axis) => [axis, bodies.reduce((sum, body) => sum + body.mass * body[key][axis], 0) / mass]));
  return { position: mean("position"), velocity: mean("velocity") };
};
const pairOf = (bodies) => centerOf([named(bodies, "Pluto"), named(bodies, "Charon")]);
const from = (center, body) => fromCenter(center, body, KM);
const seen = (bodies, name) => from(name === "Charon" ? named(bodies, "Pluto") : pairOf(bodies), named(bodies, name));
const compare = comparing(world, NAMES, NASA, seen, 4);

for (const { id, name } of SOLVERS) {
  const { worst, bodies } = compare({ ...map, solver: id }, 730);
  check(`${name}: all five moons are where NASA has them, for two years`, worst.every(({ angle, km }) => angle < 0.3 && km < 1e-3), `degrees ${told(NAMES, worst, 3)}`);
  const { position } = centerOf(bodies);
  check(`${name}: the common center of mass does not drift`, Math.hypot(position.x, position.y) * KM < 0.01, `${(1000 * Math.hypot(position.x, position.y) * KM).toExponential(1)} m`);
}
{
  // Computed from masses and places, not typed in.
  const [pluto, charon] = ["Pluto", "Charon"].map((name) => named(start, name));
  const away = from(pairOf(start), pluto).km;
  check("the center of mass lies about 2,130 km from the center of Pluto, outside of it", Math.abs(away - 2132) < 2 && away > 1.7 * radiusOnMap(pluto, map.au) * KM, away.toFixed(0));
  check("Charon has an eighth of the mass of Pluto", Math.abs(charon.mass / pluto.mass - 106.1 / 869.326) < 1e-5, (pluto.mass / charon.mass).toFixed(2));
  check("Pluto is turned over once: north stays with x, the other two change sign", (() => { const at = moonOfPluto("charon", 1, 1); return at.x > 0 && at.y > 0 && at.x * at.vy - at.y * at.vx < 0; })());
}
{
  // Directions, on the map of its own and after the visitor has changed something.
  const later = moveBodies(start, usual, map);
  check("everything goes clockwise, on this map and as a small sign on the large one", NAMES.every((name) => seen(start, name).sense === -1 && turn(seen(later, name).angle - seen(start, name).angle) < 0) && describe(named(start, "pluto").object).turn < 0 && MOONS.pluto.large.every(([, , period]) => period < 0));
  const [center, nix] = [pairOf(start), named(start, "nix")];
  const places = [[3.2, 1], [-2, 2.6], [1.2, -3.8]].map(([x, y]) => ({ x: center.position.x + x, y: center.position.y + y }));
  const kept = places.map((place) => {
    const [dragged, added] = [moveBody(start, nix.id, place), addBody(start, createObject("asteroid", { mass: nix.mass }), place)];
    return [[dragged, (bodies) => named(bodies, "nix")], [added, (bodies) => bodies.at(-1)]].map(([bodies, find]) => {
      const [first, ways] = [from(pairOf(bodies), find(bodies)).km, []];
      let far = 0;
      for (let i = 0; i < 6000; i += 1) {
        bodies = moveBodies(bodies, 60 / days / 6000, map);
        const now = from(pairOf(bodies), find(bodies));
        far = Math.max(far, Math.abs(now.km / first - 1));
        ways.push(now.sense);
      }
      return { far, fits: ways.every((way) => way === -1) };
    });
  }).flat();
  check("a small moon dragged or added here circles both, clockwise, and stays for two months", kept.every(({ far, fits }) => fits && far < 0.15), kept.map(({ far }) => `${(100 * far).toFixed(0)}%`).join());
  const round = roundOrbits(start).bodies;
  check("Round orbits keeps the direction of all", NAMES.every((name) => seen(round, name).sense === -1));
  check("Pluto and Charon turn as fast as they circle, so each shows the other one face", ["pluto", "charon"].every((name) => Math.abs(describe(named(start, name).object).turn / 24 / -SOLAR_SYSTEM.charon.days - 1) < 1e-3));
  // Poles of Weaver et al. 2016 against the north pole of the ecliptic, right ascension and declination in degrees.
  const POLES = { styx: [196, 61], nix: [350, 42], kerberos: [222, 72], hydra: [257, -24], pluto: [132.993, -6.163] };
  const along = ([a, d]) => { const [b, c] = [270 / DEGREES, 66.561 / DEGREES]; return Math.sin(d / DEGREES) * Math.sin(c) + Math.cos(d / DEGREES) * Math.cos(c) * Math.cos(a / DEGREES - b); };
  check("the small moons turn the way their measured poles say", Object.entries(POLES).every(([id, pole]) => Math.sign(along(pole)) === Math.sign(describe(createObject(SOLAR_SYSTEM[id].kind, SOLAR_SYSTEM[id].kind === "rocky" ? { ...named(start, id).object } : named(start, id).object)).turn)));
}
{
  // GM in km3/s2 and radius in km, NASA JPL. GM = 6.6743e-20 km3/(kg s2) times the mass.
  const JPL = { charon: [106.1, 606], styx: [0.0000405, 5.2], nix: [0.001496, 18], kerberos: [0.00006038, 6], hydra: [0.00201, 18.5] };
  const off = Object.entries(JPL).filter(([id, [gm, km]]) => {
    const { earths, tonnes, km: own } = SOLAR_SYSTEM[id];
    const mine = earths ? earths * 398600.4418 : tonnes * 1e12 * 6.6743e-20;
    const body = named(start, id);
    return Math.abs(mine / gm - 1) > 1e-3 || own !== km || Math.abs(radiusOnMap(body, map.au) * KM / km - 1) > 1e-3 || Math.abs(body.mass * 132712440041.94 / gm - 1) > 2e-3;
  });
  check("every moon has its published size and mass, also on the map", !off.length && Math.abs(named(start, "pluto").mass * 132712440041.94 / 869.326 - 1) < 1e-9 && KINDS.asteroid !== undefined, off.map(([id]) => id).join());
  const tides = tidesFor(map, false);
  check("no dashed circle: Charon is too heavy for the rule, the others too small", start.every(({ id }) => !dangerFor({ ...map, bodies: start, tides }, id)));
}
{
  // What the plain drawing puts on the map.
  const drawn = (zoom, dots = 1, bodies = start) => {
    const { arcs, words } = drawnOn(map, bodies, zoom, { dots, middle: centerOf(bodies).position });
    const radii = Object.fromEntries(["pluto", ...NAMES].map((name) => {
      const { position } = named(bodies, name);
      return [name.toLowerCase(), arcs.filter(({ x, y }) => Math.hypot(x - 500 * dots - position.x * zoom, y - 300 * dots + position.y * zoom) < 0.01).map(({ r }) => r)];
    }));
    return { radii, words };
  };
  const has = (list, r) => list.some((item) => Math.abs(item / r - 1) < 1e-3);
  const [near, far, fine] = [drawn(400), drawn(45), drawn(400, 2)];
  check("Pluto and Charon have their true size as soon as it can be seen, the small moons are dots", has(near.radii.pluto, 1188.3 / KM * 400) && has(near.radii.charon, 606 / KM * 400) && has(near.radii.nix, 1.9) && has(fine.radii.nix, 3.8) && has(far.radii.charon, 3), JSON.stringify([near, far, fine].map(({ radii }) => [radii.pluto, radii.charon, radii.nix].map((list) => list.map((r) => Number(r.toFixed(2)))))));
  const wordOf = ({ words }) => words.find(([text]) => text === "center of mass");
  const upside = start.map((body) => ({ ...body, position: { x: -body.position.x, y: -body.position.y } }));
  const [word, other] = [wordOf(near), wordOf(drawn(400, 1, upside))]; // half a turn later it stands on the other side of the mark
  check("close up the common center of mass has a name, at its place, and nothing covers it", Boolean(word) && Math.hypot(word[1] - 500, word[2] - 300) < 20 && [[word, start], [other, upside]].every(([at, bodies]) => (at[2] - 300) * named(bodies, "pluto").position.y > 0) && !far.words.some(([text]) => text === "center of mass") && from(pairOf(start), named(start, "pluto")).km > 1188.3);
}
