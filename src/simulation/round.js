// Round orbits for everything on the map, at the press of a button (D-v3-100). Places stay, speeds are given anew.
// Built from inside out: a planet with its moons counts as one body, and each next one circles all that is closer to the middle.
import { APP_CONFIG } from "../config.js";
import { STAR, isSpread, spinAround } from "./edit.js";

const KEEPS = 0.7; // share of the Hill radius within which a body holds a lighter one; chosen, as in D-v3-058

const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (parts, key) => {
  const mass = parts.reduce((sum, part) => sum + part.mass, 0);
  const mean = (axis) => parts.reduce((sum, part) => sum + part.mass * part[key][axis], 0) / mass;
  return { x: mean("x"), y: mean("y") };
};

export const canRound = (bodies) => bodies.length > 1 && !bodies.some(isSpread); // galaxies and clusters keep the motion they have

// Who holds whom. Lighter bodies come after heavier ones; the heaviest holds what nobody else does.
function treeOf(bodies) {
  const [top, ...rest] = [...bodies].sort((a, b) => b.mass - a.mass).map((body) => ({ body, reach: Infinity, held: [] }));
  const nodes = [top];
  for (const node of rest) {
    const holder = holderIn(nodes, node.body.position);
    node.reach = KEEPS * apart(node.body.position, holder.body.position) * Math.cbrt(node.body.mass / (3 * holder.body.mass));
    holder.held.push(node);
    nodes.push(node);
  }
  return nodes;
}

function holderIn(nodes, position) {
  return nodes.filter(({ body, reach }) => apart(body.position, position) < reach).reduce((best, node) => (node.reach < best.reach ? node : best), nodes[0]);
}

function turnAt(mass, away) {
  const { gravitationalConstant: G, softeningLength } = APP_CONFIG.physics;
  return Math.sqrt(G * mass / (away.x ** 2 + away.y ** 2 + softeningLength ** 2) ** 1.5);
}

// A body with all it holds: total mass, center, and speeds seen from that center. steps: what is inside each distance, for dust.
function groupOf(node, sense) {
  let group = { mass: node.body.mass, position: node.body.position, speeds: new Map([[node.body.id, { x: 0, y: 0 }]]), body: node.body };
  node.steps = [{ far: 0, mass: group.mass, position: group.position, offset: { x: 0, y: 0 } }];
  for (const next of node.held.map((item) => groupOf(item, sense)).sort((a, b) => apart(a.position, node.body.position) - apart(b.position, node.body.position))) {
    const mass = group.mass + next.mass;
    const away = { x: next.position.x - group.position.x, y: next.position.y - group.position.y };
    const turn = (ownWay(node.body, next.body) || sense) * turnAt(mass, away);
    const speed = { x: -turn * away.y, y: turn * away.x };
    const share = (part, factor) => [...part.speeds].map(([id, { x, y }]) => [id, { x: x + factor * speed.x, y: y + factor * speed.y }]);
    const speeds = new Map([...share(group, -next.mass / mass), ...share(next, group.mass / mass)]);
    const far = apart(next.position, node.body.position);
    group = { mass, position: middle([group, next], "position"), speeds, body: node.body };
    const own = speeds.get(node.body.id);
    node.steps.push({ far, mass, position: group.position, offset: { x: -own.x, y: -own.y } }); // speed of the center, seen from the holder
  }
  return group;
}

// A moon that circles its planet keeps its own direction, so Triton stays backwards. 0 for one that does not.
function ownWay(planet, moon) {
  const { gravitationalConstant: G } = APP_CONFIG.physics;
  const speed = Math.hypot(moon.velocity.x - planet.velocity.x, moon.velocity.y - planet.velocity.y);
  const held = planet.mass < STAR && speed ** 2 / 2 < G * (planet.mass + moon.mass) / apart(planet.position, moon.position);
  return held ? Math.sign(spinAround(planet, moon)) : 0;
}

// Everything else turns the way most of it turned before.
function senseOf(bodies) {
  const [place, speed] = [middle(bodies, "position"), middle(bodies, "velocity")];
  const spin = bodies.reduce((sum, { mass, position, velocity }) =>
    sum + mass * ((position.x - place.x) * (velocity.y - speed.y) - (position.y - place.y) * (velocity.x - speed.x)), 0);
  return spin < 0 ? -1 : 1;
}

// Returns the bodies and, for weightless points such as asteroids, a way to give them orbits too. The center of mass keeps its motion.
export function roundOrbits(bodies) {
  if (!canRound(bodies)) return null;
  const sense = senseOf(bodies);
  const nodes = treeOf(bodies);
  const drift = middle(bodies, "velocity");
  const { speeds } = groupOf(nodes[0], sense);
  const rounded = bodies.map((body) => ({ ...body, velocity: { x: drift.x + speeds.get(body.id).x, y: drift.y + speeds.get(body.id).y } }));
  const byId = new Map(rounded.map((body) => [body.id, body]));

  function point(item) {
    const node = holderIn(nodes, item);
    const holder = byId.get(node.body.id);
    const far = apart(item, node.body.position);
    const step = node.steps.filter((one) => one.far <= far).at(-1);
    const away = { x: item.x - step.position.x, y: item.y - step.position.y };
    const turn = sense * turnAt(step.mass, away);
    return { ...item, vx: holder.velocity.x + step.offset.x - turn * away.y, vy: holder.velocity.y + step.offset.y + turn * away.x };
  }
  return { bodies: rounded, settle: (swarm) => swarm && { ...swarm, points: swarm.points.map(point) } };
}
