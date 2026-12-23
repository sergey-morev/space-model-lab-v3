import { KINDS, createObject, withMass } from "../objects/catalog.js";
import { setObject } from "./edit.js";
import { HEAVIEST_NEUTRON_STAR } from "../objects/stellar.js";
import { mergedMass, outcome } from "./waves.js";

// What happens to things that come too close to a black hole or a neutron star, in every scene where bodies move (see rules.js).
// The body is removed, half of its mass goes to the eater and half is lost. The gas itself is a drawing:
// weightless points that follow the eater's gravity, with friction that turns them into a disc.

const EATERS = new Set(["black-hole", "supermassive", "quasar", "neutron", "pulsar", "magnetar"]);
const PIECES = 160;
const MAX_PIECES = 900;
const FADING = 0.4; // units of time, at the usual clock, in which gas goes out
const STREAM_STEPS = 9;
const GIANT = 1e5; // Suns
const CRUMB = 1e-3; // a giant also swallows compact objects lighter than this share of itself

// The usual distances. They are chosen for the picture: real ones are much smaller around light holes.
export const NEAR_TIDES = Object.freeze({ radius: 0.3, inner: 0.11, sink: 0.012 });

// radius: closer than this a body is torn apart. inner: closer than this gas disappears.
// sink: how fast gas spirals in, as a part of its orbital speed.
// donor: [from, to], ids of a star that keeps losing gas and of the one that catches it.
// start: how far along the line between them the gas is let go, sharing the turn of the pair there.
// debris, heat, count of pieces so far: what was on the map before an edit goes on glowing.
export const createTides = (config, { debris = [], heat = [], count = 0 } = {}) => ({ config, debris, count, heat: new Map(heat), events: 0, last: null });

export const isEater = (body) => EATERS.has(body.object?.kind);
const isHole = (body) => KINDS[body.object.kind].hole === true;

// Two compact bodies that touch become one, with the masses of waves.js but without the slow approach.
function join(a, b) {
  const [heavy, light] = a.mass >= b.mass ? [a, b] : [b, a];
  const base = isHole(heavy) || !isHole(light) ? heavy : light;
  const mass = isHole(a) && isHole(b) ? mergedMass(a.mass, b.mass) : outcome(a, b, { km: 1 }).mass;
  const collapses = !isHole(base) && mass > HEAVIEST_NEUTRON_STAR;
  const object = collapses ? createObject("black-hole", { mass, life: 0 })
    : base.object.kind === "black-hole" && mass > GIANT ? createObject("supermassive", { mass, life: 0 }) : withMass(base.object, mass);
  const [next] = setObject([base], base.id, object);
  const mean = (key, axis) => (a.mass * a[key][axis] + b.mass * b[key][axis]) / (a.mass + b.mass);
  const at = (key) => ({ x: mean(key, "x"), y: mean(key, "y") });
  return { base, other: base === a ? b : a, collapses, next: { ...next, position: at("position"), velocity: at("velocity") } };
}

function mergeCompact(simulation) {
  const { tides, bodies } = simulation;
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const [a, b] = [bodies[i], bodies[j]];
      if (!isEater(a) || !isEater(b) || Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) >= tides.config.inner) continue;
      const { base, other, collapses, next } = join(a, b);
      simulation.bodies = bodies.filter((item) => item !== other).map((item) => (item === base ? next : item));
      tides.heat.set(next.id, 1);
      tides.events += 1;
      tides.last = { name: other.name, eater: next.name, collapsed: collapses, merged: next.mass };
      return;
    }
  }
}

function fed(eater, body) {
  const gain = body.mass / 2;
  const mass = eater.mass + gain;
  const collapses = mass > HEAVIEST_NEUTRON_STAR && ["neutron", "pulsar", "magnetar"].includes(eater.object.kind);
  const kind = collapses ? "black-hole" : eater.object.kind;
  const [next] = setObject([eater], eater.id, collapses ? createObject(kind, { mass, life: 0 }) : withMass(eater.object, mass));
  const mean = (axis) => (eater.velocity[axis] * eater.mass + body.velocity[axis] * gain) / mass;
  return { ...next, velocity: { x: mean("x"), y: mean("y") } };
}

function shred(tides, eater, body) {
  const [dx, dy] = [eater.position.x - body.position.x, eater.position.y - body.position.y];
  const distance = Math.hypot(dx, dy) || 1;
  // The oldest gas makes room for the new one: it starts to go out in time for the next body, or is dropped.
  tides.debris.splice(0, Math.max(0, tides.debris.length + PIECES - MAX_PIECES));
  tides.debris.slice(0, Math.max(0, tides.debris.length + 2 * PIECES - MAX_PIECES)).forEach((piece) => { piece.fade ??= 1; });
  for (let i = 0; i < PIECES; i += 1) {
    // Stretched along the pull: the near half stays, the far half gets away.
    const along = 2 * i / (PIECES - 1) - 1;
    const across = 0.16 * Math.sin(i * 2.4) * (1 - along * along);
    const spread = 0.45 * tides.config.radius;
    const bound = along > 0;
    const boost = bound ? 1 : 1.25 + 0.35 * -along;
    tides.debris.push({
      number: (tides.count += 1),
      x: body.position.x + spread * (along * dx - across * dy) / distance,
      y: body.position.y + spread * (along * dy + across * dx) / distance,
      vx: eater.velocity.x + (body.velocity.x - eater.velocity.x) * boost,
      vy: eater.velocity.y + (body.velocity.y - eater.velocity.y) * boost,
      host: eater.id, bound, color: body.color, heat: 0
    });
  }
}

