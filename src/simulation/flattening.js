// A planet that turns fast is wider at its middle, and that pulls a little more on everything above its equator:
// the term J2 of its gravity. Every orbit on such a map lies above the equator, because the map is flat.
// On top of the chosen way to compute gravity, half a push before each step and half after it. The bodies pull back.
// Saturn is flatter still, and Mimas is close: there the next term of the series, J4, counts too. For Uranus and Neptune both are published together; the second one hardly matters.
// Mars is also longer one way along its equator than the other, the terms C22 and S22.
// That lump turns with the planet, pulls sideways as well and trades a little energy with the moons.
// Published: all terms and the radius they belong to (docs/SOURCES.md). Another planet needs one more line here.
import { AU_KM } from "../config.js";
import { daysPerUnit } from "./real-systems.js";

const FLATTENED = Object.freeze({
  jupiter: { j2: 0.014736, km: 71492 },
  saturn: { j2: 0.016290573, j4: -0.000935314, km: 60330 },
  uranus: { j2: 0.003509291, j4: -0.000035522, km: 25559 },
  // Triton runs far from the plane of the equator: there the bulge pulls less, on average over one turn (3 cos^2 of the tilt - 1) / 2 of it.
  neptune: { j2: 0.00340843, j4: -0.0000334, km: 25225, tilted: { triton: 156.83 } },
  // zero: the direction of longitude 0 in degrees when the maps start, 1 January 2000 at noon. hours: one turn.
  mars: { j2: 0.001956609, km: 3396, lump: { c22: -0.0000546304, s22: 0.0000315903, zero: 176.968, hours: 24.622962 } }
});

const weakOn = (tilted) => Object.fromEntries(Object.entries(tilted).map(([moon, tilt]) => [moon, (3 * Math.cos(tilt * Math.PI / 180) ** 2 - 1) / 2]));

// The lump as one strength, the direction of its long side at the start, and its turning per unit of time of the map.
const lumpOn = ({ c22, s22, zero, hours }, au) => ({
  size: Math.hypot(c22, s22), first: zero * Math.PI / 180 + Math.atan2(s22, c22) / 2, spin: 48 * Math.PI / hours * daysPerUnit(au)
});

// For the rules of a map: how strong and how wide each such planet is, in units of the map.
export const flatOn = (au) => Object.fromEntries(Object.entries(FLATTENED).map(([named, { km, lump, tilted, ...terms }]) =>
  [named, { ...terms, wide: km / AU_KM / au, ...(lump && { lump: lumpOn(lump, au) }), ...(tilted && { weak: weakOn(tilted) }) }]));

const shapeOf = (planet, flat) => (Object.hasOwn(flat, planet.object?.named ?? "") ? flat[planet.object.named] : null);

// How much of the pull of the bulge a body feels: all of it, unless its real orbit is far from the equator.
const partOf = (shape, body) => shape.weak?.[body.object?.named] ?? 1;

// clock: how long the map has been running. when.work, if there is one, collects the energy the lump has brought in.
function push(bodies, flat, time, clock, when) {
  let speeds = null;
  for (const planet of bodies) {
    const shape = shapeOf(planet, flat);
    if (!shape) continue;
    speeds ??= new Map(bodies.map((body) => [body, { ...body.velocity }]));
    const own = speeds.get(planet);
    for (const body of bodies) {
      if (body === planet) continue;
      const x = body.position.x - planet.position.x;
      const y = body.position.y - planet.position.y;
      const square = x * x + y * y;
      if (square < shape.wide ** 2) continue; // below the clouds the formula ends
      let share = 1.5 * shape.j2 * shape.wide ** 2 * time / (square * square * Math.sqrt(square));
      if (shape.j4) share *= 1 - 1.25 * shape.j4 / shape.j2 * shape.wide ** 2 / square;
      share *= partOf(shape, body);
      const velocity = speeds.get(body);
      velocity.x -= planet.mass * share * x;
      velocity.y -= planet.mass * share * y;
      own.x += body.mass * share * x;
      own.y += body.mass * share * y;
      if (shape.lump) pushLump(shape, planet, own, body, velocity, { x, y, square }, time, clock, when);
    }
  }
  return speeds ? bodies.map((body) => ({ ...body, velocity: speeds.get(body) })) : bodies;
}

// The lump pulls inwards above its long side, outwards above the short one, and sideways in between.
function pushLump({ lump, wide }, planet, own, body, velocity, { x, y, square }, time, clock, when) {
  const angle = 2 * (Math.atan2(y, x) - lump.first - lump.spin * clock);
  const strength = 3 * lump.size * wide ** 2 * time / (square * square * Math.sqrt(square));
  const [inwards, along] = [3 * strength * Math.cos(angle), -2 * strength * Math.sin(angle)];
  const [u, v] = [-inwards * x - along * y, -inwards * y + along * x];
  const kick = (speed, mass, share) => {
    const [du, dv] = [share * u, share * v];
    if (when.work !== undefined) when.work += mass * (du * (speed.x + du / 2) + dv * (speed.y + dv / 2));
    speed.x += du;
    speed.y += dv;
  };
  kick(velocity, body.mass, planet.mass);
  kick(own, planet.mass, -body.mass);
}

// step: moves the bodies by the chosen gravity alone. clock: how long the map has been running before this step.
export const moveFlat = (bodies, dt, flat, step, clock = 0, when = {}) => push(step(push(bodies, flat, dt / 2, clock, when)), flat, dt / 2, clock + dt, when);

// Without the lump: it turns, so it has no energy of its own that stays. when.work above counts what it does.
export function flatEnergy(bodies, flat) {
  let energy = 0;
  for (const planet of bodies) {
    const shape = shapeOf(planet, flat);
    if (!shape) continue;
    for (const body of bodies) {
      if (body === planet) continue;
      const far = Math.max(Math.hypot(body.position.x - planet.position.x, body.position.y - planet.position.y), shape.wide);
      const part = partOf(shape, body);
      energy -= part * 0.5 * shape.j2 * shape.wide ** 2 * planet.mass * body.mass / far ** 3;
      if (shape.j4) energy += part * 0.375 * shape.j4 * shape.wide ** 4 * planet.mass * body.mass / far ** 5;
    }
  }
  return energy;
}
