import { APP_CONFIG } from "../config.js";
import { createObject, describe, inferObject, isKind } from "../objects/catalog.js";
import { knownAs } from "../objects/known.js";

// Pure edits of a body list. Every function returns a new list and leaves its input unchanged.

export const MAX_BODIES = 30;
export const TWIN_OFFSET = 1e-3;
const ORBIT_MASS_RATIO = 10;
const GIANT_RATIO = 1000; // so much heavier than all the rest that everything starts to circle it
const COLORS = ["#8edbc8", "#8fb7ff", "#ff9d8a", "#d3a6ff", "#b7e07a", "#f5a3cf", "#9ce3f5", "#ffd27a"];

const kindOf = (mass) => (mass >= 0.1 ? "Star" : mass >= 0.01 ? "Giant" : "Planet");

function strongestPull(bodies, position) {
  const eps = APP_CONFIG.physics.softeningLength;
  let host = null;
  let strongest = 0;
  for (const candidate of bodies) {
    const pull = candidate.mass / ((position.x - candidate.position.x) ** 2 + (position.y - candidate.position.y) ** 2 + (candidate.core ?? eps) ** 2);
    if (pull > strongest) {
      strongest = pull;
      host = candidate;
    }
  }
  return host;
}

export function circularOrbitVelocity(host, position, mass) {
  const { gravitationalConstant: G, softeningLength } = APP_CONFIG.physics;
  const eps = host.core ?? softeningLength; // invisible mass is spread out, see clusters.js
  const dx = position.x - host.position.x;
  const dy = position.y - host.position.y;
  const omega = Math.sqrt(G * (host.mass + mass) / (dx * dx + dy * dy + eps * eps) ** 1.5);
  return { x: host.velocity.x - omega * dy, y: host.velocity.y + omega * dx };
}

// Gives a body the mass and look of a catalogue object. Position and velocity stay as they are.
function dress(body, object) {
  const view = describe(object);
  const added = /^added-(\d+)$/.exec(body.id);
  const exhibit = body.id.startsWith("show-");
  return {
    ...body, object, mass: view.mass, color: view.color, visualRadius: view.drawn, glyph: view.glyph, ...(view.core && { core: view.core }), progress: view.progress,
    name: added ? view.name ?? `${view.label} +${added[1]}` : exhibit ? view.name ?? view.label : body.name
  };
}

export function setObject(bodies, id, object) {
  return bodies.map((item) => (item.id === id ? dress(item, object) : item));
}

// Bodies that came with a mass only become the object they most likely are. Masses stay exactly the same,
// and the color they had is kept for their trails, so that equal stars can be told apart.
export const dressAll = (bodies) => bodies.map((body) => {
  if (body.object) return body;
  const dressed = dress(body, inferObject(body.mass));
  return Math.abs(dressed.mass / body.mass - 1) < 1e-9 ? { ...dressed, mass: body.mass, trail: body.color } : body;
});

const massOf = (what) => (typeof what === "number" ? what : describe(what).mass);

// "what" is a plain mass or a catalogue object.
function createBody(bodies, what, position, velocity) {
  const mass = massOf(what);
  let number = 1;
  while (bodies.some((item) => item.id === `added-${number}`)) number += 1;
  const body = {
    id: `added-${number}`,
    name: `${kindOf(mass)} +${number}`,
    role: "sandbox body",
    mass,
    color: COLORS[(number - 1) % COLORS.length],
    visualRadius: 3.5 + 7 * Math.cbrt(Math.min(mass, 2)),
    position,
    velocity
  };
  return typeof what === "number" ? body : dress(body, what);
}

// Without a velocity the body starts in a circular orbit around whatever pulls hardest there.
export function addBody(bodies, what, position, velocity = null) {
  const mass = massOf(what);
  // Invisible mass put into a crowd of galaxies holds them as they are.
  if (!velocity && what.kind === "halo" && !bodies.some((item) => item.core)) return [...bodies, createBody(bodies, what, position, { x: 0, y: 0 })];
  if (!velocity && bodies.length && bodies.every((item) => mass >= GIANT_RATIO * item.mass)) {
    const giant = createBody(bodies, what, position, { x: 0, y: 0 });
    return [...bodies.map((item) => ({ ...item, velocity: circularOrbitVelocity(giant, item.position, item.mass) })), giant];
  }
  const host = strongestPull(bodies, position);
  const start = velocity ?? (host ? circularOrbitVelocity(host, position, massOf(what)) : { x: 0, y: 0 });
  return [...bodies, createBody(bodies, what, position, start)];
}

