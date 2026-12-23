// Ways to compute gravity, from the simplest up. Each one is a file of its own with the same few fields:
// id, name, what, why, limits and price (shown on the page), softeningLength (for the energy) and
// step(bodies, dt, map), which returns the bodies after one step; map.lightSpeed is the speed of light in units of the map.
// Optional: notice (a line shown when it is chosen), trouble(bodies, map) (a warning while it cannot be used),
// dots(bodies, map) (how weightless points are pulled, where that is not by Newton's law),
// needsLight (works only where the map has a speed of light) and invariants(bodies, map), where a law keeps another energy
// than Newton's. Taking a line out of the list takes the way out of the sandbox.
import { einstein } from "./einstein.js";
import { newton } from "./newton.js";
import { precise } from "./precise.js";

export const SOLVERS = Object.freeze([newton, precise, einstein]);

// The accepted core is used wherever nothing else was chosen, or where a map has a force of its own.
// Einstein's correction gives way to precise Newton where it has no meaning.
export const worksOn = (solver, { solvable, lightSpeed } = {}) => Boolean(solvable) && (!solver.needsLight || lightSpeed > 0);
export function solverOf({ solver, ...map } = {}) {
  const chosen = SOLVERS.find(({ id }) => id === solver);
  if (!chosen || !map.solvable) return newton;
  return worksOn(chosen, map) ? chosen : precise;
}
