import { APP_CONFIG } from "../config.js";

// Pure edits of a body list. Every function returns a new list and leaves its input unchanged.

export const MAX_BODIES = 30;
export const TWIN_OFFSET = 1e-3;
const ORBIT_MASS_RATIO = 10;
const COLORS = ["#8edbc8", "#8fb7ff", "#ff9d8a", "#d3a6ff", "#b7e07a", "#f5a3cf", "#9ce3f5", "#ffd27a"];

const kindOf = (mass) => (mass >= 0.1 ? "Star" : mass >= 0.01 ? "Giant" : "Planet");

function strongestPull(bodies, position) {
  const eps = APP_CONFIG.physics.softeningLength;
  let host = null;
  let strongest = 0;
  for (const candidate of bodies) {
    const pull = candidate.mass / ((position.x - candidate.position.x) ** 2 + (position.y - candidate.position.y) ** 2 + eps * eps);
    if (pull > strongest) {
      strongest = pull;
      host = candidate;
    }
  }
  return host;
}

export function circularOrbitVelocity(host, position, mass) {
  const { gravitationalConstant: G, softeningLength: eps } = APP_CONFIG.physics;
  const dx = position.x - host.position.x;
  const dy = position.y - host.position.y;
  const omega = Math.sqrt(G * (host.mass + mass) / (dx * dx + dy * dy + eps * eps) ** 1.5);
  return { x: host.velocity.x - omega * dy, y: host.velocity.y + omega * dx };
}

function createBody(bodies, mass, position, velocity) {
  let number = 1;
  while (bodies.some((item) => item.id === `added-${number}`)) number += 1;
  return {
    id: `added-${number}`,
    name: `${kindOf(mass)} +${number}`,
    role: "sandbox body",
    mass,
    color: COLORS[(number - 1) % COLORS.length],
    visualRadius: 3.5 + 7 * Math.cbrt(Math.min(mass, 2)),
    position,
    velocity
  };
}

// Without a velocity the body starts in a circular orbit around whatever pulls hardest there.
export function addBody(bodies, mass, position, velocity = null) {
  const host = strongestPull(bodies, position);
  const start = velocity ?? (host ? circularOrbitVelocity(host, position, mass) : { x: 0, y: 0 });
  return [...bodies, createBody(bodies, mass, position, start)];
}

// A light body dropped near a much heavier one gets a circular orbit there.
// Bodies of comparable mass keep their velocity.
export function moveBody(bodies, id, position) {
  const host = strongestPull(bodies.filter((item) => item.id !== id), position);
  return bodies.map((item) => {
    if (item.id !== id) return item;
    const orbits = host && host.mass >= ORBIT_MASS_RATIO * item.mass;
    return { ...item, position, velocity: orbits ? circularOrbitVelocity(host, position, item.mass) : item.velocity };
  });
}

export function removeBody(bodies, id) {
  return bodies.filter((item) => item.id !== id);
}

export function makeTwin(bodies) {
  return bodies.map((item, index) => ({
    ...item,
    position: { x: item.position.x + (index === 0 ? TWIN_OFFSET : 0), y: item.position.y }
  }));
}

export function largestSeparation(bodies, others) {
  return Math.max(0, ...bodies.map((item, i) =>
    Math.hypot(item.position.x - others[i].position.x, item.position.y - others[i].position.y)));
}

export function encodeBodies(bodies) {
  return bodies.map(({ mass, position, velocity }) =>
    [mass, position.x, position.y, velocity.x, velocity.y].map((n) => Number(n.toPrecision(12))).join(",")).join(";");
}

// Shared links are untrusted input: anything malformed is rejected as a whole.
export function decodeBodies(text) {
  const rows = String(text).split(";").map((row) => row.split(","));
  if (rows.length > MAX_BODIES) return null;
  const valid = rows.every((row) => row.length === 5
    && row.every((cell) => cell.trim() !== "" && Number.isFinite(Number(cell)) && Math.abs(Number(cell)) <= 1000)
    && Number(row[0]) > 0);
  if (!valid) return null;
  return rows.map((row) => row.map(Number)).reduce(
    (bodies, [mass, x, y, vx, vy]) => [...bodies, createBody(bodies, mass, { x, y }, { x: vx, y: vy })], []);
}
