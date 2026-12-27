import { solverOf } from "../physics/solvers/index.js";
import { clusterEnergy, moveCluster } from "./clusters.js";
import { coreOf } from "./discs.js";
import { moveUnderSun } from "./far-sun.js";
import { flatEnergy, moveFlat } from "./flattening.js";
import { moveThrough, throughEnergy } from "./through.js";

// The force that moves the bodies of a map: clusters and galaxies seen from above have their own,
// everywhere else it is the way to compute gravity chosen by the user.
// when: for the Sun outside the map and for planets that are not round, the time on the clock of the map before this step.
export function moveBodies(bodies, dt, simulation, when = { time: simulation.time ?? 0 }) {
  if (simulation.clusters) return moveCluster(bodies, dt);
  if (simulation.through) return moveThrough(bodies, dt, coreOf);
  const plain = (list) => solverOf(simulation).step(list, dt, simulation);
  const step = simulation.flat ? (list) => moveFlat(list, dt, simulation.flat, plain, (simulation.clockBefore ?? 0) + when.time, when) : plain;
  return simulation.sun ? moveUnderSun(bodies, dt, simulation, when, step) : step(bodies);
}

// The energy that belongs to such a force, or null where the usual one holds.
export const energyOf = (bodies, { clusters, through }) => (clusters ? clusterEnergy(bodies) : through ? throughEnergy(bodies, coreOf) : null);

// The energy of the extra pull of flattened planets, on top of any other.
export const extraEnergyOf = (bodies, { flat }) => (flat ? flatEnergy(bodies, flat) : 0);
