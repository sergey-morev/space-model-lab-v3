import { createObject, withMass } from "../objects/catalog.js";
import { setObject } from "./edit.js";

// What happens to things that come too close to a black hole or a neutron star, in scenes that ask for it.
// The body is removed, half of its mass goes to the eater and half is lost. The gas itself is a drawing:
// weightless points that follow the eater's gravity, with friction that turns them into a disc.

const EATERS = new Set(["black-hole", "supermassive", "quasar", "neutron", "pulsar", "magnetar"]);
const PIECES = 160;
const MAX_PIECES = 900;
const STREAM_STEPS = 9;
const HEAVIEST_NEUTRON_STAR = 2.2;
const GIANT = 1e5; // Suns
const CRUMB = 1e-3; // a giant also swallows compact objects lighter than this share of itself

// Giants swallow what comes close in any scene: without that, bodies would be thrown about by the last, unreal turns.
export const GIANT_TIDES = Object.freeze({ radius: 0.3, inner: 0.11, sink: 0.012, giantsOnly: true });
export const hasGiant = (bodies) => bodies.some((body) => isEater(body) && body.mass >= GIANT);

// radius: closer than this a body is torn apart. inner: closer than this gas disappears.
// sink: how fast gas spirals in, as a part of its orbital speed.
// donor: [from, to], ids of a star that keeps losing gas and of the one that catches it.
export const createTides = (config) => ({ config, debris: [], heat: new Map(), events: 0, last: null });

const isEater = (body) => EATERS.has(body.object?.kind);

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
  for (let i = 0; i < PIECES && tides.debris.length < MAX_PIECES; i += 1) {
    // Stretched along the pull: the near half stays, the far half gets away.
    const along = 2 * i / (PIECES - 1) - 1;
    const across = 0.16 * Math.sin(i * 2.4) * (1 - along * along);
    const spread = 0.45 * tides.config.radius;
    const bound = along > 0;
    const boost = bound ? 1 : 1.25 + 0.35 * -along;
    tides.debris.push({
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
  tides.debris.push({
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
    if (!host) return false;
    const [x, y] = [piece.x - host.position.x, piece.y - host.position.y];
    const r = Math.hypot(x, y);
    if (r < inner) {
      tides.heat.set(host.id, Math.min(1, (tides.heat.get(host.id) ?? 0) + 0.02));
      return false;
    }
    if (r > 14 * radius) return false;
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
      && (item.mass >= GIANT || !tides.config.giantsOnly) && (!isEater(body) || (item.mass >= GIANT && body.mass < CRUMB * item.mass))
      && Math.hypot(item.position.x - body.position.x, item.position.y - body.position.y) < tides.config.radius);
    if (!eater) continue;
    if (!isEater(body)) shred(tides, eater, body); // compact objects are swallowed whole
    const next = fed(eater, body);
    simulation.bodies = simulation.bodies.filter((item) => item !== body).map((item) => (item === eater ? next : item));
    tides.events += 1;
    tides.last = { name: body.name, eater: next.name, collapsed: next.object.kind !== eater.object.kind, whole: isEater(body) };
    break;
  }
  if (tides.config.donor && simulation.stepCount % STREAM_STEPS === 0) pour(tides, simulation.bodies, dt);
  moveGas(tides, simulation.bodies, dt, simulation.pace);
}
