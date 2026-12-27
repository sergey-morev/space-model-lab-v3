// The Sun pulls on a planet and its moon although it is far outside their map. The map falls around the Sun together with
// them, so only the difference counts: the pull on a body less the pull on the middle of the map.
// On top of the chosen way to compute gravity, half a push before each step and half after it.
// The Sun runs on its Kepler orbit, seen from the middle of the map, and nothing on the map acts back on it.
import { EARTH_IN_SUNS, MOON_IN_SUNS, sunOfEarth } from "./earth-start.js";
import { daysPerUnit } from "./real-systems.js";

const NEXT_TO = 1; // units of the map, inside the Sun: no endless pull on a body thrown right into it

// For the rules of a map: the orbit of the Sun in units of the map, from one place and speed.
export function sunOn(au) {
  const { x, y, vx, vy } = sunOfEarth(au, daysPerUnit(au));
  const mass = 1 + EARTH_IN_SUNS + MOON_IN_SUNS;
  const far = Math.hypot(x, y);
  const spin = x * vy - y * vx;
  const [ex, ey] = [vy * spin / mass - x / far, -vx * spin / mass - y / far]; // points to the closest place
  const e = Math.hypot(ex, ey);
  const size = 1 / (2 / far - (vx * vx + vy * vy) / mass);
  const swept = Math.atan2((x * vx + y * vy) / Math.sqrt(mass * size), 1 - far / size);
  return { e, size, nearest: Math.atan2(ey, ex), first: swept - e * Math.sin(swept), pace: Math.sqrt(mass / size ** 3) };
}

// Where the Sun is, by Kepler's equation. time: units of the map since the start of 1 January 2000.
export function sunAt({ e, size, nearest, first, pace }, time) {
  const mean = first + pace * time;
  let swept = mean;
  for (let i = 0; i < 6; i += 1) swept -= (swept - e * Math.sin(swept) - mean) / (1 - e * Math.cos(swept));
  const [along, wide] = [size * (Math.cos(swept) - e), size * Math.sqrt(1 - e * e) * Math.sin(swept)];
  return { x: along * Math.cos(nearest) - wide * Math.sin(nearest), y: along * Math.sin(nearest) + wide * Math.cos(nearest) };
}

// when.work, if there is one, collects the energy that the Sun has brought in or taken away.
function push(bodies, sun, time, dt, when) {
  const { x, y } = sunAt(sun, time);
  const middle = 1 / Math.hypot(x, y) ** 3;
  return bodies.map((body) => {
    const [dx, dy] = [x - body.position.x, y - body.position.y];
    const share = 1 / Math.max(NEXT_TO, Math.hypot(dx, dy)) ** 3;
    const [u, v] = [dt * (dx * share - x * middle), dt * (dy * share - y * middle)];
    const { velocity } = body;
    if (when.work !== undefined) when.work += body.mass * (u * (velocity.x + u / 2) + v * (velocity.y + v / 2));
    return { ...body, velocity: { x: velocity.x + u, y: velocity.y + v } };
  });
}

// step: moves the bodies by everything else. when.time: the time on the clock of the map before this step.
// late: how long the Sun had been on its way when that clock was set to zero, as after every edit.
export function moveUnderSun(bodies, dt, { sun, clockBefore }, when, step) {
  const time = clockBefore + when.time;
  return push(step(push(bodies, sun, time, dt / 2, when)), sun, time + dt, dt / 2, when);
}
