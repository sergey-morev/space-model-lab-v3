// A planet that turns fast is wider at its middle, and that pulls a little more on everything above its equator:
// the term J2 of its gravity. Every orbit on such a map lies above the equator, because the map is flat.
// On top of the chosen way to compute gravity, half a push before each step and half after it. The bodies pull back.
// Saturn is flatter still, and Mimas is close: there the next term of the series, J4, counts too.
// Published: J2, J4 and the radius they belong to (docs/SOURCES.md). Another planet needs one more line here.
import { AU_KM } from "../config.js";

const FLATTENED = Object.freeze({
  jupiter: { j2: 0.014736, km: 71492 },
  saturn: { j2: 0.016290573, j4: -0.000935314, km: 60330 }
});

// For the rules of a map: how strong and how wide each such planet is, in units of the map.
export const flatOn = (au) => Object.fromEntries(Object.entries(FLATTENED).map(([named, { km, ...terms }]) => [named, { ...terms, wide: km / AU_KM / au }]));

const shapeOf = (planet, flat) => (Object.hasOwn(flat, planet.object?.named ?? "") ? flat[planet.object.named] : null);

function push(bodies, flat, time) {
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
      const velocity = speeds.get(body);
      velocity.x -= planet.mass * share * x;
      velocity.y -= planet.mass * share * y;
      own.x += body.mass * share * x;
      own.y += body.mass * share * y;
    }
  }
  return speeds ? bodies.map((body) => ({ ...body, velocity: speeds.get(body) })) : bodies;
}

// step: moves the bodies by the chosen gravity alone.
export const moveFlat = (bodies, dt, flat, step) => push(step(push(bodies, flat, dt / 2)), flat, dt / 2);

export function flatEnergy(bodies, flat) {
  let energy = 0;
  for (const planet of bodies) {
    const shape = shapeOf(planet, flat);
    if (!shape) continue;
    for (const body of bodies) {
      if (body === planet) continue;
      const far = Math.max(Math.hypot(body.position.x - planet.position.x, body.position.y - planet.position.y), shape.wide);
      energy -= 0.5 * shape.j2 * shape.wide ** 2 * planet.mass * body.mass / far ** 3;
      if (shape.j4) energy += 0.375 * shape.j4 * shape.wide ** 4 * planet.mass * body.mass / far ** 5;
    }
  }
  return energy;
}
