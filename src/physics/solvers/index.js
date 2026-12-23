// Ways to compute gravity, from the simplest up. Each one is a file of its own with the same few fields:
// id, name, what, why, limits and price (shown on the page), softeningLength (for the energy) and
// step(bodies, dt), which returns the bodies after one step. Taking a line out of the list takes the way out of the sandbox.
import { newton } from "./newton.js";
import { precise } from "./precise.js";

export const SOLVERS = Object.freeze([newton, precise]);

// The accepted core is used wherever nothing else was chosen, or where a map has a force of its own.
export const solverOf = ({ solver, solvable } = {}) => (solvable && SOLVERS.find(({ id }) => id === solver)) || newton;
