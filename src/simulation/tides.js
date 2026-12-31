import { KINDS, createObject, withMass } from "../objects/catalog.js";
import { setObject } from "./edit.js";
import { HEAVIEST_NEUTRON_STAR } from "../objects/stellar.js";
import { nearest } from "./encounter.js";
import { mergedMass, outcome } from "./waves.js";

// What happens to things that come too close to a black hole or a neutron star, in every scene where bodies move (see rules.js).
// The body is removed, half of its mass goes to the eater and half is lost. About half is caught in computed encounters
// too (Kremer et al. 2022). In nature a hole swallows less than it catches: near giants most is blown away again
// (Metzger and Stone 2016). Here all that is caught counts, and at once. The gas itself is a drawing:
// weightless points that follow the eater's gravity, with friction that turns them into a disc.

const EATERS = new Set(["black-hole", "supermassive", "quasar", "neutron", "pulsar", "magnetar"]);
const PIECES = 160;
const AHEAD = 70; // of them flow to the eater before the body is torn apart
const FROM = 3.2; // the flow begins at so many times the distance at which the body is torn apart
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
// stones: what is left of moons and planets torn apart by a planet or a star, see breakup.js.
// shed: how many pieces a body on its way in has lost so far, by its id.
// ripples: where compact bodies became one a short time ago. The picture lets waves run from there.
export const createTides = (config, { debris = [], heat = [], count = 0, shed = [], stones = [], ripples = [] } = {}) => ({ config, debris, stones, ripples, count, heat: new Map(heat), shed: new Map(shed), events: 0, last: null });

// How much of a body has not flowed away yet, 1 to 0. Only the picture uses it: the masses change when the body is torn apart.
export const leftOf = (tides, id) => 1 - (tides?.shed.get(id) ?? 0) / PIECES;

export const isEater = (body) => EATERS.has(body.object?.kind);
const isHole = (body) => KINDS[body.object.kind].hole === true;

// Two compact bodies that touch become one, with the masses of waves.js but without the slow approach.
function join(a, b) {
  const [heavy, light] = a.mass >= b.mass ? [a, b] : [b, a];
  const base = isHole(heavy) || !isHole(light) ? heavy : light;
  const { mass, thrown } = isHole(a) && isHole(b) ? { mass: mergedMass(a.mass, b.mass), thrown: 0 } : outcome(a, b, { km: 1 });
  const collapses = !isHole(base) && mass > HEAVIEST_NEUTRON_STAR;
  const object = collapses ? createObject("black-hole", { mass, life: 0 })
    : base.object.kind === "black-hole" && mass > GIANT ? createObject("supermassive", { mass, life: 0 }) : withMass(base.object, mass);
  const [next] = setObject([base], base.id, object);
  const mean = (key, axis) => (a.mass * a[key][axis] + b.mass * b[key][axis]) / (a.mass + b.mass);
  const at = (key) => ({ x: mean(key, "x"), y: mean(key, "y") });
  return { base, other: base === a ? b : a, collapses, thrown, lost: a.mass + b.mass - mass - thrown, next: { ...next, position: at("position"), velocity: at("velocity") } };
}

// Only the last few are kept: older ones have left the map.
function ripple(tides, { position }) {
  tides.ripples = [...tides.ripples.slice(-3), { ...position }];
}

function mergeCompact(simulation, dt) {
  const { tides, bodies } = simulation;
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const [a, b] = [bodies[i], bodies[j]];
      if (!isEater(a) || !isEater(b) || nearest(a, b, dt) >= tides.config.inner) continue;
      const { base, other, collapses, thrown, lost, next } = join(a, b);
      simulation.bodies = bodies.filter((item) => item !== other).map((item) => (item === base ? next : item));
      tides.heat.set(next.id, 1);
      tides.events += 1;
      tides.last = { name: other.name, eater: base.name, collapsed: collapses, merged: next.mass, thrown, waves: { lost, pair: [a.mass, b.mass], apart: tides.config.inner } };
      ripple(tides, next);
      return;
    }
  }
}

// A compact body falls into a giant hole whole: only the small part that leaves as waves is missing.
function fed(eater, body) {
  const gain = isEater(body) ? mergedMass(eater.mass, body.mass) - eater.mass : body.mass / 2;
  const mass = eater.mass + gain;
  const collapses = mass > HEAVIEST_NEUTRON_STAR && ["neutron", "pulsar", "magnetar"].includes(eater.object.kind);
  const kind = collapses ? "black-hole" : eater.object.kind;
  const [next] = setObject([eater], eater.id, collapses ? createObject(kind, { mass, life: 0 }) : withMass(eater.object, mass));
  const mean = (axis) => (eater.velocity[axis] * eater.mass + body.velocity[axis] * gain) / mass;
  return { ...next, velocity: { x: mean("x"), y: mean("y") } };
}

// The oldest gas makes room for the new one: it starts to go out in time for the next body, or is dropped.
function makeRoom(tides, wanted) {
  tides.debris.splice(0, Math.max(0, tides.debris.length + wanted - MAX_PIECES));
  tides.debris.slice(0, Math.max(0, tides.debris.length + wanted + PIECES - MAX_PIECES)).forEach((piece) => { piece.fade ??= 1; });
}

