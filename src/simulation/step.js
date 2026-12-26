import { APP_CONFIG, STATUS } from "../config.js";
import { createObject } from "../objects/catalog.js";
import { stepBreakup } from "./breakup.js";
import { stepContacts } from "./contact.js";
import { stepCluster } from "./clusters.js";
import { stepCrowd } from "./crowd.js";
import { stepDiscs } from "./discs.js";
import { stepLens } from "./lens.js";
import { setObject } from "./edit.js";
import { moveBodies } from "./mover.js";
import { stepRocks } from "./rocks.js";
import { isEater, stepTides } from "./tides.js";
import { stepMeasure } from "./measure.js";
import { stepTurning } from "./turning.js";
import { mergeTouching, radiate, recordWaves } from "./waves.js";

const reshape = (body, kind, mass) => setObject([body], body.id, createObject(kind, { mass, temperature: 1e7, life: kind === "black-hole" ? 0 : undefined }))[0];

// Only scenes with waves come here; everywhere else gravity stays Newtonian.
function stepWaves(simulation, dt) {
  const { waves } = simulation;
  const { bodies, radiated } = radiate(simulation.bodies, dt, waves.config);
  waves.radiated += radiated;
  const joined = mergeTouching(bodies, waves.config, reshape);
  simulation.bodies = joined ? joined.bodies : bodies;
  if (joined) waves.merged = { ...joined.merged, time: simulation.time };
  recordWaves(waves, simulation.bodies, simulation);
}

export function stepSimulation(state) {
  if (!state?.simulation) {
    throw new TypeError("stepSimulation requires an app state with simulation state.");
  }

  const dt = APP_CONFIG.physics.timeStep * (state.simulation.pace ?? 1);
  const when = { time: state.simulation.time, work: 0 };
  state.simulation.bodies = moveBodies(state.simulation.bodies, dt, state.simulation, when);
  if (state.simulation.sun) state.simulation.sunWork += when.work;
  state.simulation.time += dt;
  state.simulation.stepCount += 1;
  if (state.simulation.turning) stepTurning(state.simulation);
  if (state.simulation.measure) stepMeasure(state.simulation);
  if (state.simulation.waves) stepWaves(state.simulation, dt);
  if (state.simulation.lens) stepLens(state.simulation);
  if (state.simulation.crowd) stepCrowd(state.simulation, dt);
  if (state.simulation.rocks) stepRocks(state.simulation, dt, (body) => (isEater(body) ? state.simulation.nearTides?.radius ?? 0 : 0));
  if (state.simulation.cluster) stepCluster(state.simulation, dt);
  if (state.simulation.discs) stepDiscs(state.simulation, dt);
  if (state.simulation.tides) {
    stepTides(state.simulation, dt);
    stepBreakup(state.simulation, dt);
    stepContacts(state.simulation, dt);
  }
  state.simulation.lastStepStatus = STATUS.ok;

  return {
    status: STATUS.ok,
    dt,
    stepCount: state.simulation.stepCount,
    bodyCount: state.simulation.bodies.length
  };
}
