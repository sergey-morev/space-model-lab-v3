import { integrateStep } from "../physics/integrator.js";
import { APP_CONFIG } from "../config.js";
import { computeKineticEnergy, computeTotalEnergy } from "./diagnostics.js";

// Clusters of galaxies. Most of their mass is invisible and spread out, so it cannot be a point like other bodies:
// its pull follows a Plummer sphere, strongest at the distance "core" and weak in the middle.
// Galaxies pull each other with the usual force and integrator. The two forces take turns within each step.
// On top come two kinds of weightless things: small galaxies, and one cloud of hot gas for each invisible mass.
const SMALL = 220; // small galaxies for each invisible mass
const MOST_SMALL = 900;
const GAS_SIZE = 0.6; // of the core
// Dark matter passes through dark matter, gas does not pass through gas. How strongly it brakes is our choice.
const BRAKE = 0.4;
// Galaxies are not points: closer than their own size, 50,000 light-years, their pull on each other fades.
const GALAXY_FORCE = { gravitationalConstant: APP_CONFIG.physics.gravitationalConstant, softeningLength: 0.05 };

export const isHalo = (body) => body.object?.kind === "halo";
const root = (value) => Math.sqrt(value);

// Speed of a circular orbit inside an invisible mass.
const roundSpeed = (halo, r) => r * root(halo.mass) / (r * r + halo.core ** 2) ** 0.75;

// How the invisible masses pull and are pulled: every pair counts once and in both directions.
function kick(bodies, dt) {
  const halos = bodies.filter(isHalo);
  if (!halos.length) return bodies;
  const pushes = new Map(bodies.map((body) => [body, [0, 0]]));
  halos.forEach((halo, i) => {
    for (const body of bodies) {
      if (body === halo || halos.indexOf(body) > i) continue;
      const [dx, dy] = [halo.position.x - body.position.x, halo.position.y - body.position.y];
      const square = dx * dx + dy * dy + halo.core ** 2 + (isHalo(body) ? body.core ** 2 : 0);
      const pull = dt / (square * root(square));
      const [mine, its] = [pushes.get(body), pushes.get(halo)];
      mine[0] += halo.mass * pull * dx;
      mine[1] += halo.mass * pull * dy;
      its[0] -= body.mass * pull * dx;
      its[1] -= body.mass * pull * dy;
    }
  });
  return bodies.map((body) => {
    const [x, y] = pushes.get(body);
    return { ...body, velocity: { x: body.velocity.x + x, y: body.velocity.y + y } };
  });
}

export function moveCluster(bodies, dt) {
  const kicked = kick(bodies, dt / 2);
  const galaxies = integrateStep(kicked.filter((body) => !isHalo(body)), { dt, ...GALAXY_FORCE }).bodies;
  let next = 0;
  const moved = kicked.map((body) => (isHalo(body)
    ? { ...body, position: { x: body.position.x + dt * body.velocity.x, y: body.position.y + dt * body.velocity.y } }
    : galaxies[next++]));
  return kick(moved, dt / 2);
}

// The energy that belongs to these forces, for the accuracy readout.
export function clusterEnergy(bodies) {
  const halos = bodies.filter(isHalo);
  const galaxies = bodies.filter((body) => !isHalo(body));
  let energy = computeTotalEnergy(galaxies, GALAXY_FORCE) + computeKineticEnergy(halos);
  halos.forEach((halo, i) => {
    for (const body of [...galaxies, ...halos.slice(i + 1)]) {
      const square = (halo.position.x - body.position.x) ** 2 + (halo.position.y - body.position.y) ** 2 + halo.core ** 2 + (body.core ?? 0) ** 2;
      energy -= halo.mass * body.mass / root(square);
    }
  });
  return energy;
}

// Where member number i of a cluster starts: denser in the middle, moving in any direction at the speed of a round orbit.
export function memberOf(halo, share, i) {
  const r = halo.core * root(share / (1 - share));
  const [place, heading] = [i * 2.399963, 2 * Math.PI * ((i * 0.7548777) % 1)]; // two rhythms that never lock together
  const speed = roundSpeed(halo, r);
  return {
    x: halo.position.x + r * Math.cos(place), y: halo.position.y + r * Math.sin(place),
    vx: halo.velocity.x + speed * Math.cos(heading), vy: halo.velocity.y + speed * Math.sin(heading)
  };
}

// Gas and small galaxies. What was there before an edit stays where it is; a new invisible mass brings its own.
export function createCluster(bodies, before = null) {
  const halos = bodies.filter(isHalo);
  const clouds = (before?.clouds ?? []).map((cloud) => ({ ...cloud }));
  const small = (before?.small ?? []).map((item) => ({ ...item }));
  for (const halo of halos.filter(({ id }) => !clouds.some((cloud) => cloud.id === id))) {
    clouds.push({ id: halo.id, x: halo.position.x, y: halo.position.y, vx: halo.velocity.x, vy: halo.velocity.y, size: GAS_SIZE * halo.core, mass: halo.mass });
    const count = Math.min(SMALL, MOST_SMALL - small.length);
    for (let i = 0; i < count; i += 1) small.push(memberOf(halo, 0.9 * (i + 0.5) / count, i + 7));
  }
  return { clouds, small };
}

export function stepCluster({ bodies, cluster }, dt) {
  const halos = bodies.filter(isHalo);
  const { clouds, small } = cluster;
  for (const cloud of clouds) {
    const own = halos.find((halo) => halo.id === cloud.id);
    if (own) Object.assign(cloud, { size: GAS_SIZE * own.core, mass: own.mass });
  }
  clouds.forEach((a, i) => {
    for (const b of clouds.slice(i + 1)) {
      const [vx, vy] = [a.vx - b.vx, a.vy - b.vy];
      const reach = a.size ** 2 + b.size ** 2;
      const overlap = Math.exp(-((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / reach);
      const slowing = Math.min(1, BRAKE * overlap * Math.hypot(vx, vy) / root(reach) * dt);
      const [toA, toB] = [slowing * b.mass / (a.mass + b.mass), slowing * a.mass / (a.mass + b.mass)];
      a.vx -= toA * vx;
      a.vy -= toA * vy;
      b.vx += toB * vx;
      b.vy += toB * vy;
    }
  });
  // Invisible masses in the middle of the step, weightless things half a step before and half a step after.
  const centers = halos.map(({ position, velocity, mass, core }) => [position.x - 0.5 * dt * velocity.x, position.y - 0.5 * dt * velocity.y, mass, core * core]);
  for (const item of [...clouds, ...small]) {
    item.x += 0.5 * dt * item.vx;
    item.y += 0.5 * dt * item.vy;
    for (const [x, y, mass, core] of centers) {
      const [dx, dy] = [x - item.x, y - item.y];
      const square = dx * dx + dy * dy + core;
      const pull = mass / (square * root(square)) * dt;
      item.vx += pull * dx;
      item.vy += pull * dy;
    }
    item.x += 0.5 * dt * item.vx;
    item.y += 0.5 * dt * item.vy;
  }
}
