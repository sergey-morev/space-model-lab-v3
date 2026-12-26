// A planet that turns fast is wider at its middle, and that pulls a little more on everything above its equator:
// the term J2 of its gravity. Every orbit on such a map lies above the equator, because the map is flat.
// On top of the chosen way to compute gravity, half a push before each step and half after it. The bodies pull back.
// Published: J2 and the width of the planet (docs/SOURCES.md). Another planet needs one more line here.
import { AU_KM } from "../config.js";

const FLATTENED = Object.freeze({ jupiter: { j2: 0.014736, km: 71492 } });

// For the rules of a map: how strong and how wide each such planet is, in units of the map.
export const flatOn = (au) => Object.fromEntries(Object.entries(FLATTENED).map(([named, { j2, km }]) => [named, { j2, wide: km / AU_KM / au }]));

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
      const share = 1.5 * shape.j2 * shape.wide ** 2 * time / (square * square * Math.sqrt(square));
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
      const far = Math.hypot(body.position.x - planet.position.x, body.position.y - planet.position.y);
      energy -= 0.5 * shape.j2 * shape.wide ** 2 * planet.mass * body.mass / Math.max(far, shape.wide) ** 3;
    }
  }
  return energy;
}
