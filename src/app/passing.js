// Turns the time of the browser into steps of the simulation, and keeps the camera with what moves.
import { APP_CONFIG } from "../config.js";
import { solverOf } from "../physics/solvers/index.js";
import { createTickClock, stepsPerTick } from "../simulation/clock.js";
import { moonDays } from "../simulation/moons.js";
import { NEBULAE } from "../simulation/nebulae.js";
import { warmPlanets } from "../simulation/starlight.js";
import { stepSimulation } from "../simulation/step.js";
import { createTurning } from "../simulation/turning.js";

const MIN_SPEED = 1;
const MAX_SPEED = 30;
const MAX_STEPPING_MS = 12;

export const clampSpeed = (speed) => (Number.isFinite(speed) ? Math.max(MIN_SPEED, Math.min(MAX_SPEED, Math.trunc(speed))) : MIN_SPEED);

export function createPassing(state, { world, view, news, setNebulaYears }) {
  const tickClock = createTickClock();
  let owedSteps = 0; // part of a step still to come, at slow speeds
  let lateFrames = 0; // in a row, in which the steps did not fit into the time of a frame
  let warned = false;

  const nebulaYears = () => state.simulation.time * NEBULAE[state.simulation.nebula].yearsPerUnit;

  // What the camera keeps up with: the followed body, or the center of mass of a system.
  // A lone body is left to fly past.
  function cameraTarget() {
    const followed = state.ui.following && world.bodyById(state.ui.selectedBodyId);
    if (followed) return followed.position;
    const center = state.diagnostics.current.barycenter;
    return (state.simulation.bodies.length > 1 || state.simulation.tides?.events) && center.finite ? center : null;
  }

  function advance(steps) {
    const watched = state.ui.selectedBodyId ?? state.simulation.watch;
    if (watched && state.simulation.turning?.id !== watched) state.simulation.turning = createTurning(watched);
    const before = cameraTarget();
    const deadline = performance.now() + MAX_STEPPING_MS;
    const marks = news.marks();
    let late = false;
    let done = 0;
    for (; done < steps && !late; done += 1) {
      stepSimulation(state);
      if (state.simulation.twin) {
        state.simulation.twin = solverOf(state.simulation).step(state.simulation.twin, APP_CONFIG.physics.timeStep * state.simulation.pace, state.simulation);
      }
      // A slow device runs slower instead of freezing; physics steps are never enlarged.
      late = performance.now() > deadline;
    }
    lateFrames = late ? lateFrames + 1 : 0;
    if (lateFrames > 40 && !warned) {
      warned = true;
      state.ui.hint = state.simulation.rocks ? "This device cannot keep up, so time runs slower. Fewer asteroids, a simpler gravity or a lower speed help." : "This device cannot keep up, so time runs slower than the speed says.";
    }
    state.simulation.bodies = warmPlanets(state.simulation.bodies, state.simulation.lightAu);
    if (news.tell(marks)) {
      if (state.ui.selectedBodyId && !world.bodyById(state.ui.selectedBodyId)) world.select(null);
      world.restartDrift();
    }
    world.updateDiagnosticsCurrent();
    const after = cameraTarget();
    if (before && after) view.follow(before, after);
    return done;
  }

  return {
    // Time goes on from now, without what has passed meanwhile.
    rest: () => tickClock.reset(),
    // The work per step is different now, so a slow device is judged anew.
    judgeAnew() {
      [lateFrames, warned] = [0, false];
    },
    // Moves the world up to this frame. Returns the ticks carried out, for the speed test.
    move(nowMs) {
      const ticks = tickClock.advance(nowMs);
      const perTick = stepsPerTick(clampSpeed(state.ui.speed));
      owedSteps += ticks * perTick;
      if (state.simulation.moony && state.simulation.daysPerUnit) {
        const { ticksPerSecond } = APP_CONFIG.simulation;
        state.simulation.moonClock += moonDays(ticks / ticksPerSecond, ticksPerSecond * perTick * APP_CONFIG.physics.timeStep * state.simulation.pace * state.simulation.daysPerUnit);
      }
      const steps = Math.floor(owedSteps);
      owedSteps -= steps;
      if (steps > 0 && state.simulation.nebula) {
        if (nebulaYears() < NEBULAE[state.simulation.nebula].end) {
          advance(steps);
          setNebulaYears(nebulaYears());
        }
        return ticks;
      }
      return steps > 0 ? ticks - (steps - advance(steps)) / perTick : ticks;
    }
  };
}
