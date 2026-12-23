// At slow speeds a step is made only once in many frames. Until the next one, things are shown a little further along
// their way, so that they glide instead of jumping. Only the picture: no step, force or measurement knows about it.
import { APP_CONFIG } from "../config.js";

// Time that has passed since the last step. simulation.owed is the part of a step still to come.
export const aheadOf = ({ owed = 0, pace = 1 }) => owed * APP_CONFIG.physics.timeStep * pace;

// The same for one point without weight.
export const pointAhead = ({ x, y, vx, vy }, time) => ({ x: x + time * vx, y: y + time * vy });

const along = (body, time) => ({ ...body, position: { x: body.position.x + time * body.velocity.x, y: body.position.y + time * body.velocity.y } });

// The simulation as it is drawn. Points without weight, such as gas and asteroids, are moved where they are drawn.
export function shown(simulation) {
  const ahead = aheadOf(simulation);
  if (!ahead || simulation.still || simulation.nebula) return simulation;
  const move = (bodies) => bodies.map((body) => along(body, ahead));
  return { ...simulation, ahead, time: simulation.time + ahead, bodies: move(simulation.bodies), twin: simulation.twin && move(simulation.twin) };
}
