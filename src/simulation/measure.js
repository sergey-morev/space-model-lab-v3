// Measuring one body by hand, as in a lesson: how far it is from what it circles, and a stopwatch that runs on the time of the map.
import { APP_CONFIG } from "../config.js";
import { isEater } from "./tides.js";
import { holderOf } from "./turning.js";

const STEPS_PER_TURN = 50; // fewer make a round orbit useless
const SAFE = 1.3; // so many times farther than the distance at which a body is torn apart
const DIRECTIONS = 36;
export const FARTHEST = 500; // units of the map

export const createMeasure = (id) => ({ id, center: null, nearest: Infinity, farthest: 0, swept: 0, angle: null, started: null, stopped: null, mark: null });

const away = (from, to) => ({ x: to.position.x - from.position.x, y: to.position.y - from.position.y });

// The body being measured, what it circles, and the distance between them; null where it circles nothing.
export function pairOf({ measure, bodies }) {
  const body = bodies.find(({ id }) => id === measure?.id);
  const center = body && (bodies.find(({ id }) => id === measure.center) ?? holderOf(bodies, body));
  return center ? { body, center, far: Math.hypot(body.position.x - center.position.x, body.position.y - center.position.y) } : null;
}

export function stepMeasure(simulation) {
  const { measure } = simulation;
  const pair = pairOf(simulation);
  if (!pair) return;
  measure.center = pair.center.id;
  measure.nearest = Math.min(measure.nearest, pair.far);
  measure.farthest = Math.max(measure.farthest, pair.far);
  const { x, y } = away(pair.center, pair.body);
  const angle = Math.atan2(y, x);
  if (measure.angle !== null) measure.swept += Math.atan2(Math.sin(angle - measure.angle), Math.cos(angle - measure.angle));
  measure.angle = angle;
}

// Half the long axis of the orbit, the distance of Kepler's law. It is known only after a full turn.
export const averageOf = ({ nearest, farthest, swept }) => (Math.abs(swept) >= 2 * Math.PI ? (nearest + farthest) / 2 : null);

// The first press starts the stopwatch and marks the direction in which the body stands, the second stops it.
export function pressStopwatch(simulation) {
  const { measure, time } = simulation;
  if (measure.started !== null && measure.stopped === null) return { ...measure, stopped: time };
  const pair = pairOf(simulation);
  return { ...measure, started: time, stopped: null, mark: pair && away(pair.center, pair.body) };
}
export const clearStopwatch = (measure) => ({ ...measure, started: null, stopped: null, mark: null });
export const elapsed = ({ measure, time }) => (measure?.started === null || !measure ? 0 : (measure.stopped ?? time) - measure.started);

// The star of a map for adding and weighing: what the chosen body circles, or the heaviest body.
export const starOf = (simulation) => pairOf(simulation)?.center ?? simulation.bodies.reduce((most, body) => (body.mass > (most?.mass ?? 0) ? body : most), null);

// The smallest round orbit that the step of this map can follow and in which nothing is torn apart.
export function closest({ nearTides, pace }, star) {
  const followed = Math.cbrt(star.mass * (STEPS_PER_TURN * APP_CONFIG.physics.timeStep * pace / (2 * Math.PI)) ** 2);
  return Math.max(followed, nearTides && isEater(star) ? SAFE * nearTides.radius : 0);
}

// A place at this distance from the star, in the direction with the most room.
export function freePlace(bodies, star, far) {
  const others = bodies.filter((body) => body !== star);
  const places = Array.from({ length: DIRECTIONS }, (_, i) => {
    const angle = 2 * Math.PI * i / DIRECTIONS;
    const at = { x: star.position.x + far * Math.cos(angle), y: star.position.y + far * Math.sin(angle) };
    return { at, room: Math.min(Infinity, ...others.map(({ position }) => Math.hypot(position.x - at.x, position.y - at.y))) };
  });
  return places.reduce((best, place) => (place.room > best.room ? place : best)).at;
}
