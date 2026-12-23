// Einstein's first correction to Newton's gravity, for any number of bodies: the equations of Einstein, Infeld and
// Hoffmann (1938), as printed by Will, Phys. Rev. D 89, 044043 (2014), equation 3.1. On top of precise.js and independent of the accepted core: remove this file and its line in index.js,
// and the sandbox is as before.
//
// Newton's part is moved by precise.js. The correction is a small push before and after each piece of a step. It depends
// on speed, so the push is solved for the speed in its middle; that keeps the whole step reversible.
import { advance, asBodies, asNumbers, piecesFor, precise } from "./precise.js";

const TRIES = 4; // at most; the correction is small, so the middle speed usually settles at the second try
const SETTLED = 1e-15; // change of a speed, as a share of the fastest one
const TOO_STRONG = 0.1; // depth of gravity, or speed squared, in units of light; past it a first correction means nothing

// What depends on places only: the depth of gravity at each body and Newton's pull on it.
function fieldOf(masses, q) {
  const depth = new Float64Array(masses.length);
  const pull = new Float64Array(q.length);
  for (let a = 0; a < masses.length; a += 1) {
    for (let b = a + 1; b < masses.length; b += 1) {
      const x = q[2 * b] - q[2 * a];
      const y = q[2 * b + 1] - q[2 * a + 1];
      const near = 1 / Math.sqrt(x * x + y * y);
      const cube = near * near * near;
      depth[a] += masses[b] * near;
      depth[b] += masses[a] * near;
      pull[2 * a] += masses[b] * x * cube;
      pull[2 * a + 1] += masses[b] * y * cube;
      pull[2 * b] -= masses[a] * x * cube;
      pull[2 * b + 1] -= masses[a] * y * cube;
    }
  }
  return { depth, pull };
}

// The acceleration that comes on top of Newton's, from body b on body a. Plain loops: this is the costly part.
function correction(masses, q, v, light, { depth, pull }, extra) {
  const small = 1 / (light * light);
  for (let a = 0; a < masses.length; a += 1) {
    const ax = v[2 * a];
    const ay = v[2 * a + 1];
    let [sumX, sumY] = [0, 0];
    for (let b = 0; b < masses.length; b += 1) {
      if (a === b || masses[b] === 0) continue;
      const x = q[2 * b] - q[2 * a];
      const y = q[2 * b + 1] - q[2 * a + 1];
      const bx = v[2 * b];
      const by = v[2 * b + 1];
      const near = 1 / Math.sqrt(x * x + y * y);
      const share = masses[b] * near * near * near;
      const toward = (x * bx + y * by) * near;
      const along = share * (ax * ax + ay * ay + 2 * (bx * bx + by * by) - 4 * (ax * bx + ay * by) - 1.5 * toward * toward
        - 4 * depth[a] - depth[b] + 0.5 * (x * pull[2 * b] + y * pull[2 * b + 1]));
      const drag = -share * (x * (4 * ax - 3 * bx) + y * (4 * ay - 3 * by));
      const carried = 3.5 * masses[b] * near;
      sumX += along * x + drag * (ax - bx) + carried * pull[2 * b];
      sumY += along * y + drag * (ay - by) + carried * pull[2 * b + 1];
    }
    extra[2 * a] = small * sumX;
    extra[2 * a + 1] = small * sumY;
  }
}

function push(masses, q, v, light, time, field) {
  const before = v.slice();
  const middle = v.slice();
  const extra = new Float64Array(v.length);
  for (let i = 0; i < TRIES; i += 1) {
    correction(masses, q, middle, light, field, extra);
    let [change, fastest] = [0, 0];
    for (let k = 0; k < v.length; k += 1) {
      const next = before[k] + time * extra[k];
      change = Math.max(change, Math.abs(next - v[k]));
      fastest = Math.max(fastest, Math.abs(next));
      v[k] = next;
      middle[k] = (next + before[k]) / 2;
    }
    if (change <= SETTLED * fastest) return;
  }
}

