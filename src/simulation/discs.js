import { createObject, describe } from "../objects/catalog.js";
import { knownAs } from "../objects/known.js";
import { setObject } from "./edit.js";
import { climbOf, heightOf } from "./through.js";

// Stars of galaxies, after Toomre and Toomre (1972): each galaxy is one heavy center, and its stars are
// weightless points that feel all centers but not each other. That is enough for bridges and tails.
// Gravity between the centers is the ordinary one of the sandbox.
export const UNIT_LIGHT_YEARS = 50000;
export const UNIT_AU = UNIT_LIGHT_YEARS * 63241.08;
const SUN_RADII_PER_UNIT = UNIT_LIGHT_YEARS * 1.35988e7;
const STARS = 1500;
const MOST_STARS = 6000;
const CORE = 0.25; // part of the radius over which the mass of a galaxy is spread

// Real galaxies slow down as they pass through each other: the energy goes into their stars and dark matter.
// Weightless stars cannot take it, so it is removed here. How fast, and when two count as one, is our choice.
const FRICTION = 0.3;
const JOINED = 0.2;
const FADING = 1; // units of time, at the usual clock, in which the stars of a deleted galaxy go out, our choice too

const sizeOf = (body) => describe(body.object).radius;
export const radiusOf = (body) => sizeOf(body) / SUN_RADII_PER_UNIT;
const isGalaxy = (body) => body.object?.kind === "galaxy";
export const coreOf = (body) => (isGalaxy(body) ? CORE * radiusOf(body) : 1e-3);

function seed(body, count) {
  const known = knownAs(body.object.named, "galaxy");
  const [radius, spin] = [radiusOf(body), known?.spin ?? 1];
  return Array.from({ length: count }, (_, i) => {
    const r = radius * (0.08 + 0.92 * ((i + 0.5) / count) ** 0.75);
    const angle = i * 2.399963;
    const round = Math.sqrt(body.mass * r * r / (r * r + (CORE * radius) ** 2) ** 1.5);
    // In round galaxies half of the stars go the other way, and all move in or out as well.
    const slant = known?.round ? 0.6 * Math.sin(i * 1.7) : 0;
    const out = round * slant;
    const along = round * Math.sqrt(1 - slant * slant) * (known?.round ? (i % 2 ? 1 : -1) : spin);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return {
      x: body.position.x + r * cos, y: body.position.y + r * sin, z: heightOf(body), vz: climbOf(body),
      vx: body.velocity.x - along * sin + out * cos, vy: body.velocity.y + along * cos + out * sin,
      host: body.id, inner: r < 0.3 * radius, color: body.color
    };
  });
}

// before: stars that stay as they are after an edit, with their tails. Only galaxies without stars get new ones.
export function createDiscs(bodies, before = []) {
  const galaxies = bodies.filter(isGalaxy);
  const count = Math.min(STARS, Math.floor(MOST_STARS / Math.max(1, galaxies.length)));
  const known = new Set(before.map((star) => star.host));
  const fresh = galaxies.filter(({ id }) => !known.has(id)).flatMap((body) => seed(body, count));
  const room = Math.max(0, MOST_STARS - fresh.length);
  const kept = before.length <= room ? before : before.filter((_, i) => Math.floor(i * room / before.length) !== Math.floor((i - 1) * room / before.length));
  return { stars: [...kept, ...fresh], count, lost: 0, events: 0, last: null };
}

// After a slider has moved: a new mass or size starts the stars of this galaxy again, a new age only recolors them.
export function refreshDiscs(discs, before, after) {
  if (!discs || !isGalaxy(after)) return;
  if (before.mass === after.mass && sizeOf(before) === sizeOf(after)) {
    for (const star of discs.stars) if (star.host === after.id) star.color = after.color;
    return;
  }
  discs.stars = [...discs.stars.filter((star) => star.host !== after.id), ...seed(after, discs.count)];
}

const hasHeight = (a, b) => "height" in a || "height" in b;

