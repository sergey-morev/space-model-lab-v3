import { APP_CONFIG, AU_KM } from "../config.js";
import { contactOf, become, radiusOnMap } from "./contact.js";
import { isEater } from "./tides.js";

// A moon or a planet that comes too close to something much heavier is torn apart, because the near side is pulled
// more than the far side. A drop of fluid has no shape left closer than 2.46 times
// (radius of the heavy one) * cube root of (its density / density of the drop); the radius of the heavy one cancels out.
// Bodies more than about 100 km wide are held together by their own gravity, not by firmness, so they are taken as drops.
// Sources: docs/SOURCES.md. It needs true sizes and distances, and it works wherever the limit lies outside the place
// where the two would touch on the map. Black holes and neutron stars have their own rule in tides.js.
const DROP = 2.46;
const WIDE_KM = 100;
const LIGHT = 0.1; // the formula is meant for a light body next to a heavy one
// Stars lose their gas in another way.
export const SOLID = new Set(["rocky", "ice", "gas", "asteroid", "comet"]);
const STONES = 300; // drawn for one body
const MOST = 1200;
const FADING = 0.4; // units of time, at the usual clock, in which stones go out that have lost their planet

// How close this body could come to one of mass 1; 0 if it cannot be torn apart.
function reachOf(light, au) {
  if (!au || !SOLID.has(light.object?.kind)) return 0;
  const radius = radiusOnMap(light, au);
  return 2 * radius * au * AU_KM < WIDE_KM ? 0 : DROP * radius / Math.cbrt(light.mass);
}

// How close to the heavy body the light one can come, in units of the map; 0 if the rule does not apply.
// reach: known already where one light body is compared with all others in every step.
export const limitOf = (heavy, light, au, reach = reachOf(light, au)) =>
  (!reach || light.mass > LIGHT * heavy.mass || isEater(heavy) ? 0 : reach * Math.cbrt(heavy.mass));

const apart = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);

// What would tear this body apart first, and how close to it: for the circle on the map.
export function dangerFor({ bodies, tides, au, pace = 1 }, id) {
  const body = tides && bodies.find((item) => item.id === id);
  if (!body) return null;
  const dt = APP_CONFIG.physics.timeStep * pace;
  const found = bodies.filter((item) => item !== body).map((center) => ({ center, radius: limitOf(center, body, au) })).map((item) => ({ ...item, km: item.radius * au * AU_KM }))
    .filter(({ center, radius }) => radius > contactOf(center, body, dt, au));
  return found.sort((a, b) => apart(a.center, body) - a.radius - apart(b.center, body) + b.radius)[0] ?? null;
}

// The stones fill a body stretched to twice its width, pointing at the planet, that turns once per orbit as large moons do.
// The inner ones are then too slow for their distance and the outer ones too fast, so they spread along the orbit into a ring.
function scatter(tides, heavy, light, au) {
  const [x, y] = [light.position.x - heavy.position.x, light.position.y - heavy.position.y];
  const [vx, vy] = [light.velocity.x - heavy.velocity.x, light.velocity.y - heavy.velocity.y];
  const turning = (x * vy - y * vx) / (x * x + y * y);
  const radius = radiusOnMap(light, au);
  const [long, short] = [radius * 2 ** (2 / 3), radius / 2 ** (1 / 3)];
  const heading = Math.atan2(y, x);
  tides.stones.splice(0, Math.max(0, tides.stones.length + STONES - MOST));
  for (let i = 0; i < STONES; i += 1) {
    // Evenly over an ellipse, the same every time.
    const [far, angle] = [Math.sqrt((i + 0.5) / STONES), i * 2.399963];
    const [out, side] = [long * far * Math.cos(angle), short * far * Math.sin(angle)];
    const [dx, dy] = [out * Math.cos(heading) - side * Math.sin(heading), out * Math.sin(heading) + side * Math.cos(heading)];
    tides.stones.push({
      x: light.position.x + dx, y: light.position.y + dy,
      vx: light.velocity.x - turning * dy, vy: light.velocity.y + turning * dx,
      host: heavy.id, color: light.color
    });
  }
}

// Stones feel only the planet. Those that reach its clouds or its ground are gone.
function moveStones(tides, bodies, dt, { au, pace }) {
  const hosts = new Map(bodies.map((body) => [body.id, { body, edge: radiusOnMap(body, au) }]));
  tides.stones = tides.stones.filter((stone) => {
    const host = hosts.get(stone.host);
    if (!host) stone.fade ??= 1;
    if (stone.fade !== undefined) stone.fade -= dt / pace / FADING;
    if (stone.fade <= 0) return false;
    if (host) {
      const [x, y] = [stone.x - host.body.position.x, stone.y - host.body.position.y];
      const r = Math.hypot(x, y);
      if (r < host.edge) {
        tides.heat.set(stone.host, Math.min(1, (tides.heat.get(stone.host) ?? 0) + 0.01));
        return false;
      }
      const pull = host.body.mass / r ** 3 * dt;
      stone.vx -= pull * x;
      stone.vy -= pull * y;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    return true;
  });
}

// The mass of the stones counts at the planet from then on: seen from outside, a ring pulls almost like that.
export function stepBreakup(simulation, dt) {
  const { tides, bodies, au } = simulation;
  if (tides.stones.length) moveStones(tides, bodies, dt, simulation);
  if (!au) return;
  for (const light of bodies) {
    const reach = reachOf(light, au);
    const heavy = reach && bodies.find((item) => {
      const limit = item === light ? 0 : limitOf(item, light, au, reach);
      return limit && apart(item, light) < limit && limit > contactOf(item, light, dt, au);
    });
    if (!heavy) continue;
    scatter(tides, heavy, light, au);
    const { next } = become(heavy, light);
    simulation.bodies = bodies.filter((body) => body !== light).map((body) => (body === heavy ? next : body));
    tides.events += 1;
    tides.last = { name: light.name, eater: heavy.name, ring: true, km: limitOf(heavy, light, au) * au * AU_KM };
    return; // one at a time, the next one in the next step
  }
}
