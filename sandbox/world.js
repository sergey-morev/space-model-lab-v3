import { APP_CONFIG } from "../src/config.js";

export const MAX_BODIES = 30;
export const TWIN_OFFSET = 1e-3;
export const COLORS = ["#ffd27a", "#8edbc8", "#8fb7ff", "#ff9d8a", "#d3a6ff", "#b7e07a", "#f5a3cf", "#9ce3f5"];

const body = (mass, x, y, vx, vy) => ({ mass, position: { x, y }, velocity: { x: vx, y: vy } });

function starWithPlanets(starMass, orbits) {
  const star = body(starMass, 0, 0, 0, 0);
  return [star, ...orbits.map(([mass, radius, angle]) => {
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    const velocity = circularOrbitVelocity([star], { x, y }, mass);
    return body(mass, x, y, velocity.x, velocity.y);
  })];
}

export const SCENES = {
  orbit: {
    name: "Star and planets",
    hint: "A calm system to build on. Tap to add a planet in orbit, or drag to throw one.",
    bodies: () => starWithPlanets(1, [[0.0005, 0.5, 0], [0.001, 0.85, 2.2], [0.0005, 1.3, 4.1]])
  },
  eight: {
    name: "Figure eight",
    hint: "Three equal masses chase each other along one curve. Add a planet and see how long it survives.",
    bodies: () => [
      body(1, 0.97000436, -0.24308753, 0.466203685, 0.43236573),
      body(1, -0.97000436, 0.24308753, 0.466203685, 0.43236573),
      body(1, 0, 0, -0.93240737, -0.86473146)
    ]
  },
  binary: {
    name: "Two suns, one planet",
    hint: "The planet circles both stars. Try placing another one much closer in.",
    bodies: () => [
      body(0.5, 0.25, 0, 0, Math.SQRT1_2),
      body(0.5, -0.25, 0, 0, -Math.SQRT1_2),
      body(0.0005, 1.6, 0, 0, 0.8)
    ]
  },
  intruder: {
    name: "Intruder star",
    hint: "A second star flies through a quiet planetary system.",
    bodies: () => [
      ...starWithPlanets(1, [[0.0005, 0.4, 0.5], [0.0005, 0.7, 2.4], [0.0005, 1, 4.4], [0.0005, 1.3, 5.6]]),
      body(0.6, -3, 1.3, 1.1, -0.15)
    ]
  },
  chaos: {
    name: "Chaos twins",
    twin: true,
    hint: "Rings show the same start with one body moved by 0.001. Watch them part ways.",
    bodies: () => [
      body(1, 0.33, 0.92, -0.34, 0.34),
      body(1, 1.1, 0.25, -0.4, -0.55),
      body(1, -1.43, -1.17, 0.74, 0.21)
    ]
  }
};

// Velocity of a circular two-body orbit around the body that pulls hardest here.
export function circularOrbitVelocity(bodies, position, mass) {
  const { gravitationalConstant: G, softeningLength: eps } = APP_CONFIG.physics;
  let host = null;
  let strongest = 0;
  for (const candidate of bodies) {
    const pull = candidate.mass / ((position.x - candidate.position.x) ** 2 + (position.y - candidate.position.y) ** 2 + eps * eps);
    if (pull > strongest) {
      strongest = pull;
      host = candidate;
    }
  }
  if (!host) return { x: 0, y: 0 };
  const dx = position.x - host.position.x;
  const dy = position.y - host.position.y;
  const omega = Math.sqrt(G * (host.mass + mass) / (dx * dx + dy * dy + eps * eps) ** 1.5);
  return { x: host.velocity.x - omega * dy, y: host.velocity.y + omega * dx };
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
  return valid ? rows.map((row) => body(...row.map(Number))) : null;
}
