// The faint old stars around the giant black hole in the middle of our Galaxy: weightless points that feel giants only.
// Published: they crowd toward the hole, with a density that falls as distance to the power of 1.4
// (Gallego-Cano et al. 2018), and for the bright stars there long, narrow orbits are common (Gillessen et al. 2017).
// Their number, places and directions are invented.
import { solverOf } from "../physics/solvers/index.js";

const GIANT = 1e5; // Suns; only such bodies pull the points
const DENSITY = 1.4;
const NARROWEST = 0.95;
const ROUND_STEPS = 3000; // for following a star around once
const COLORS = ["#ffcf9e", "#ffb87a", "#ffe3c2", "#ffa66b"];

const isGiant = (body) => body.mass >= GIANT;
const part = (i, step) => (i * step + 0.37) % 1; // evenly spread numbers from 0 to 1, always the same

// Kepler's equation: the angle along the orbit for a moment of the turn. Stars spend most of their time far out.
function placeAt(moment, e) {
  let [low, high] = [0, 2 * Math.PI];
  for (let i = 0; i < 40; i += 1) {
    const middle = (low + high) / 2;
    if (middle - e * Math.sin(middle) < moment) low = middle;
    else high = middle;
  }
  return low;
}

// size in scene units, along: the angle from placeAt, turn: direction of the closest point, way: 1 or -1.
function onOrbit(hole, { size, e, along, turn, way, color }) {
  const wide = Math.sqrt(1 - e * e);
  const swing = way * Math.sqrt(hole.mass / size) / (1 - e * Math.cos(along));
  const [x, y] = [size * (Math.cos(along) - e), size * wide * Math.sin(along)];
  const [vx, vy] = [-swing * Math.sin(along), swing * wide * Math.cos(along)];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return {
    x: hole.position.x + x * cos - y * sin, y: hole.position.y + x * sin + y * cos,
    vx: hole.velocity.x + vx * cos - vy * sin, vy: hole.velocity.y + vx * sin + vy * cos, color
  };
}

// Stars strung along one orbit, evenly in time, so that the orbit itself can be seen and how it turns.
// One star is followed from its farthest point to the next one, by the chosen law. Where that point has moved on,
// the turn is taken back little by little along the way; so the string is closed, and it turns as a whole.
function stringOf(hole, { count, size, e, turn }, color, map) {
  const still = { mass: hole.mass, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  const push = pushOf([still], map);
  const dt = 2 * Math.PI * Math.sqrt(size ** 3 / hole.mass) / ROUND_STEPS;
  const star = onOrbit(still, { size, e, turn, way: 1, along: Math.PI, color });
  const path = [{ ...star }];
  const outward = ({ x, y, vx, vy }) => x * vx + y * vy;
  for (let i = 0; i < 3 * ROUND_STEPS; i += 1) {
    const before = outward(star);
    move(star, dt, push);
    path.push({ ...star });
    if (i > 1 && before > 0 && outward(star) <= 0) break;
  }
  const last = path.length - 1;
  const [was, is] = [outward(path[last - 1]), outward(path[last])];
  const round = last - 1 + was / (was - is); // in steps
  const angle = Math.atan2(star.y, star.x) - turn - Math.PI - (last - round) * dt * (star.x * star.vy - star.y * star.vx) / (star.x ** 2 + star.y ** 2);
  const ahead = Math.atan2(Math.sin(angle), Math.cos(angle));
  return Array.from({ length: count }, (_, i) => {
    const at = round * i / count;
    const [from, to, share] = [path[Math.floor(at)], path[Math.floor(at) + 1], at % 1];
    const [x, y, vx, vy] = ["x", "y", "vx", "vy"].map((key) => from[key] + share * (to[key] - from[key]));
    const [cos, sin] = [Math.cos(ahead * i / count), -Math.sin(ahead * i / count)];
    return {
      x: hole.position.x + x * cos - y * sin, y: hole.position.y + x * sin + y * cos,
      vx: hole.velocity.x + vx * cos - vy * sin, vy: hole.velocity.y + vx * sin + vy * cos, color
    };
  });
}

// config: how many points, and the size of the widest orbit in scene units; or rings: single orbits full of stars.
export function createCrowd(bodies, { count, reach, rings }, before = null, map = {}) {
  if (before) return { points: before.points.map((point) => ({ ...point })) };
  const hole = bodies.find(isGiant);
  if (!hole) return { points: [] };
  const points = rings ? rings.flatMap((ring, i) => stringOf(hole, ring, COLORS[i % COLORS.length], map)) : Array.from({ length: count }, (_, i) => {
    const size = reach * Math.max(0.02, part(i, 0.8191725)) ** (1 / (3 - DENSITY));
    const e = Math.min(NARROWEST, Math.sqrt(part(i, 0.6710436)));
    const along = placeAt(2 * Math.PI * part(i, 0.5497005), e);
    const turn = 2 * Math.PI * part(i, 0.7548777);
    const way = i % 2 ? 1 : -1;
    return onOrbit(hole, { size, e, along, turn, way, color: COLORS[i % COLORS.length] });
  });
  return { points };
}

// Half a step of drift, the pull of the giants in the middle of the step, half a step of drift.
// A point that comes closer than "edge" is swallowed.
export function stepCrowd(simulation, dt) {
  const { bodies, crowd, nearTides } = simulation;
  const edge = nearTides?.radius ?? 0;
  const giants = bodies.filter(isGiant).map(({ position, velocity, mass }) => ({ mass, velocity, position: { x: position.x - 0.5 * dt * velocity.x, y: position.y - 0.5 * dt * velocity.y } }));
  const push = pushOf(giants, simulation);
  let lost = false;
  for (const point of crowd.points) {
    drift(point, 0.5 * dt);
    if (isSwallowed(point, giants, edge)) {
      point.gone = lost = true;
      continue;
    }
    push(point, dt);
    drift(point, 0.5 * dt);
  }
  if (lost) crowd.points = crowd.points.filter((point) => !point.gone);
}

const isSwallowed = (point, giants, edge) => {
  for (const { position } of giants) if ((position.x - point.x) ** 2 + (position.y - point.y) ** 2 < edge * edge) return true;
  return false;
};

const newtonPush = (giants) => (point, dt) => {
  for (const { position, mass } of giants) {
    const [dx, dy] = [position.x - point.x, position.y - point.y];
    const square = dx * dx + dy * dy;
    const pull = mass / (square * Math.sqrt(square)) * dt;
    point.vx += pull * dx;
    point.vy += pull * dy;
  }
};

// A solver with a law of its own for weightless points replaces Newton's pull.
const pushOf = (giants, map) => solverOf(map).dots?.(giants, map) ?? newtonPush(giants);

function drift(point, time) {
  point.x += time * point.vx;
  point.y += time * point.vy;
}

function move(point, dt, push) {
  drift(point, 0.5 * dt);
  push(point, dt);
  drift(point, 0.5 * dt);
}
