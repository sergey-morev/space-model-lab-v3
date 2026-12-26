import { solverOf } from "../physics/solvers/index.js";
import { clusterEnergy, moveCluster } from "./clusters.js";
import { coreOf } from "./discs.js";
import { flatEnergy, moveFlat } from "./flattening.js";
import { moveThrough, throughEnergy } from "./through.js";

// The force that moves the bodies of a map: clusters and galaxies seen from above have their own,
// everywhere else it is the way to compute gravity chosen by the user.
export function moveBodies(bodies, dt, simulation) {
  if (simulation.clusters) return moveCluster(bodies, dt);
  if (simulation.through) return moveThrough(bodies, dt, coreOf);
  const step = (list) => solverOf(simulation).step(list, dt, simulation);
  return simulation.flat ? moveFlat(bodies, dt, simulation.flat, step) : step(bodies);
}

// The energy that belongs to such a force, or null where the usual one holds.
export const energyOf = (bodies, { clusters, through }) => (clusters ? clusterEnergy(bodies) : through ? throughEnergy(bodies, coreOf) : null);

// The energy of the extra pull of flattened planets, on top of any other.
export const extraEnergyOf = (bodies, { flat }) => (flat ? flatEnergy(bodies, flat) : 0);