// The inner loop repeats the one of "correction" on purpose: as one shared function it gave the same bits, but a step with many points took up to half as long again.
// The same for a weightless point among heavy bodies: Newton's pull and the correction, over a time. Returns a function that changes the speed of the point.
function dots(bodies, { lightSpeed }) {
  const { masses, q, v } = asNumbers(bodies);
  const { depth, pull } = fieldOf(masses, q);
  const small = 1 / lightSpeed ** 2;
  return (point, time) => {
    let [deep, newtonX, newtonY] = [0, 0, 0];
    for (let b = 0; b < masses.length; b += 1) {
      const x = q[2 * b] - point.x;
      const y = q[2 * b + 1] - point.y;
      const near = 1 / Math.sqrt(x * x + y * y);
      const share = masses[b] * near * near * near;
      deep += masses[b] * near;
      newtonX += share * x;
      newtonY += share * y;
    }
    const [startX, startY] = [point.vx, point.vy];
    point.vx += time * newtonX;
    point.vy += time * newtonY;
    if (!(small * Math.max(deep, startX * startX + startY * startY) < TOO_STRONG)) return;
    for (let i = 0; i < TRIES; i += 1) {
      const ax = (startX + point.vx) / 2;
      const ay = (startY + point.vy) / 2;
      let [sumX, sumY] = [0, 0];
      for (let b = 0; b < masses.length; b += 1) {
        const x = q[2 * b] - point.x;
        const y = q[2 * b + 1] - point.y;
        const bx = v[2 * b];
        const by = v[2 * b + 1];
        const near = 1 / Math.sqrt(x * x + y * y);
        const share = masses[b] * near * near * near;
        const toward = (x * bx + y * by) * near;
        const along = share * (ax * ax + ay * ay + 2 * (bx * bx + by * by) - 4 * (ax * bx + ay * by) - 1.5 * toward * toward
          - 4 * deep - depth[b] + 0.5 * (x * pull[2 * b] + y * pull[2 * b + 1]));
        const drag = -share * (x * (4 * ax - 3 * bx) + y * (4 * ay - 3 * by));
        const carried = 3.5 * masses[b] * near;
        sumX += along * x + drag * (ax - bx) + carried * pull[2 * b];
        sumY += along * y + drag * (ay - by) + carried * pull[2 * b + 1];
      }
      const nextX = startX + time * (newtonX + small * sumX);
      const nextY = startY + time * (newtonY + small * sumY);
      const change = Math.max(Math.abs(nextX - point.vx), Math.abs(nextY - point.vy));
      point.vx = nextX;
      point.vy = nextY;
      if (change <= SETTLED * Math.max(Math.abs(nextX), Math.abs(nextY))) return;
    }
  };
}

function strengthOf({ masses, v }, { depth }, light) {
  let most = 0;
  for (let a = 0; a < masses.length; a += 1) most = Math.max(most, depth[a], v[2 * a] ** 2 + v[2 * a + 1] ** 2);
  return most / light ** 2;
}

// The correction alone, for each body. Used by the check that compares it with the published equation.
export function extraPull(bodies, { lightSpeed }) {
  const { masses, q, v } = asNumbers(bodies);
  const extra = new Float64Array(q.length);
  correction(masses, q, v, lightSpeed, fieldOf(masses, q), extra);
  return bodies.map((_, i) => ({ x: extra[2 * i], y: extra[2 * i + 1] }));
}

// Whether something is so close to a heavy body, or so fast, that the correction cannot be used.
export function isTooStrong(bodies, { lightSpeed }) {
  const numbers = asNumbers(bodies);
  return !(strengthOf(numbers, fieldOf(numbers.masses, numbers.q), lightSpeed) < TOO_STRONG);
}