function pour(tides, bodies, dt) {
  const [from, to] = tides.config.donor.map((id) => bodies.find((body) => body.id === id));
  if (!from || !to || tides.debris.length >= MAX_PIECES / 2) return;
  const [dx, dy] = [to.position.x - from.position.x, to.position.y - from.position.y];
  const distance = Math.hypot(dx, dy) || 1;
  const wobble = 0.03 * Math.sin(tides.debris.length * 2.4);
  const { start } = tides.config;
  if (start) {
    const between = (key, axis) => from[key][axis] + start * (to[key][axis] - from[key][axis]);
    tides.debris.push({
      number: (tides.count += 1),
      x: between("position", "x") - wobble * dy, y: between("position", "y") + wobble * dx,
      vx: between("velocity", "x") + 2 * dx / distance, vy: between("velocity", "y") + 2 * dy / distance,
      host: to.id, bound: true, color: from.color, heat: 0
    });
    return;
  }
  tides.debris.push({
      number: (tides.count += 1),
    x: from.position.x + 0.16 * dx / distance - wobble * dy, y: from.position.y + 0.16 * dy / distance + wobble * dx,
    vx: from.velocity.x + 0.5 * dx / distance, vy: from.velocity.y + 0.5 * dy / distance,
    host: to.id, bound: true, color: from.color, heat: 0
  });
}

function moveGas(tides, bodies, dt, pace) {
  const { radius, inner } = tides.config;
  const hosts = new Map(bodies.map((body) => [body.id, body]));
  tides.debris = tides.debris.filter((piece) => {
    const host = hosts.get(piece.host);
    if (!host) piece.fade ??= 1; // what held it is gone
    if (piece.fade !== undefined) piece.fade -= dt / pace / FADING;
    if (piece.fade <= 0) return false;
    if (!host) {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      return true;
    }
    const [x, y] = [piece.x - host.position.x, piece.y - host.position.y];
    const r = Math.hypot(x, y);
    if (r < inner) {
      tides.heat.set(host.id, Math.min(1, (tides.heat.get(host.id) ?? 0) + 0.02));
      return false;
    }
    if (r > 14 * radius) piece.fade ??= 1;
    const pull = host.mass / r ** 3;
    piece.vx -= pull * x * dt;
    piece.vy -= pull * y * dt;
    if (piece.bound) {
      const round = Math.sqrt(host.mass / r);
      const turn = x * (piece.vy - host.velocity.y) - y * (piece.vx - host.velocity.x) < 0 ? -1 : 1;
      const sink = tides.config.sink + 0.6 * Math.max(0, Math.min(1, (r - radius) / radius));
      const grip = Math.min(1, (r < 2 * radius ? 1.2 : 0.25) * round / r * dt);
      piece.vx += (host.velocity.x + round * (-turn * y - sink * x) / r - piece.vx) * grip;
      piece.vy += (host.velocity.y + round * (turn * x - sink * y) / r - piece.vy) * grip;
    }
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    // Gas heats up as it sinks: 0 far away, 1 at the inner edge.
    piece.heat = piece.bound ? Math.max(0, Math.min(1, 1 - (r - inner) / (1.4 * radius - inner))) : 0;
    return true;
  });
  for (const [id, heat] of tides.heat) tides.heat.set(id, heat * (1 - 0.25 * dt / pace));
}

export function stepTides(simulation, dt) {
  const { tides } = simulation;
  for (const body of simulation.bodies) {
    const eater = simulation.bodies.find((item) => isEater(item) && item !== body
      && (!isEater(body) || (item.mass >= GIANT && body.mass < CRUMB * item.mass))
      && Math.hypot(item.position.x - body.position.x, item.position.y - body.position.y) < tides.config.radius);
    if (!eater) continue;
    if (!isEater(body)) shred(tides, eater, body); // compact objects are swallowed whole
    const next = fed(eater, body);
    simulation.bodies = simulation.bodies.filter((item) => item !== body).map((item) => (item === eater ? next : item));
    tides.events += 1;
    tides.last = { name: body.name, eater: next.name, collapsed: next.object.kind !== eater.object.kind, whole: isEater(body) };
    break;
  }
  mergeCompact(simulation);
  if (tides.config.donor && simulation.stepCount % STREAM_STEPS === 0) pour(tides, simulation.bodies, dt);
  moveGas(tides, simulation.bodies, dt, simulation.pace);
}
