import { APP_CONFIG } from "../config.js";
import { createObject, describe, inferObject, isKind } from "../objects/catalog.js";
import { knownAs } from "../objects/known.js";

// Pure edits of a body list. Every function returns a new list and leaves its input unchanged.

export const MAX_BODIES = 30;
const TWIN_OFFSET = 1e-3;
const ORBIT_MASS_RATIO = 10;
const HEAVY_SHARE = 0.1; // a new body with this share of its host's mass changes the orbits of everything else
const CLOSE = 0.35; // share of the Hill radius within which a planet keeps a body placed next to it
const HELD = 0.7; // share of the Hill radius within which a companion is safe
const SEEN = 0.2; // a body on its way out keeps company only where an orbit around it is at least this share of its own speed
const STAR = 0.05; // Suns; lighter bodies move each other too slowly to see on most maps
const PATIENCE = 60000; // steps for one turn, some 100 seconds at the usual speed
const WIDE = 2.5; // so many times wider than a pair, an orbit goes around both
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

// All bodies as one: their mass in their center of mass.
function togetherOf(bodies) {
  const mass = bodies.reduce((sum, body) => sum + body.mass, 0);
  const middle = (key, axis) => bodies.reduce((sum, body) => sum + body.mass * body[key][axis], 0) / mass;
  return { mass, position: { x: middle("position", "x"), y: middle("position", "y") }, velocity: { x: middle("velocity", "x"), y: middle("velocity", "y") } };
}

const apartOf = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// What a light body circles at a place. The strongest pull there is not enough: a planet may just be passing by.
// It must also hold the place against everything of similar weight or heavier, and must not be on its way out
// of the system itself, unless the place is so close that the orbit is fast. Two stars close together may hold
// it as a pair. If nothing holds the place, all bodies together do.
export function holderOf(bodies, position) {
  if (bodies.length < 2 || bodies.some(isSpread)) return strongestPull(bodies, position);
  const all = togetherOf(bodies);
  const holds = (holder, members) => {
    const far = apartOf(holder.position, position);
    const others = bodies.filter((body) => !members.includes(body));
    if (others.some((other) => other.mass >= HEAVY_SHARE * holder.mass && far > CLOSE * apartOf(holder.position, other.position) * Math.cbrt(holder.mass / (3 * other.mass)))) return false;
    const speed = apartOf(holder.velocity, all.velocity);
    const pull = others.reduce((sum, other) => sum + other.mass / Math.max(1e-9, apartOf(holder.position, other.position)), 0);
    return speed * speed / 2 <= pull || Math.sqrt(holder.mass / Math.max(1e-9, far)) >= SEEN * speed;
  };
  const strength = (body) => body.mass / Math.max(1e-9, apartOf(body.position, position)) ** 2;
  const sorted = [...bodies].sort((a, b) => strength(b) - strength(a));
  const single = sorted.find((body) => holds(body, [body]));
  if (single) return single;
  const pair = [...bodies].sort((a, b) => b.mass - a.mass).flatMap((body) => {
    const inside = bodies.filter((other) => apartOf(other.position, body.position) < apartOf(position, body.position) / WIDE);
    return inside.length > 1 && holds(togetherOf(inside), inside) ? [togetherOf(inside)] : [];
  })[0];
  return pair ?? all;
}

// Whether a body placed here will hardly be seen to move, because there is no star and everything else is too light or too far.
function isAdrift(bodies, position, pace) {
  if (!bodies.length || bodies.some((body) => body.mass >= STAR)) return false;
  const holder = holderOf(bodies, position);
  return 2 * Math.PI * Math.sqrt(apartOf(holder.position, position) ** 3 / holder.mass) > PATIENCE * APP_CONFIG.physics.timeStep * pace;
}

// Whether there are three or more bodies of similar weight: such groups rarely last, on the map and in nature.
function isCrowded(bodies) {
  const most = Math.max(...bodies.map((body) => body.mass));
  return !bodies.some(isSpread) && bodies.filter((body) => body.mass >= HEAVY_SHARE * most).length > 2;
}

