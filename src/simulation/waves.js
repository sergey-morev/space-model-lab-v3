// Gravitational waves for pairs of black holes and neutron stars: an addition to Newton's gravity, used only by scenes that ask for it.
// Two such bodies on a circular orbit approach as Peters (1964) derived from Einstein's theory:
//   da/dt = -(64/5) G^3 m1 m2 (m1 + m2) / (c^5 a^3)
// Good while they are far apart. The last orbits, the contact distance and the ringing are approximate.

import { HEAVIEST_NEUTRON_STAR } from "../objects/stellar.js";

export const HALF_HORIZON_KM = 1.47663; // G M / c^2 for one Sun; the horizon is twice as large
const NEUTRON_STAR_KM = 12;
const THROWN_OUT = 0.04; // Suns of glowing debris from two neutron stars; 0.03 to 0.05 were measured in 2017
const COMPACT = new Set(["black-hole", "neutron", "pulsar", "magnetar"]);
const SAMPLE_STEPS = 4;
const HISTORY = 2400;

// G M / c^2 of one Sun in scene units; also 1 / c^2 when G = 1.
const gravityRadius = ({ km }) => HALF_HORIZON_KM / km;

// config: km in one scene unit, ripple speed for the drawing, pitch for the sound.
export const createWaves = (config) => ({ config, radiated: 0, merged: null, history: [], frequency: 0, strength: 0, separation: null });

const isHole = (body) => body.object?.kind === "black-hole";
const isCompact = (body) => COMPACT.has(body.object?.kind);
const sizeKm = (body) => (isHole(body) ? 2 * HALF_HORIZON_KM * body.mass : NEUTRON_STAR_KM);

// Merging happens at 2.5 G M / c^2, or earlier if neutron stars touch. With this distance GW150914 ends near the measured 250 Hz.
const contactDistance = (a, b, config) => Math.max(2.5 * HALF_HORIZON_KM * (a.mass + b.mass), sizeKm(a) + sizeKm(b)) / config.km;

function* compactPairs(bodies) {
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      if (isCompact(bodies[i]) && isCompact(bodies[j])) yield [i, j];
    }
  }
}

function relative(a, b) {
  const [x, y] = [b.position.x - a.position.x, b.position.y - a.position.y];
  const [vx, vy] = [b.velocity.x - a.velocity.x, b.velocity.y - a.velocity.y];
  return { x, y, vx, vy, distance: Math.hypot(x, y) };
}

// Slows each pair just enough to shrink a circular orbit at the rate above. Momentum stays the same.
export function radiate(bodies, dt, config) {
  let radiated = 0;
  let next = bodies;
  for (const [i, j] of compactPairs(bodies)) {
    const [a, b] = [next[i], next[j]];
    const total = a.mass + b.mass;
    const { vx, vy, distance } = relative(a, b);
    const r = Math.max(distance, contactDistance(a, b, config));
    const slowing = 32 / 5 * a.mass * b.mass * total * gravityRadius(config) ** 2.5 / r ** 4 * dt;
    const push = (body, share) => ({ ...body, velocity: { x: body.velocity.x + share * slowing * vx, y: body.velocity.y + share * slowing * vy } });
    if (next === bodies) next = [...bodies];
    next[i] = push(a, b.mass / total);
    next[j] = push(b, -a.mass / total);
    radiated += 0.5 * a.mass * b.mass / total * (vx * vx + vy * vy) * (1 - (1 - slowing) ** 2);
  }
  return { bodies: next, radiated };
}

// Mass left after two holes without spin merge. Exact for a tiny partner, 4.8% lost for equal holes.
export function mergedMass(m1, m2) {
  const ratio = m1 * m2 / (m1 + m2) ** 2;
  return (m1 + m2) * (1 - (1 - Math.sqrt(8 / 9)) * ratio - 0.545 * ratio ** 2);
}

// What is left of a pair, and how much was thrown out. With neutron stars the waves take the energy
// that a circular orbit at contact has lost.
export function outcome(a, b, config) {
  const total = a.mass + b.mass;
  if (isHole(a) && isHole(b)) return { mass: mergedMass(a.mass, b.mass), thrown: 0 };
  const waves = a.mass * b.mass / (2 * contactDistance(a, b, config)) * gravityRadius(config);
  const thrown = isHole(a) || isHole(b) ? 0 : THROWN_OUT;
  return { mass: total - waves - thrown, thrown };
}

// Joins the first pair that touches. The new body keeps the motion of their center of mass.
export function mergeTouching(bodies, config, resize) {
  for (const [i, j] of compactPairs(bodies)) {
    const [a, b] = [bodies[i], bodies[j]];
    const { x, y, distance } = relative(a, b);
    if (distance > contactDistance(a, b, config)) continue;
    const total = a.mass + b.mass;
    const mean = (key) => ({ x: (a.mass * a[key].x + b.mass * b[key].x) / total, y: (a.mass * a[key].y + b.mass * b[key].y) / total });
    const heavier = a.mass >= b.mass ? a : b;
    const { mass, thrown } = outcome(a, b, config);
    const kind = isHole(a) || isHole(b) || mass > HEAVIEST_NEUTRON_STAR ? "black-hole" : "neutron";
    const left = { ...resize(heavier, kind, mass), name: kind === "neutron" ? "Merged star" : "Merged hole", position: mean("position"), velocity: mean("velocity") };
    return {
      bodies: bodies.filter((item) => item !== a && item !== b).concat(left),
      merged: { id: left.id, position: left.position, angle: Math.atan2(y, x), mass, kind, thrown, lost: total - mass - thrown }
    };
  }
  return null;
}

// Remembers what the waves looked like: direction of the pair and strength from 0 to 1.
export function recordWaves(waves, bodies, { time, stepCount }) {
  let [angle, strength] = [0, 0];
  waves.separation = null;
  waves.frequency = 0;
  for (const [i, j] of compactPairs(bodies)) {
    const { x, y, vx, vy, distance } = relative(bodies[i], bodies[j]);
    const now = contactDistance(bodies[i], bodies[j], waves.config) / distance;
    if (now <= strength) continue;
    [angle, strength] = [Math.atan2(y, x), now];
    waves.separation = distance;
    waves.frequency = Math.abs(x * vy - y * vx) / distance ** 2 / Math.PI; // twice the orbital one
  }
  if (strength === 0 && waves.merged) {
    // The new hole rings like a bell: tone and damping of a hole spinning at about 0.7 of the limit.
    const unit = waves.merged.mass * gravityRadius(waves.config) ** 1.5;
    const since = time - waves.merged.time;
    angle = waves.merged.angle + 0.5 * 0.53 / unit * since;
    strength = Math.exp(-since / (12.3 * unit));
    waves.frequency = strength > 0.01 ? 0.53 / unit / (2 * Math.PI) : 0;
  }
  waves.strength = strength;
  if (stepCount % SAMPLE_STEPS !== 0) return;
  waves.history.push({ time, angle, strength });
  if (waves.history.length > HISTORY + 400) waves.history.splice(0, 400);
}