// Energy and momentum that this law keeps. Newton's own would seem to drift, though nothing is wrong.
// They come from the Lagrangian of the same equations, written down separately, and so are a test of them.
function invariants(bodies, { lightSpeed }) {
  if (isTooStrong(bodies, { lightSpeed })) return null;
  const { masses, q, v } = asNumbers(bodies);
  const { depth } = fieldOf(masses, q);
  const small = 1 / lightSpeed ** 2;
  let [lagrangian, work, spin, px, py] = [0, 0, 0, 0, 0];
  for (let a = 0; a < masses.length; a += 1) {
    const [ax, ay] = [v[2 * a], v[2 * a + 1]];
    const square = ax * ax + ay * ay;
    lagrangian += masses[a] * (square / 2 + small * square * square / 8 + depth[a] / 2 - small * depth[a] ** 2 / 2);
    let [mx, my] = [masses[a] * ax * (1 + small * square / 2), masses[a] * ay * (1 + small * square / 2)];
    for (let b = 0; b < masses.length; b += 1) {
      if (a === b) continue;
      const [x, y] = [q[2 * b] - q[2 * a], q[2 * b + 1] - q[2 * a + 1]];
      const [bx, by] = [v[2 * b], v[2 * b + 1]];
      const far = Math.hypot(x, y);
      const share = small * masses[a] * masses[b] / far;
      const [towardA, towardB] = [(x * ax + y * ay) / far, (x * bx + y * by) / far];
      lagrangian += share * (1.5 * square - 0.25 * (7 * (ax * bx + ay * by) + towardA * towardB));
      mx += share * (3 * ax - 3.5 * bx - 0.5 * x / far * towardB);
      my += share * (3 * ay - 3.5 * by - 0.5 * y / far * towardB);
    }
    work += mx * ax + my * ay;
    spin += q[2 * a] * my - q[2 * a + 1] * mx;
    px += mx;
    py += my;
  }
  return { totalEnergy: work - lagrangian, totalMomentum: { x: px, y: py }, momentumMagnitude: Math.hypot(px, py), totalAngularMomentum: spin };
}

export const einstein = Object.freeze({
  id: "einstein",
  name: "Einstein's correction",
  what: "Newton, precise, with the first and largest correction of general relativity: fast bodies and strong gravity pull a little differently, and gravity itself has weight. Every body acts on every other one this way.",
  why: "Orbits turn. Mercury's does so by 43 arcseconds per century more than Newton allows, which in 1915 was the first success of the theory. The star S2 turns by 12 arcminutes each time around the black hole of our Galaxy.",
  limits: "It is the first correction, not the whole theory. Close to a black hole it is off by some percent, and still closer it is switched off, with a warning: at about five radii of the hole on a round orbit, at about ten in a fall. No orbit shrinks by gravitational waves, no time slows down, holes do not rotate. The faint stars around a giant black hole feel it too; asteroids and other dots follow Newton.",
  price: "A little more work than Newton, precise: two to six times that of the simple way. No problem for a computer or a recent phone in most scenes; with dozens of bodies at a high speed time may run slower.",
  notice: "For planets the effect is far too small to see: select one and read the line at the bottom of the map. To see it, open Rosette in Galaxy center.",
  needsLight: true, // only where the map has a scale, and so a speed of light
  softeningLength: precise.softeningLength,
  // A warning while the correction is switched off, or nothing.
  trouble: (bodies, map) => (isTooStrong(bodies, map) ? "Something is too close to a heavy body, or too fast, for Einstein's first correction. Until it moves away, Newton alone counts." : ""),
  invariants,
  dots,
  step(bodies, dt, { lightSpeed }) {
    const numbers = asNumbers(bodies);
    const { masses, q, v } = numbers;
    let field = fieldOf(masses, q);
    if (!(strengthOf(numbers, field, lightSpeed) < TOO_STRONG)) return precise.step(bodies, dt);
    const pieces = piecesFor(masses, q, v, dt);
    const time = dt / pieces;
    push(masses, q, v, lightSpeed, time / 2, field);
    for (let piece = 1; piece <= pieces; piece += 1) {
      advance(masses, q, v, time, 1);
      field = fieldOf(masses, q);
      push(masses, q, v, lightSpeed, piece < pieces ? time : time / 2, field);
    }
    return asBodies(bodies, numbers);
  }
});
