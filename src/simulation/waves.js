// Gravitational waves for pairs of black holes: an addition to Newton's gravity, used only by scenes that ask for it.
// Two holes on a circular orbit approach as Peters (1964) derived from Einstein's theory:
//   da/dt = -(64/5) G^3 m1 m2 (m1 + m2) / (c^5 a^3)
// Good while the holes are far apart. The last orbits, the contact distance and the ringing are approximate.

export const KM_PER_UNIT = 700;
const HALF_HORIZON_KM = 1.47663; // G M / c^2 for one Sun; the horizon is twice as large
const GRAVITY_RADIUS = HALF_HORIZON_KM / KM_PER_UNIT; // the same in scene units; also 1 / c^2 when G = 1
const SAMPLE_STEPS = 4;
const HISTORY = 2400;

export const createWaves = () => ({ radiated: 0, merged: null, history: [], frequency: 0, separation: null });

const isHole = (body) => body.object?.kind === "black-hole";

// Merging happens at 2.5 G M / c^2. With this distance GW150914 ends near the measured 250 Hz.
const contactDistance = (a, b) => 2.5 * GRAVITY_RADIUS * (a.mass + b.mass);

function* holePairs(bodies) {
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      if (isHole(bodies[i]) && isHole(bodies[j])) yield [i, j];
    }
  }
}

function relative(a, b) {
  const [x, y] = [b.position.x - a.position.x, b.position.y - a.position.y];
  const [vx, vy] = [b.velocity.x - a.velocity.x, b.velocity.y - a.velocity.y];
  return { x, y, vx, vy, distance: Math.hypot(x, y) };
}

// Slows each pair just enough to shrink a circular orbit at the rate above. Momentum stays the same.
export function radiate(bodies, dt) {
  let radiated = 0;
  let next = bodies;
  for (const [i, j] of holePairs(bodies)) {
    const [a, b] = [next[i], next[j]];
    const total = a.mass + b.mass;
    const { vx, vy, distance } = relative(a, b);
    const r = Math.max(distance, contactDistance(a, b));
    const slowing = 32 / 5 * a.mass * b.mass * total * GRAVITY_RADIUS ** 2.5 / r ** 4 * dt;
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

// Joins the first pair that touches. The new hole keeps the motion of their center of mass.
export function mergeTouching(bodies, resize) {
  for (const [i, j] of holePairs(bodies)) {
    const [a, b] = [bodies[i], bodies[j]];
    const { x, y, distance } = relative(a, b);
    if (distance > contactDistance(a, b)) continue;
    const total = a.mass + b.mass;
    const mean = (key) => ({ x: (a.mass * a[key].x + b.mass * b[key].x) / total, y: (a.mass * a[key].y + b.mass * b[key].y) / total });
    const heavier = a.mass >= b.mass ? a : b;
    const mass = mergedMass(a.mass, b.mass);
    const hole = { ...resize(heavier, mass), name: "Merged hole", position: mean("position"), velocity: mean("velocity") };
    return {
      bodies: bodies.filter((item) => item !== a && item !== b).concat(hole),
      merged: { id: hole.id, position: hole.position, angle: Math.atan2(y, x), mass, lost: total - mass }
    };
  }
  return null;
}

// Remembers what the waves looked like: direction of the pair and strength from 0 to 1.
export function recordWaves(waves, bodies, { time, stepCount }) {
  let [angle, strength] = [0, 0];
  waves.separation = null;
  waves.frequency = 0;
  for (const [i, j] of holePairs(bodies)) {
    const { x, y, vx, vy, distance } = relative(bodies[i], bodies[j]);
    const now = contactDistance(bodies[i], bodies[j]) / distance;
    if (now <= strength) continue;
    [angle, strength] = [Math.atan2(y, x), now];
    waves.separation = distance;
    waves.frequency = Math.abs(x * vy - y * vx) / distance ** 2 / Math.PI; // twice the orbital one
  }
  if (strength === 0 && waves.merged) {
    // The new hole rings like a bell: tone and damping of a hole spinning at about 0.7 of the limit.
    const unit = waves.merged.mass * GRAVITY_RADIUS ** 1.5;
    const since = time - waves.merged.time;
    angle = waves.merged.angle + 0.5 * 0.53 / unit * since;
    strength = Math.exp(-since / (12.3 * unit));
    waves.frequency = strength > 0.01 ? 0.53 / unit / (2 * Math.PI) : 0;
  }
  if (stepCount % SAMPLE_STEPS !== 0) return;
  waves.history.push({ time, angle, strength });
  if (waves.history.length > HISTORY + 400) waves.history.splice(0, 400);
}
