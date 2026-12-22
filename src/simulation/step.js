import { APP_CONFIG, STATUS } from "../config.js";
import { createObject } from "../objects/catalog.js";
import { integrateStep } from "../physics/integrator.js";
import { setObject } from "./edit.js";
import { mergeTouching, radiate, recordWaves } from "./waves.js";

const resizeHole = (body, mass) => setObject([body], body.id, createObject("black-hole", { mass }))[0];

// Only scenes with waves come here; everywhere else gravity stays Newtonian.
function stepWaves(simulation, dt) {
  const { waves } = simulation;
  const { bodies, radiated } = radiate(simulation.bodies, dt);
  waves.radiated += radiated;
  const joined = mergeTouching(bodies, resizeHole);
  simulation.bodies = joined ? joined.bodies : bodies;
  if (joined) waves.merged = { ...joined.merged, time: simulation.time };
  recordWaves(waves, simulation.bodies, simulation);
}

export function stepSimulation(state) {
  if (!state?.simulation) {
    throw new TypeError("stepSimulation requires an app state with simulation state.");
  }

  const dt = APP_CONFIG.physics.timeStep;
  const step = integrateStep(state.simulation.bodies, {
    dt,
    gravitationalConstant: APP_CONFIG.physics.gravitationalConstant,
    softeningLength: APP_CONFIG.physics.softeningLength
  });

  state.simulation.bodies = step.bodies;
  state.simulation.time += dt;
  state.simulation.stepCount += 1;
  if (state.simulation.waves) stepWaves(state.simulation, dt);
  state.simulation.lastStepStatus = STATUS.ok;

  return {
    status: STATUS.ok,
    dt,
    stepCount: state.simulation.stepCount,
    bodyCount: state.simulation.bodies.length
  };
}
