import { AGING, quasarOutput, yearsAt } from "../objects/aging.js";
import { createObject, describe, inferObject } from "../objects/catalog.js";
import { luminosityOf } from "../objects/stellar.js";
import { setObject } from "./edit.js";

// Starlight: how warm planets get, and where water could be liquid.
// It reads positions and changes only the temperature of planets, never masses or motion.
// Luminosities are in Suns and distances in astronomical units, so light is in units of what Earth gets.

const SUN_RADIUS_AU = 0.00465;
const BALANCE = 278.6; // K, for a black ball at 1 AU from the Sun
const REFLECTED = 0.3; // share of the light sent back, as for Earth. Jupiter sends back half (Li et al. 2018), but for its total this and the older inner heat in aging.js cancel
const DARK = 0.04; // a comet nucleus is as dark as coal, and many asteroids are not much brighter
const AIR = 1.13; // rocky planets are given air like Earth's, which makes 255 K into 288 K
const CHANGE = 0.003; // smaller changes of temperature are not worth a redraw

// Limits of the habitable zone, Kopparapu et al. 2014, for a planet of one Earth mass: water starts to boil away, and carbon dioxide can warm no more.
const INNER = [1.107, 1.332e-4, 1.58e-8, -8.308e-12, -1.931e-15];
const OUTER = [0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16];
const VALID = [2600, 7200]; // K, stars covered by the paper; others use the nearest end
const limit = (coefficients, temperature) => {
  const t = Math.max(VALID[0], Math.min(VALID[1], temperature)) - 5780;
  return coefficients.reduce((sum, value, power) => sum + value * t ** power, 0);
};

// These shine mostly in X-rays or ultraviolet. They heat, but have no zone fit for life.
const HARSH = new Set(["neutron", "pulsar", "magnetar", "quasar", "supernova"]);
const SUPERNOVA = 1e9; // Suns of light while a star explodes

export const isLit = (object) => AGING[object.kind]?.lit === true;
const guesses = new Map();
const guess = (mass) => {
  if (!guesses.has(mass)) guesses.set(mass, inferObject(mass));
  return guesses.get(mass);
};

function lampOf(body) {
  const object = body.object ?? guess(body.mass);
  if (isLit(object)) return null;
  const { about, mass, radius, temperature } = describe(object);
  const luminosity = about === "supernova" ? SUPERNOVA : about === "cloud" || !temperature ? 0
    : about === "quasar" ? quasarOutput(mass, yearsAt(AGING.quasar.years, object.life)) : luminosityOf(radius, temperature);
  if (!(luminosity > 0)) return null;
  return {
    id: body.id, position: body.position, velocity: body.velocity, luminosity, radius: Math.max(1e-4, (radius ?? 1) * SUN_RADIUS_AU),
    inner: HARSH.has(about) ? null : limit(INNER, temperature), outer: HARSH.has(about) ? null : limit(OUTER, temperature)
  };
}

// Everything in a scene that shines, for a length unit of "au" astronomical units.
export const lampsOf = (bodies) => bodies.map(lampOf).filter(Boolean);

// Light at a point. hot reaches 1 at the inner limit of the zone, warm falls to 1 at the outer one.
// Several stars add up, each weighted by its color, as in studies of planets with two suns.
export function lightAt(lamps, au, { x, y }) {
  const sum = { flux: 0, hot: 0, warm: 0 };
  for (const lamp of lamps) {
    const distance = Math.max(lamp.radius, au * Math.hypot(x - lamp.position.x, y - lamp.position.y));
    const flux = lamp.luminosity / distance ** 2;
    sum.flux += flux;
    if (lamp.inner) {
      sum.hot += flux / lamp.inner;
      sum.warm += flux / lamp.outer;
    }
  }
  return sum;
}

export const balanceTemperature = (flux, reflected = REFLECTED) => BALANCE * (flux * (1 - reflected)) ** 0.25;
const temperatureIn = (kind, flux) => balanceTemperature(flux, kind === "comet" || kind === "asteroid" ? DARK : REFLECTED) * (kind === "rocky" ? AIR : 1);

export function placeOf({ flux, hot, warm }) {
  if (flux < 1e-6) return "dark";
  if (hot === 0) return "harsh";
  return hot > 1 ? "hot" : warm < 1 ? "cold" : "zone";
}

// A planet at the temperature its light gives it. The same object comes back if hardly anything changed.
export function warm(object, flux) {
  if (!isLit(object)) return object;
  const temperature = temperatureIn(object.kind, flux);
  const next = createObject(object.kind, { ...object, temperature });
  return Math.abs(next.temperature / object.temperature - 1) < CHANGE ? object : next;
}

// The same bodies, with planets warmed by the stars around them.
export function warmPlanets(bodies, au) {
  if (!au || !bodies.some((body) => body.object && isLit(body.object))) return bodies;
  const lamps = lampsOf(bodies);
  return bodies.reduce((all, body) => {
    if (!body.object || !isLit(body.object)) return all;
    const object = warm(body.object, lightAt(lamps, au, body.position).flux);
    return object === body.object ? all : setObject(all, body.id, object);
  }, bodies);
}

// Where the tails of a comet point: gas straight away from the light, dust lagging behind the motion.
// away is a unit vector; lean runs from -1 to 1 and tells how far and to which side the dust falls back.
export function tailOf(lamps, { position, velocity }) {
  const away = { x: 0, y: 0 };
  let main = null;
  let most = 0;
  for (const lamp of lamps) {
    const [dx, dy] = [position.x - lamp.position.x, position.y - lamp.position.y];
    const distance = Math.hypot(dx, dy) || 1e-9;
    const flux = lamp.luminosity / distance ** 2;
    away.x += flux * dx / distance;
    away.y += flux * dy / distance;
    if (flux > most) [main, most] = [lamp, flux];
  }
  const size = Math.hypot(away.x, away.y);
  if (!size) return null;
  const unit = { x: away.x / size, y: away.y / size };
  const [vx, vy] = [velocity.x - (main.velocity?.x ?? 0), velocity.y - (main.velocity?.y ?? 0)];
  return { away: unit, lean: (unit.y * vx - unit.x * vy) / (Math.hypot(vx, vy) || 1) };
}

// Radii of the zone around a single star, in length units of the scene.
export const zoneOf = ({ luminosity, inner, outer }, au) => [Math.sqrt(luminosity / inner) / au, Math.sqrt(luminosity / outer) / au];