// Seen from the eater: place, speed, and the closest point of the orbit if nothing disturbs it.
function approach(eater, body) {
  const [x, y] = [body.position.x - eater.position.x, body.position.y - eater.position.y];
  const [vx, vy] = [body.velocity.x - eater.velocity.x, body.velocity.y - eater.velocity.y];
  const mass = eater.mass + body.mass;
  const distance = Math.hypot(x, y) || 1e-9;
  const spin = x * vy - y * vx;
  const e = Math.sqrt(Math.max(0, 1 + (vx * vx + vy * vy - 2 * mass / distance) * (spin / mass) ** 2));
  return { x, y, vx, vy, distance, spin, inward: x * vx + y * vy < 0, closest: spin * spin / mass / (1 + e) };
}

// A body that is going to be torn apart begins to lose gas on the near side. The gas falls ahead of it, and because
// it all falls to one point, the flow is as wide as the body at the start and narrow at the end.
function flow(tides, eater, body) {
  const { radius } = tides.config;
  const { x, y, vx, vy, distance, inward, closest } = approach(eater, body);
  if (!inward || closest > 0.9 * radius || distance > FROM * radius) return;
  const due = Math.floor(AHEAD * (FROM - distance / radius) / (FROM - 1));
  const shed = tides.shed.get(body.id) ?? 0;
  if (due <= shed) return;
  makeRoom(tides, due - shed);
  const fall = 0.9 * Math.sqrt(2 * eater.mass / distance); // how much faster than the body the gas sets off
  for (let i = shed; i < due; i += 1) {
    const across = 0.07 * radius * Math.sin(i * 2.4);
    const near = 1 - 0.12 * radius / distance;
    // Falls straight to the eater from wherever it starts, and keeps only a part of the sideways speed.
    const [px, py] = [near * x - across * y / distance, near * y + across * x / distance];
    const r = Math.hypot(px, py);
    tides.debris.push({
      number: (tides.count += 1), x: eater.position.x + px, y: eater.position.y + py,
      vx: eater.velocity.x + 0.8 * vx - fall * px / r, vy: eater.velocity.y + 0.8 * vy - fall * py / r,
      host: eater.id, bound: true, falling: true, color: body.color, heat: 0
    });
  }
  tides.shed.set(body.id, due);
}

// The rest of the body. It is as compact as the body was, and pulled out along its path: the near half is slow enough
// to be caught, the far half fast enough to get away, and the change from one to the other is gradual.
function shred(tides, eater, body) {
  const { x, y, vx, vy, distance, spin } = approach(eater, body);
  const pieces = PIECES - (tides.shed.get(body.id) ?? 0);
  tides.shed.delete(body.id);
  makeRoom(tides, pieces);
  const escape = Math.sqrt(2 * eater.mass / distance);
  const turn = spin < 0 ? -1 : 1;
  // A body that hardly moves is pushed a little to the side, or its gas would have no direction to go.
  const [gx, gy] = [vx - 0.2 * escape * turn * y / distance, vy + 0.2 * escape * turn * x / distance];
  const pace = Math.hypot(gx, gy) || 1;
  for (let i = 0; i < pieces; i += 1) {
    const along = 1 - 2 * i / Math.max(1, pieces - 1); // 1 on the near side, -1 on the far side
    const across = 0.12 * tides.config.radius * Math.sin(i * 2.4) * Math.sqrt(1 - along * along);
    const depth = 0.18 * tides.config.radius * along;
    const bound = along > 0;
    const speed = bound ? Math.min(pace, escape) * (1 - 0.25 * along) : Math.max(pace, escape * (1.02 - 0.35 * along));
    tides.debris.push({
      number: (tides.count += 1),
      x: body.position.x - (depth * x + across * y) / distance, y: body.position.y - (depth * y - across * x) / distance,
      vx: eater.velocity.x + speed * gx / pace, vy: eater.velocity.y + speed * gy / pace,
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
    // A flow from a body falls freely. It meets the gas of the disc only close to the hole, or on its way out again.
    if (piece.falling && (r < 0.6 * radius || x * (piece.vx - host.velocity.x) + y * (piece.vy - host.velocity.y) > 0)) piece.falling = false;
    if (piece.bound && !piece.falling) {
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
  const eaters = simulation.bodies.filter(isEater);
  if (!eaters.length) tides.shed.clear();
  for (const body of eaters.length ? simulation.bodies : []) {
    const near = (item, reach) => Math.hypot(item.position.x - body.position.x, item.position.y - body.position.y) < reach * tides.config.radius;
    const eater = eaters.find((item) => item !== body
      && (!isEater(body) || (item.mass >= GIANT && body.mass < CRUMB * item.mass)) && near(item, 1));
    if (!eater && !isEater(body)) {
      const next = eaters.find((item) => near(item, FROM));
      if (next) flow(tides, next, body);
      else tides.shed.delete(body.id);
    }
    if (!eater) continue;
    if (!isEater(body)) shred(tides, eater, body); // compact objects are swallowed whole
    const next = fed(eater, body);
    simulation.bodies = simulation.bodies.filter((item) => item !== body).map((item) => (item === eater ? next : item));
    tides.events += 1;
    tides.last = { name: body.name, eater: next.name, collapsed: next.object.kind !== eater.object.kind, whole: isEater(body) };
    if (isEater(body)) {
      tides.last.waves = { lost: eater.mass + body.mass - mergedMass(eater.mass, body.mass), pair: [eater.mass, body.mass], apart: tides.config.radius };
      ripple(tides, next);
    }
    break;
  }
  mergeCompact(simulation, dt);
  if (tides.config.donor && simulation.stepCount % STREAM_STEPS === 0) pour(tides, simulation.bodies, dt);
  moveGas(tides, simulation.bodies, dt, simulation.pace);
}
