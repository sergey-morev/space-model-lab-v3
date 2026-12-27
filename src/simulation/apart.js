// How far bodies are from where they belong. The map is computed the simple way, the pale copy the precise way, so that the angle between
// the two is an error of computing. It is seen from what the body circles and counted on past a full turn.
// Beside it stands the largest error of the energy so far: it can be tiny while the places are long wrong, see docs/SOURCES.md.
import { solverOf } from "../physics/solvers/index.js";
import { holderOf } from "./turning.js";

const wrapped = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Whether two laws can be compared on this map: Einstein beside Newton where an orbit shows it, or the simple way beside the precise one.
export const comparable = (simulation) => Boolean(simulation.compared || (simulation.measurable && solverOf(simulation).id === "newton"));

const checksItself = (simulation) => simulation.twinLaw === "precise" && solverOf(simulation).id === "newton";

// Once per frame. energyError: the relative error of the energy now.
export function measureApart(simulation, energyError) {
  if (!checksItself(simulation)) return;
  const { bodies, twin } = simulation;
  const before = simulation.apart;
  const angles = new Map();
  for (const body of bodies) {
    const center = holderOf(bodies, body);
    const copy = twin.find(({ id }) => id === body.id);
    const middle = center && twin.find(({ id }) => id === center.id);
    if (!copy || !middle) continue;
    const x = body.position.x - center.position.x;
    const y = body.position.y - center.position.y;
    const p = copy.position.x - middle.position.x;
    const q = copy.position.y - middle.position.y;
    // Positive: ahead on its way around.
    const way = Math.sign(p * (copy.velocity.y - middle.velocity.y) - q * (copy.velocity.x - middle.velocity.x)) || 1;
    const now = way * Math.atan2(p * y - q * x, p * x + q * y);
    const last = before?.angles.get(body.id);
    const goesOn = last?.center === center.id && last.way === way;
    angles.set(body.id, { center: center.id, way, angle: goesOn ? last.angle + wrapped(now - last.angle) : now });
  }
  simulation.apart = { angles, energy: Math.max(before?.energy ?? 0, energyError || 0) };
}

// The body to tell about: the chosen one if it circles something, or else the one that is farthest from its place.
export function farthestApart({ apart, bodies }, chosen) {
  if (!apart?.angles.size) return null;
  const id = apart.angles.has(chosen) ? chosen : [...apart.angles].reduce((most, item) => (Math.abs(item[1].angle) > Math.abs(most[1].angle) ? item : most))[0];
  const name = bodies.find((body) => body.id === id)?.name;
  return name ? { name, angle: apart.angles.get(id).angle } : null;
}