// Gives a body the mass and look of a catalogue object. Position and velocity stay as they are.
function dress(body, object) {
  const view = describe(object);
  const added = /^added-(\d+)$/.exec(body.id);
  const exhibit = body.id.startsWith("show-");
  return {
    ...body, object, mass: view.mass, color: view.color, visualRadius: view.drawn, glyph: view.glyph, ...(view.core && { core: view.core }), progress: view.progress, shell: view.shell ?? null, ...(view.turn && { turn: view.turn }),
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

const isSpread = (body) => body.core || body.object?.kind === "galaxy"; // galaxies and clusters keep the motion they have

// Whether placing something without a throw gives the bodies already there new orbits.
function resettles(bodies, what, position) {
  const host = strongestPull(bodies, position);
  return Boolean(host) && massOf(what) >= HEAVY_SHARE * host.mass && !bodies.some(isSpread) && what.kind !== "galaxy" && what.kind !== "halo";
}

// New orbits after a heavy body has joined: what is held tightly by the old host stays with it,
// what is far from both circles the pair, and the rest circles the heavier one. Places do not change.
function settle(bodies, host, added) {
  const apart = Math.hypot(added.position.x - host.position.x, added.position.y - host.position.y);
  const [heavy, light] = added.mass > host.mass ? [added, host] : [host, added];
  const reach = HELD * apart * Math.cbrt(light.mass / (3 * heavy.mass));
  const total = host.mass + added.mass;
  const middle = (key, axis) => (host.mass * host[key][axis] + added.mass * added[key][axis]) / total;
  const both = { mass: total, position: { x: middle("position", "x"), y: middle("position", "y") }, velocity: { x: middle("velocity", "x"), y: middle("velocity", "y") } };
  const far = (body, center) => Math.hypot(body.position.x - center.position.x, body.position.y - center.position.y);
  return bodies.map((body) => {
    if (body === host || (far(body, host) < reach && far(body, host) < far(body, added))) return body;
    const center = far(body, light) < reach ? light : far(body, both) > WIDE * apart ? both : heavy;
    return { ...body, velocity: circularOrbitVelocity(center, body.position, body.mass) };
  });
}

// The center of mass keeps the motion it had, so the whole system does not fly off with the newcomer.
function driftOf(before, after) {
  const drift = (bodies, axis) => bodies.reduce((sum, item) => sum + item.mass * item.velocity[axis], 0) / bodies.reduce((sum, item) => sum + item.mass, 0);
  return { x: drift(after, "x") - drift(before, "x"), y: drift(after, "y") - drift(before, "y") };
}

// The same for weightless points, such as asteroids and the stars of a crowd.
export function settlePoints(points, bodies, what, position) {
  if (!resettles(bodies, what, position)) return points;
  const host = strongestPull(bodies, position);
  const added = createBody(bodies, what, position, circularOrbitVelocity(host, position, massOf(what)));
  const drift = driftOf(bodies, [...settle(bodies, host, added), added]);
  return points.map((point) => {
    const [{ velocity }] = settle([{ mass: 0, position: { x: point.x, y: point.y }, velocity: { x: point.vx, y: point.vy } }], host, added);
    return { ...point, vx: velocity.x - drift.x, vy: velocity.y - drift.y };
  });
}

// Without a velocity the body starts in a circular orbit around whatever pulls hardest there.
export function addBody(bodies, what, position, velocity = null) {
  const mass = massOf(what);
  // Invisible mass put into a crowd of galaxies holds them as they are.
  if (!velocity && what.kind === "halo" && !bodies.some((item) => item.core)) return [...bodies, createBody(bodies, what, position, { x: 0, y: 0 })];
  const host = resettles(bodies, what, position) ? strongestPull(bodies, position) : holderOf(bodies, position);
  const added = createBody(bodies, what, position, velocity ?? (host ? circularOrbitVelocity(host, position, mass) : { x: 0, y: 0 }));
  if (velocity || !host || !resettles(bodies, what, position)) return [...bodies, added];
  const drift = driftOf(bodies, [...settle(bodies, host, added), added]);
  return [...settle(bodies, host, added), added].map((item) => ({ ...item, velocity: { x: item.velocity.x - drift.x, y: item.velocity.y - drift.y } }));
}

// Puts a body into orbit. "before" holds the weightless points of the map, with new orbits too if the body is heavy.
export function placeBody(simulation, what, position) {
  const { bodies, crowd, rocks } = simulation;
  const newOrbits = resettles(bodies, what, position);
  const settled = (swarm) => swarm && { ...swarm, points: settlePoints(swarm.points, bodies, what, position) };
  const placed = addBody(bodies, what, position);
  const light = massOf(what) < STAR;
  return { bodies: placed, newOrbits, adrift: light && isAdrift(bodies, position, simulation.pace ?? 1), crowded: newOrbits && isCrowded(placed), before: newOrbits ? { ...simulation, crowd: settled(crowd), rocks: settled(rocks) } : simulation };
}

// A light body dropped near a much heavier one gets a circular orbit there.
// Bodies of comparable mass keep their velocity.
export function moveBody(bodies, id, position) {
  const others = bodies.filter((item) => item.id !== id);
  const host = others.length ? holderOf(others, position) : null;
  return bodies.map((item) => {
    if (item.id !== id) return item;
    const orbits = host && host.mass >= ORBIT_MASS_RATIO * item.mass;
    return { ...item, position, velocity: orbits ? circularOrbitVelocity(host, position, item.mass) : item.velocity };
  });
}

const COPY_PLACES = 36; // on an orbit

// One more of the same. A body that circles something much heavier gets a copy on the same orbit, a part of a turn away.
// Any other gets one next to it, "gap" units away, where there is most room, and orbits follow as for a new body.
export function copyBody(simulation, id, gap) {
  const { bodies } = simulation;
  const body = bodies.find((item) => item.id === id);
  if (!body || bodies.length >= MAX_BODIES) return null;
  const others = bodies.filter((item) => item !== body);
  const host = others.length && !isSpread(body) ? holderOf(others, body.position) : null;
  const circles = Boolean(host) && host.mass >= ORBIT_MASS_RATIO * body.mass;
  const room = ({ x, y }) => Math.min(...bodies.filter((item) => !circles || item !== host).map((item) => apartOf(item.position, { x, y })));
  const roomiest = (places) => places.reduce((best, place) => (room(place) > 1.01 * room(best) ? place : best));
  if (circles) {
    const turned = (key, angle) => {
      const [x, y] = [body[key].x - host[key].x, body[key].y - host[key].y];
      return { x: host[key].x + x * Math.cos(angle) - y * Math.sin(angle), y: host[key].y + x * Math.sin(angle) + y * Math.cos(angle) };
    };
    const place = roomiest(Array.from({ length: COPY_PLACES - 1 }, (_, i) => 2 * Math.PI * (i + 1) / COPY_PLACES).map((angle) => ({ ...turned("position", angle), angle })));
    return { bodies: [...bodies, createBody(bodies, body.object ?? body.mass, { x: place.x, y: place.y }, turned("velocity", place.angle))], newOrbits: false, crowded: false, before: simulation };
  }
  const around = Array.from({ length: 8 }, (_, i) => ({ x: body.position.x + gap * Math.cos(i * Math.PI / 4), y: body.position.y + gap * Math.sin(i * Math.PI / 4) }));
  return placeBody(simulation, body.object ?? body.mass, roomiest(around));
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

// Height over the map and speed up or down, where a galaxy has them (see through.js), stand at the end of a row after this mark.
const HEIGHT = "z";

// Five numbers per body, plus five cells describing its object if it has one, plus who it is if it is a known body,
// plus mass, radius and temperature if they were set by separate sliders.
export function encodeBodies(bodies) {
  return bodies.map(({ mass, position, velocity, object, height, climb }) => [
    ...[mass, position.x, position.y, velocity.x, velocity.y].map(rounded),
    ...(object ? [object.kind, ...[object.mass, object.radius, object.temperature, object.life].map(rounded), ...(object.named || object.own ? [object.named ?? ""] : []), ...(object.own ? [object.own.mass, object.own.radius, object.own.temperature].map((value) => rounded(value ?? null)) : [])] : []),
    ...(height === undefined ? [] : [HEIGHT, rounded(height), rounded(climb)])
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
  const heights = rows.map((row) => (row.at(-3) === HEIGHT ? row.splice(-3).slice(1) : null));
  if (rows.length > MAX_BODIES || !rows.every(validRow) || !heights.every((pair) => !pair || pair.every((cell, i) => isNumber(cell) && Math.abs(Number(cell)) <= [LIMITS[1], LIMITS[3]][i]))) return null;
  return rows.reduce((bodies, row, i) => {
    const [mass, x, y, vx, vy] = row.slice(0, 5).map(Number);
    const [objectMass, radius, temperature, life] = row.slice(6, 10).map((cell) => (cell === "" ? undefined : Number(cell)));
    const own = row.length === 14 ? Object.fromEntries(["mass", "radius", "temperature"].map((name, i) => [name, Number(row[11 + i])])) : undefined;
    const what = row.length === 5 ? mass : createObject(row[5], { mass: objectMass, radius, temperature, life, named: row[10] || undefined, own });
    return [...bodies, { ...createBody(bodies, what, { x, y }, { x: vx, y: vy }), ...(heights[i] && { height: Number(heights[i][0]), climb: Number(heights[i][1]) }) }];
  }, []);
}
