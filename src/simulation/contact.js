import { KINDS, createObject, describe, inferObject, withMass } from "../objects/catalog.js";
import { birthMassFor } from "../objects/stellar.js";
import { setObject } from "./edit.js";
import { isEater } from "./tides.js";

// Ordinary bodies that touch become one: planets, stars, white dwarfs and small bodies, in every scene where bodies
// are torn apart (see rules.js). Black holes and neutron stars have their own rule in tides.js.
// Mass and momentum stay the same. In nature a part is thrown out, and fast grazing bodies may part again.

const AU = 215.03; // radii of the Sun
const TOUCH = 0.02; // chosen for the picture: planets and stars of true size would hardly ever meet on a map
// The fixed step follows an encounter down to about this many times the cube root of mass times step squared.
// Closer in, a passing body gets a false kick and everything flies apart.
const RESOLVED = 2;
const HEAVIEST_WHITE_DWARF = KINDS["white-dwarf"].mass[1];
const SHAPELESS = new Set(["cloud", "supernova", "nebula"]);
const views = new WeakMap(); // objects never change, a slider makes a new one

function viewOf(object) {
  if (!views.has(object)) views.set(object, describe(object));
  return views.get(object);
}

const isSmall = (body) => ["comet", "asteroid"].includes(body.object?.kind);

// The radius of a body in units of the map. Invented scenes have no true scale, so there it does not count.
export function radiusOnMap(body, au) {
  if (!au || !body.object || SHAPELESS.has(body.glyph)) return 0;
  return (viewOf(body.object).radius ?? 0) / AU / au;
}

export const contactOf = (a, b, dt, au) => Math.max(
  isSmall(a) || isSmall(b) ? 0 : TOUCH, radiusOnMap(a, au) + radiusOnMap(b, au), RESOLVED * Math.cbrt((a.mass + b.mass) * dt * dt));

// How close two bodies came during the last step.
function nearest(a, b, dt) {
  const [x, y] = [a.position.x - b.position.x, a.position.y - b.position.y];
  const [u, v] = [(a.velocity.x - b.velocity.x) * dt, (a.velocity.y - b.velocity.y) * dt];
  const back = Math.max(0, Math.min(1, (x * u + y * v) / (u * u + v * v || 1)));
  return Math.hypot(x - back * u, y - back * v);
}

const weighs = (object, mass) => Math.abs(viewOf(object).mass / mass - 1) < 1e-6;

// What the heavier body is after it has taken in the other one.
function grown(heavy, light, mass) {
  const { object } = heavy;
  const { mass: range, life } = KINDS[object.kind];
  if (heavy.glyph === "white-dwarf" && mass > HEAVIEST_WHITE_DWARF) return createObject("neutron", { mass, temperature: 1e7 });
  if (mass <= range[1]) {
    const [r, s] = [heavy, light].map((body) => viewOf(body.object).radius ?? 0);
    const wider = object.radius && s < r ? { radius: Math.cbrt(r ** 3 + s ** 3) } : {};
    const tries = [
      () => (life && !object.own ? createObject(object.kind, { ...object, mass: birthMassFor(mass, object.life, range) }) : withMass({ ...object, ...wider }, mass)),
      () => createObject(object.kind, { ...object, own: { ...object.own, mass } })
    ];
    for (const attempt of tries) {
      const next = attempt();
      if (weighs(next, mass)) return next;
    }
  }
  return inferObject(mass);
}

export function become(a, b) {
  const [heavy, light] = a.mass >= b.mass ? [a, b] : [b, a];
  const mass = a.mass + b.mass;
  const [next] = setObject([heavy], heavy.id, grown(heavy, light, mass));
  const mean = (key) => Object.fromEntries(["x", "y"].map((axis) => [axis, (a.mass * a[key][axis] + b.mass * b[key][axis]) / mass]));
  return { heavy, light, next: { ...next, mass, position: mean("position"), velocity: mean("velocity") } };
}

export function stepContacts(simulation, dt) {
  const { tides, bodies, au } = simulation;
  for (let i = 0; i < bodies.length; i += 1) {
    if (isEater(bodies[i])) continue;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const [a, b] = [bodies[i], bodies[j]];
      if (isEater(b) || nearest(a, b, dt) >= contactOf(a, b, dt, au)) continue;
      const { heavy, light, next } = become(a, b);
      simulation.bodies = bodies.filter((body) => body !== light).map((body) => (body === heavy ? next : body));
      tides.heat.set(next.id, light.mass > 1e-3 * heavy.mass ? 1 : 0.3);
      tides.events += 1;
      const became = next.object.kind === heavy.object.kind ? null : viewOf(next.object).label;
      tides.last = { name: light.name, eater: heavy.name, touched: true, alike: light.mass > 0.1 * heavy.mass, became };
      return; // one at a time, the next pair in the next step
    }
  }
}
