// Asteroids and grains of a meteor stream: weightless points that feel every heavy body near them.
// Published: the sizes of the orbits, the gaps and the shape of the orbit of Phaethon (docs/SOURCES.md).
// Invented: how many points there are, where each one is, and how wide the gaps and the stream are.
const PULLS = 5e-4; // Suns; Jupiter and everything heavier
const SUN_AND = 5.2; // AU, where the Trojans are if Jupiter has just been placed
const BELT = [2.1, 3.28]; // AU; the outer end is the 2:1 resonance
const GAPS = [[2.502, 0.03], [2.825, 0.02], [2.958, 0.012]]; // 3:1, 5:2 and 7:3, with half of the width drawn
const HILDAS = 1.5 ** (-2 / 3); // three turns while Jupiter makes two
const COLORS = ["#b9a58c", "#9d9389", "#c9b89c", "#8d8880"];
const TURN = 2 * Math.PI;

const part = (i, step) => (i * step + 0.37) % 1; // evenly spread numbers from 0 to 1, always the same

// Kepler's equation: the angle along the orbit for a moment of the turn.
function placeAt(moment, e) {
  let angle = moment + e * Math.sin(moment);
  for (let i = 0; i < 30; i += 1) angle -= (angle - e * Math.sin(angle) - moment) / (1 - e * Math.cos(angle));
  return angle;
}

// size in scene units, turn: direction of the closest point, moment: how far along, from 0 to a full turn.
function onOrbit(center, { size, e, turn, moment, color }) {
  const along = placeAt(moment, e);
  const wide = Math.sqrt(1 - e * e);
  const swing = Math.sqrt(center.mass / size) / (1 - e * Math.cos(along));
  const [x, y] = [size * (Math.cos(along) - e), size * wide * Math.sin(along)];
  const [vx, vy] = [-swing * Math.sin(along), swing * wide * Math.cos(along)];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return {
    x: center.position.x + x * cos - y * sin, y: center.position.y + x * sin + y * cos,
    vx: center.velocity.x + vx * cos - vy * sin, vy: center.velocity.y + vx * sin + vy * cos, color
  };
}

function sizeInBelt(share) {
  const free = BELT[1] - BELT[0] - GAPS.reduce((sum, [, half]) => sum + 2 * half, 0);
  let size = BELT[0] + share * free;
  for (const [middle, half] of GAPS) if (size > middle - half) size += 2 * half;
  return size;
}

function belt(sun, jupiter, count, au) {
  const heading = jupiter ? Math.atan2(jupiter.position.y - sun.position.y, jupiter.position.x - sun.position.x) : 0;
  const far = jupiter ? sizeOf({ x: jupiter.position.x, y: jupiter.position.y, vx: jupiter.velocity.x, vy: jupiter.velocity.y }, sun, jupiter.mass) : SUN_AND / au;
  return Array.from({ length: count }, (_, i) => {
    // Four steps that have nothing to do with each other: two that add up to one would put all points on one side.
    const kind = jupiter ? i % 10 : 0;
    const [a, b, c] = [0.8191725, 0.6710436, 0.5497005].map((step) => part(kind >= 7 ? Math.floor(i / 10) : i, step));
    const color = COLORS[i % COLORS.length];
    if (kind >= 8) {
      // Trojans keep 60 degrees ahead of Jupiter or behind it.
      const place = heading + (kind === 8 ? 1 : -1) * Math.PI / 3 + 0.5 * (a - 0.5);
      return onOrbit(sun, { size: far * (1 + 0.012 * (b - 0.5)), e: 0.06 * b, turn: TURN * c, moment: place - TURN * c, color: "#8fb7c9" });
    }
    if (kind === 7) {
      // Hildas are at their farthest point where Jupiter is not: 60 degrees ahead, behind, or on the other side.
      const turn = TURN * c;
      return onOrbit(sun, { size: far * HILDAS, e: 0.12 + 0.12 * b, turn, moment: (3 * (heading - turn)) / 2 + Math.PI * (i % 20 === 7), color: "#d8a07a" });
    }
    return onOrbit(sun, { size: sizeInBelt(a) / au, e: 0.18 * b, turn: TURN * c, moment: TURN * part(i, 0.7548777), color });
  });
}

