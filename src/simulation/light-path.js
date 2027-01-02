// The path of light past a black hole that does not spin, by Einstein's exact law. Numbers in, numbers out; nothing on a map moves by it.
// All lengths are counted in radii of the horizon, so one path is true for a hole of any mass.

// Light aimed closer to the middle than this is caught: 1.5 times the square root of 3 (Perlick and Tsupko, 2022).
export const EDGE = 1.5 * Math.sqrt(3);
// Here light can circle the hole, but the slightest push sends it in or out.
export const CIRCLE = 1.5;

const STEP = 0.02; // radians around the hole; keeps the turn right to a millionth, see rays-check.js
const FULL = 40; // radians: only light aimed within a hair of the edge goes on circling for so long

// One step of the law u'' = -u + 1.5 u², with u = 1 / distance and v its change with the angle (Runge and Kutta, fourth order).
export function stepLight(u, v, step) {
  const bend = (at) => -at + 1.5 * at * at;
  const [k1, l1] = [v, bend(u)];
  const [k2, l2] = [v + step / 2 * l1, bend(u + step / 2 * k1)];
  const [k3, l3] = [v + step / 2 * l2, bend(u + step / 2 * k2)];
  const [k4, l4] = [v + step * l3, bend(u + step * k3)];
  return [u + step / 6 * (k1 + 2 * k2 + 2 * k3 + k4), v + step / 6 * (l1 + 2 * l2 + 2 * l3 + l4)];
}

// aim: how far beside the middle the light would pass if nothing bent it.
// Returns { caught, turn, points }: turn in radians, null if caught; points as { x, y }, the light coming from the left.
export function lightPath(aim) {
  if (!(aim > 0)) return { caught: true, turn: null, points: [{ x: -1000, y: 0 }, { x: -1, y: 0 }] };
  const step = STEP * Math.min(1, aim);
  const points = [{ x: -1000 * Math.max(1, aim), y: aim }];
  let [u, v, angle] = [0, 1 / aim, 0];
  while (angle < FULL) {
    const [nextU, nextV] = stepLight(u, v, step);
    if (nextU >= 1) { // it crosses the horizon
      const at = angle + step * (1 - u) / (nextU - u);
      points.push({ x: -Math.cos(at), y: Math.sin(at) });
      return { caught: true, turn: null, points };
    }
    if (nextU <= 0) { // it is far away again; there u is small and follows a sine
      const out = angle + Math.atan2(u, -v);
      const last = points.at(-1);
      const far = 1000 * Math.max(1, aim);
      points.push({ x: last.x - far * Math.cos(out), y: last.y + far * Math.sin(out) });
      return { caught: false, turn: out - Math.PI, points };
    }
    [u, v, angle] = [nextU, nextV, angle + step];
    points.push({ x: -Math.cos(angle) / u, y: Math.sin(angle) / u });
  }
  return { caught: true, turn: null, points };
}

// The simple formula for light that passes far away, in radians: 4 G M / (c² aim).
export const weakTurn = (aim) => 2 / aim;

const degrees = (angle) => (angle * 180 / Math.PI).toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

// What the page says when many rays are drawn.
export const MANY_RAYS = "Orange rays fall into the hole, blue ones get past it. The white one is yours.";

// What the page says about one ray.
export function rayText(aim) {
  const { caught, turn } = lightPath(aim);
  const said = `Aim ${aim.toFixed(2)}: `;
  if (caught) return `${said}caught, it falls into the hole`;
  return `${said}turned by ${degrees(turn)}°${turn > 2 * Math.PI ? ", more than a full circle" : ""}. The simple formula says ${degrees(weakTurn(aim))}°`;
}

// The part of space the map shows: the hole, the highest aim above it, and room for the words above and below.
const [TOP, BOTTOM, SIDE] = [11, -4.5, 8];
export function rayFrame({ width, height }) {
  const zoom = Math.min(width / (2 * SIDE), 0.78 * height / (TOP - BOTTOM));
  return { zoom, center: { x: 0, y: (TOP + BOTTOM) / 2 - 0.05 * height / zoom } };
}
