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
const FALLS = 0.97; // on round orbits the pitch does not fall

// G M / c^2 of one Sun in scene units; also 1 / c^2 when G = 1.
const gravityRadius = ({ km }) => HALF_HORIZON_KM / km;

// heard: what a detector has recorded so far, see wave-reading.js.
// config: km in one scene unit, ripple speed for the drawing, pitch for the sound.
export const createWaves = (config) => ({ config, radiated: 0, merged: null, history: [], frequency: 0, strength: 0, separation: null, heard: null });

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

// How far apart the closest pair is right now, or null without a pair.
export const pairGap = (bodies) => [...compactPairs(bodies)].reduce((least, [i, j]) => Math.min(least ?? Infinity, relative(bodies[i], bodies[j]).distance), null);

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

// How strong the waves are by themselves, in km. Divided by how far away we are, it is the share by which lengths change there.
// From the mass that moves, seen from straight above; on a round orbit 4 (G m1 / c^2) (G m2 / c^2) / distance.
function sizeOf(a, b, config) {
  const { x, y, vx, vy, distance } = relative(a, b);
  const [across, along] = [(x * vy - y * vx) / distance, (x * vx + y * vy) / distance];
  const total = a.mass + b.mass;
  return 2 * HALF_HORIZON_KM * a.mass * b.mass / total * gravityRadius(config) * (across ** 2 - along ** 2 + total / distance);
}

// While a round orbit shrinks, pitch^(-8/3) falls evenly with time. Its slope is kept as running means, over every step.
function listen(waves, time, size, pair) {
  const { frequency } = waves;
  const tone = frequency ** (-8 / 3);
  const heard = waves.heard ??= { begun: time, count: 0, lowest: frequency, highest: frequency, time: 0, tone: 0, times: 0, tones: 0, both: 0, loud: 0, uneven: false };
  if (frequency < FALLS * heard.highest) heard.uneven = true;
  heard.lowest = Math.min(heard.lowest, frequency);
  heard.highest = Math.max(heard.highest, frequency);
  heard.count += 1;
  const [late, off] = [time - heard.time, tone - heard.tone];
  heard.time += late / heard.count;
  heard.tone += off / heard.count;
  heard.loud += (size / frequency ** (2 / 3) - heard.loud) / heard.count; // on a round orbit always the same
  heard.times += late * (time - heard.time);
  heard.tones += off * (tone - heard.tone);
  heard.both += late * (tone - heard.tone);
  Object.assign(heard, { last: time, frequency, size, pair });
}

// Remembers what the waves looked like: direction of the pair and strength from 0 to 1.
export function recordWaves(waves, bodies, { time, stepCount }) {
  let [angle, strength] = [0, 0];
  let [size, pair] = [0, null];
  waves.separation = null;
  waves.frequency = 0;
  for (const [i, j] of compactPairs(bodies)) {
    const { x, y, vx, vy, distance } = relative(bodies[i], bodies[j]);
    const now = contactDistance(bodies[i], bodies[j], waves.config) / distance;
    if (now <= strength) continue;
    [angle, strength] = [Math.atan2(y, x), now];
    waves.separation = distance;
    size = sizeOf(bodies[i], bodies[j], waves.config);
    pair = [bodies[i].mass, bodies[j].mass];
    waves.frequency = Math.abs(x * vy - y * vx) / distance ** 2 / Math.PI; // twice the orbital one
  }
  if (size && waves.frequency) listen(waves, time, size, pair);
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