// Grains lost by one body, spread along its whole orbit.
const stream = (sun, { count, size, e, turn }, au) => Array.from({ length: count }, (_, i) => onOrbit(sun, {
  size: size / au * (1 + 0.04 * (part(i, 0.8191725) - 0.5)), e: e + 0.012 * (part(i, 0.6710436) - 0.5),
  turn: turn + 0.05 * (part(i, 0.5497005) - 0.5), moment: TURN * part(i, 0.7548777), color: "#ffd9a0"
}));

const heaviest = (bodies) => bodies.reduce((most, body) => (!most || body.mass > most.mass ? body : most), null);

// Asteroids belong to the Sun, even when something heavier has joined.
export const sunOf = (bodies) => bodies.find((body) => body.object?.named === "the-sun") ?? heaviest(bodies);

// config: { belt: how many } or { stream: { count, size, e, turn }, near: { id, reach } }.
export function createRocks(bodies, config, au, before = null) {
  if (before) return { ...before, inside: 0, points: before.points.map((point) => ({ ...point })) };
  const sun = sunOf(bodies);
  if (!sun) return { config, points: [], inside: 0 };
  const jupiter = bodies.find((body) => body.object?.named === "jupiter");
  return { config, inside: 0, points: (config.stream ? stream(sun, config.stream, au) : belt(sun, jupiter, config.belt, au)).map((point, number) => ({ ...point, number })) };
}

// Half a step of drift, the pull of the heavy bodies in the middle of the step, half a step of drift.
// edgeOf: closer to a body than this a point is swallowed.
export function stepRocks({ bodies, rocks }, dt, edgeOf) {
  const heavy = bodies.filter((body) => body.mass >= PULLS)
    .map((body) => ({ x: body.position.x - 0.5 * dt * body.velocity.x, y: body.position.y - 0.5 * dt * body.velocity.y, mass: body.mass * dt, edge: edgeOf(body) }));
  const { near } = rocks.config;
  const target = near && bodies.find((body) => body.id === near.id);
  let inside = 0;
  rocks.points = rocks.points.filter((point) => {
    point.x += 0.5 * dt * point.vx;
    point.y += 0.5 * dt * point.vy;
    // The busiest lines of the page, so they are written for speed.
    for (let i = 0; i < heavy.length; i += 1) {
      const { x, y, mass, edge } = heavy[i];
      const dx = x - point.x;
      const dy = y - point.y;
      const away = Math.sqrt(dx * dx + dy * dy);
      if (away < edge) return false;
      const near = away > 1e-3 ? away : 1e-3;
      const pull = mass / (near * near * near);
      point.vx += pull * dx;
      point.vy += pull * dy;
    }
    point.x += 0.5 * dt * point.vx;
    point.y += 0.5 * dt * point.vy;
    if (target) {
      point.lit = Math.hypot(point.x - target.position.x, point.y - target.position.y) < near.reach;
      if (point.lit) inside += 1;
    }
    return true;
  });
  rocks.inside = inside;
}

// Size of the orbit of a point around a body, or a negative number if it is leaving.
export function sizeOf({ x, y, vx, vy }, sun, mass = 0) {
  const away = Math.hypot(x - sun.position.x, y - sun.position.y);
  const speed2 = (vx - sun.velocity.x) ** 2 + (vy - sun.velocity.y) ** 2;
  return 1 / (2 / away - speed2 / (sun.mass + mass));
}

// Sizes in AU around the Sun, for the chart.
export const sizesOf = ({ bodies, rocks }, au) => {
  const sun = sunOf(bodies);
  return sun ? rocks.points.map((point) => au * sizeOf(point, sun)) : [];
};
