// The same law of Newton, computed far more exactly. Independent of the accepted core: remove this file and its
// line in index.js, and the sandbox is as before.
//
// Each step is made of 17 short leapfrog steps, some of them backwards, whose errors cancel up to the eighth order:
// Kahan and Li 1997, Composition constants for raising the orders of unconventional schemes. The constants are
// checked in solvers-check.js by what they must do: halving the step makes the error about 256 times smaller.
const HALF = [
  0.13020248308889008, 0.5611629817751084, -0.3894749626448473, 0.15884190655515561, -0.39590389413323757,
  0.1845396409783157, 0.25837438768632205, 0.2950117236093103
];
const MIDDLE = 1 - 2 * HALF.reduce((sum, part) => sum + part, 0);
const PARTS = [...HALF, MIDDLE, ...[...HALF].reverse()];
// A step may last this share of the time in which the closest pair changes. With 0.1 a planet that passed the Sun
// within one step cost 7 parts in a million of the energy; with 0.05 it costs 30 times less.
const CAREFUL = 0.05;
const MOST = 64; // shorter steps than this would stop the page; past it the energy check gives a warning
const SOFTENING = 1e-9; // only keeps two bodies at one point from dividing by zero

// How many equal pieces a step needs, from the closest and heaviest pair.
export function piecesFor(masses, q, v, dt) {
  let fastest = 0; // the square of one over the shortest time
  for (let i = 0; i < masses.length; i += 1) {
    for (let j = i + 1; j < masses.length; j += 1) {
      const dx = q[2 * j] - q[2 * i];
      const dy = q[2 * j + 1] - q[2 * i + 1];
      const du = v[2 * j] - v[2 * i];
      const dw = v[2 * j + 1] - v[2 * i + 1];
      const square = dx * dx + dy * dy + SOFTENING * SOFTENING;
      fastest = Math.max(fastest, (masses[i] + masses[j]) / (square * Math.sqrt(square)), (du * du + dw * dw) / square);
    }
  }
  return Math.max(1, Math.min(MOST, Math.ceil(Math.abs(dt) * Math.sqrt(fastest) / CAREFUL)));
}

function pull(masses, q, a) {
  a.fill(0);
  for (let i = 0; i < masses.length; i += 1) {
    for (let j = i + 1; j < masses.length; j += 1) {
      const dx = q[2 * j] - q[2 * i];
      const dy = q[2 * j + 1] - q[2 * i + 1];
      const square = dx * dx + dy * dy + SOFTENING * SOFTENING;
      const share = 1 / (square * Math.sqrt(square));
      a[2 * i] += dx * share * masses[j];
      a[2 * i + 1] += dy * share * masses[j];
      a[2 * j] -= dx * share * masses[i];
      a[2 * j + 1] -= dy * share * masses[i];
    }
  }
}

export function advance(masses, q, v, dt, pieces = piecesFor(masses, q, v, dt)) {
  const a = new Float64Array(q.length);
  for (let piece = 0; piece < pieces; piece += 1) {
    for (const part of PARTS) {
      const h = part * dt / pieces;
      for (let k = 0; k < q.length; k += 1) q[k] += 0.5 * h * v[k];
      pull(masses, q, a);
      for (let k = 0; k < q.length; k += 1) {
        v[k] += h * a[k];
        q[k] += 0.5 * h * v[k];
      }
    }
  }
}

// Bodies as plain numbers, and back.
export const asNumbers = (bodies) => ({
  masses: Float64Array.from(bodies, (body) => body.mass),
  q: Float64Array.from(bodies.flatMap(({ position }) => [position.x, position.y])),
  v: Float64Array.from(bodies.flatMap(({ velocity }) => [velocity.x, velocity.y]))
});
export const asBodies = (bodies, { q, v }) => bodies.map((body, i) => ({ ...body, position: { x: q[2 * i], y: q[2 * i + 1] }, velocity: { x: v[2 * i], y: v[2 * i + 1] } }));

export const precise = Object.freeze({
  id: "precise",
  name: "Newton, precise",
  what: "The same law without softening. Each step is split into 17 parts whose errors cancel, and into more where bodies come close.",
  why: "Orbits stay where they belong, so tiny real effects can be seen. Close encounters come out right far more often. It is the ground for the next level, Einstein's correction. Maps with real distances open with it.",
  limits: "It is still Newton: gravity acts at once and the speed of light sets no limit, so Mercury misses the 43 arcseconds per century that Einstein explains. Direct hits stay beyond it. Asteroids and other dots are computed the simple way.",
  price: "Two to four times more work for the bodies, more in close encounters. No problem for a computer or a recent phone in most scenes; with dozens of bodies at a high speed time may run slower.",
  softeningLength: SOFTENING,
  step(bodies, dt) {
    const numbers = asNumbers(bodies);
    advance(numbers.masses, numbers.q, numbers.v, dt);
    return asBodies(bodies, numbers);
  }
});