function join(a, b) {
  const [heavy, light] = a.mass >= b.mass ? [a, b] : [b, a];
  const mass = a.mass + b.mass;
  const mean = (key, axis) => (a.mass * a[key][axis] + b.mass * b[key][axis]) / mass;
  const object = createObject("galaxy", { mass, radius: Math.hypot(sizeOf(a), sizeOf(b)), life: Math.max(a.object.life, b.object.life), named: "elliptical" });
  const [next] = setObject([heavy], heavy.id, object);
  return {
    light, next: {
      ...next, name: `${heavy.name} and ${light.name}`,
      position: { x: mean("position", "x"), y: mean("position", "y") }, velocity: { x: mean("velocity", "x"), y: mean("velocity", "y") },
      ...(hasHeight(a, b) && { height: (a.mass * heightOf(a) + b.mass * heightOf(b)) / mass, climb: (a.mass * climbOf(a) + b.mass * climbOf(b)) / mass })
    }
  };
}

function meet(simulation, dt) {
  const { discs } = simulation;
  let { bodies } = simulation;
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const [a, b] = [bodies[i], bodies[j]];
      if (!isGalaxy(a) || !isGalaxy(b)) continue;
      const reach = radiusOf(a) + radiusOf(b);
      const distance = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, heightOf(a) - heightOf(b));
      if (distance >= reach) continue;
      const total = a.mass + b.mass;
      const soft = hasHeight(a, b) ? Math.hypot(coreOf(a), coreOf(b)) : 0; // what goes through the middle feels no point there
      const [vx, vy, vz] = [a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y, climbOf(a) - climbOf(b)];
      const square = vx * vx + vy * vy + vz * vz;
      if (distance < JOINED * Math.max(radiusOf(a), radiusOf(b)) && square < 2 * total / Math.hypot(distance, soft)) {
        const { light, next } = join(a, b);
        simulation.bodies = bodies.filter((body) => body !== light).map((body) => (body.id === next.id ? next : body));
        discs.events += 1;
        discs.last = `${a.name} and ${b.name}`;
        return;
      }
      const slowing = Math.min(1, FRICTION * (1 - distance / reach) * Math.sqrt(total / reach ** 3) * dt);
      const push = (body, share) => ({ ...body, velocity: { x: body.velocity.x - share * slowing * vx, y: body.velocity.y - share * slowing * vy }, ...("climb" in body && { climb: body.climb - share * slowing * vz }) });
      if (bodies === simulation.bodies) bodies = [...bodies];
      bodies[i] = push(a, b.mass / total);
      bodies[j] = push(b, -a.mass / total);
      discs.lost += 0.5 * a.mass * b.mass / total * square * (1 - (1 - slowing) ** 2);
    }
  }
  simulation.bodies = bodies;
}

export function stepDiscs(simulation, dt) {
  meet(simulation, dt);
  // Centers in the middle of the step, stars half a step before and half a step after.
  const centers = simulation.bodies.map((body) => [
    body.position.x - 0.5 * dt * body.velocity.x, body.position.y - 0.5 * dt * body.velocity.y, body.mass, coreOf(body) ** 2, heightOf(body) - 0.5 * dt * climbOf(body)
  ]);
  let out = false;
  for (const star of simulation.discs.stars) {
    if (star.fade !== undefined) out = (star.fade -= dt / (simulation.pace ?? 1) / FADING) <= 0 || out;
    star.x += 0.5 * dt * star.vx;
    star.y += 0.5 * dt * star.vy;
    star.z += 0.5 * dt * star.vz;
    for (const [x, y, mass, core, z] of centers) {
      const [dx, dy, dz] = [x - star.x, y - star.y, z - star.z];
      const square = dx * dx + dy * dy + dz * dz + core;
      const pull = mass / (square * Math.sqrt(square)) * dt;
      star.vx += pull * dx;
      star.vy += pull * dy;
      star.vz += pull * dz;
    }
    star.x += 0.5 * dt * star.vx;
    star.y += 0.5 * dt * star.vy;
    star.z += 0.5 * dt * star.vz;
  }
  if (out) simulation.discs.stars = simulation.discs.stars.filter(({ fade = 1 }) => fade > 0);
}