// A light body dropped near a much heavier one gets a circular orbit there.
// Bodies of comparable mass keep their velocity.
export function moveBody(bodies, id, position) {
  const host = strongestPull(bodies.filter((item) => item.id !== id), position);
  return bodies.map((item) => {
    if (item.id !== id) return item;
    const orbits = host && host.mass >= ORBIT_MASS_RATIO * item.mass;
    return { ...item, position, velocity: orbits ? circularOrbitVelocity(host, position, item.mass) : item.velocity };
  });
}

export function removeBody(bodies, id) {
  return bodies.filter((item) => item.id !== id);
}

export function makeTwin(bodies) {
  return bodies.map((item, index) => ({
    ...item,
    position: { x: item.position.x + (index === 0 ? TWIN_OFFSET : 0), y: item.position.y }
  }));
}

export function largestSeparation(bodies, others) {
  return Math.max(0, ...bodies.map((item, i) =>
    Math.hypot(item.position.x - others[i].position.x, item.position.y - others[i].position.y)));
}

const rounded = (value) => (value === null ? "" : Number(value.toPrecision(12)));

// Five numbers per body, plus five cells describing its object if it has one, plus who it is if it is a known body,
// plus mass, radius and temperature if they were set by separate sliders.
export function encodeBodies(bodies) {
  return bodies.map(({ mass, position, velocity, object }) => [
    ...[mass, position.x, position.y, velocity.x, velocity.y].map(rounded),
    ...(object ? [object.kind, ...[object.mass, object.radius, object.temperature, object.life].map(rounded), ...(object.named || object.own ? [object.named ?? ""] : []), ...(object.own ? [object.own.mass, object.own.radius, object.own.temperature].map((value) => rounded(value ?? null)) : [])] : [])
  ].join(",")).join(";");
}

const LIMITS = [1e16, 1000, 1000, 5e8, 5e8]; // mass, position, velocity: the heaviest cluster and orbits in it fit
const isNumber = (cell) => cell.trim() !== "" && Number.isFinite(Number(cell));

function validRow(row) {
  const motion = row.slice(0, 5);
  if (!motion.every((cell, i) => isNumber(cell) && Math.abs(Number(cell)) <= LIMITS[i]) || !(Number(row[0]) > 0)) return false;
  const own = row.length === 14 && row.slice(11).every((cell) => cell === "" || (isNumber(cell) && Number(cell) > 0));
  const named = (row.length === 11 && knownAs(row[10], row[5])) || (own && (row[10] === "" || knownAs(row[10], row[5])));
  return row.length === 5 || ((row.length === 10 || named) && isKind(row[5]) && isNumber(row[6]) && row.slice(7, 10).every((cell) => cell === "" || isNumber(cell)));
}

// Shared links are untrusted input: anything malformed is rejected as a whole.
// Object values outside their allowed range are clamped by the catalogue.
export function decodeBodies(text) {
  const rows = String(text).split(";").map((row) => row.split(","));
  if (rows.length > MAX_BODIES || !rows.every(validRow)) return null;
  return rows.reduce((bodies, row) => {
    const [mass, x, y, vx, vy] = row.slice(0, 5).map(Number);
    const [objectMass, radius, temperature, life] = row.slice(6, 10).map((cell) => (cell === "" ? undefined : Number(cell)));
    const own = row.length === 14 ? Object.fromEntries(["mass", "radius", "temperature"].map((name, i) => [name, Number(row[11 + i])])) : undefined;
    const what = row.length === 5 ? mass : createObject(row[5], { mass: objectMass, radius, temperature, life, named: row[10] || undefined, own });
    return [...bodies, createBody(bodies, what, { x, y }, { x: vx, y: vy })];
  }, []);
}
