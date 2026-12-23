import { computeKineticEnergy } from "./diagnostics.js";

// Galaxies that pass through each other from above. The map stays flat, but here every galaxy also has a height
// over it and a speed up or down ("climb"), in the units of the map. A galaxy is no point: each of the two is spread
// out over its core, so the pull stays finite while one goes through the middle of the other.
// Galaxies without a height lie in the plane of the map.

export const heightOf = (body) => body.height ?? 0;
export const climbOf = (body) => body.climb ?? 0;

// How every pair pulls, in both directions.
function kick(bodies, dt, coreOf) {
  const pushes = bodies.map(() => [0, 0, 0]);
  bodies.forEach((a, i) => {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j];
      const apart = [b.position.x - a.position.x, b.position.y - a.position.y, heightOf(b) - heightOf(a)];
      const square = apart[0] ** 2 + apart[1] ** 2 + apart[2] ** 2 + coreOf(a) ** 2 + coreOf(b) ** 2;
      const pull = dt / (square * Math.sqrt(square));
      apart.forEach((way, axis) => {
        pushes[i][axis] += b.mass * pull * way;
        pushes[j][axis] -= a.mass * pull * way;
      });
    }
  });
  return bodies.map((body, i) => ({
    ...body, velocity: { x: body.velocity.x + pushes[i][0], y: body.velocity.y + pushes[i][1] }, climb: climbOf(body) + pushes[i][2]
  }));
}

export function moveThrough(bodies, dt, coreOf) {
  const moved = kick(bodies, dt / 2, coreOf).map((body) => ({
    ...body, position: { x: body.position.x + dt * body.velocity.x, y: body.position.y + dt * body.velocity.y }, height: heightOf(body) + dt * body.climb
  }));
  return kick(moved, dt / 2, coreOf);
}

// The energy that belongs to this force, for the accuracy readout.
export function throughEnergy(bodies, coreOf) {
  let energy = computeKineticEnergy(bodies) + bodies.reduce((sum, body) => sum + 0.5 * body.mass * climbOf(body) ** 2, 0);
  bodies.forEach((a, i) => {
    for (const b of bodies.slice(i + 1)) {
      energy -= a.mass * b.mass / Math.sqrt((a.position.x - b.position.x) ** 2 + (a.position.y - b.position.y) ** 2 + (heightOf(a) - heightOf(b)) ** 2 + coreOf(a) ** 2 + coreOf(b) ** 2);
    }
  });
  return energy;
}
