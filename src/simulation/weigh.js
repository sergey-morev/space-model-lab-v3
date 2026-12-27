// What an orbit weighs. Newton's version of Kepler's third law: the cube of the size of an orbit over the square of its time gives the mass of both bodies together.
import { solverOf } from "../physics/solvers/index.js";
import { pairOf } from "./measure.js";

const LARGE = 0.001; // from this share on, the mass of what circles is told as well
export const ALIKE = 0.01; // a larger gap needs a reason
const STRONG = 0.002; // gravity over the square of the speed of light, from which Einstein's correction bends Kepler's law by more than ALIKE

const farFrom = (center) => ({ position }) => Math.hypot(position.x - center.position.x, position.y - center.position.y);

// Masses in those of the Sun. null until the first full turn. why: "inside", "sun", "strong", "unknown", or null where the orbit weighs what the map says.
export function weigh(simulation) {
  const { measure, bodies, au, daysPerUnit, lightSpeed, sun } = simulation;
  const pair = pairOf(simulation);
  if (!pair || !measure.turn) return null;
  const { body, center } = pair;
  const { time, size } = measure.turn;
  const all = 4 * Math.PI ** 2 * size ** 3 / time ** 2;
  const together = body.mass >= LARGE * center.mass;
  const [found, real] = together ? [all, center.mass + body.mass] : [all - body.mass, center.mass];
  const gap = found / real - 1;
  const inside = bodies.filter((item) => item !== body && item !== center && farFrom(center)(item) < measure.turn.nearest).sort((a, b) => b.mass - a.mass);
  const rest = found / (real + inside.reduce((sum, { mass }) => sum + mass, 0)) - 1;
  const why = Math.abs(gap) <= ALIKE ? null
    : Math.abs(rest) < Math.abs(gap) / 2 ? "inside"
      : lightSpeed && solverOf(simulation).id === "einstein" && real / (size * lightSpeed ** 2) > STRONG ? "strong"
        : sun ? "sun" : "unknown";
  return { body, center, together, found, real, gap, why, inside: why === "inside" ? inside[0] : null, days: time * daysPerUnit, au: size * au };
}
