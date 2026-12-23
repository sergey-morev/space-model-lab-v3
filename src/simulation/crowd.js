// The faint old stars around the giant black hole in the middle of our Galaxy: weightless points that feel giants only.
// Published: they crowd toward the hole, with a density that falls as distance to the power of 1.4
// (Gallego-Cano et al. 2018), and for the bright stars there long, narrow orbits are common (Gillessen et al. 2017).
// Their number, places and directions are invented.
const GIANT = 1e5; // Suns; only such bodies pull the points
const DENSITY = 1.4;
const NARROWEST = 0.95;
const COLORS = ["#ffcf9e", "#ffb87a", "#ffe3c2", "#ffa66b"];

const isGiant = (body) => body.mass >= GIANT;
const part = (i, step) => (i * step + 0.37) % 1; // evenly spread numbers from 0 to 1, always the same

// Kepler's equation: the angle along the orbit for a moment of the turn. Stars spend most of their time far out.
function placeAt(moment, e) {
  let [low, high] = [0, 2 * Math.PI];
  for (let i = 0; i < 40; i += 1) {
    const middle = (low + high) / 2;
    if (middle - e * Math.sin(middle) < moment) low = middle;
    else high = middle;
  }
  return low;
}

// config: how many points, and the size of the widest orbit in scene units.
export function createCrowd(bodies, { count, reach }, before = null) {
  if (before) return { points: before.points.map((point) => ({ ...point })) };
  const hole = bodies.find(isGiant);
  if (!hole) return { points: [] };
  const points = Array.from({ length: count }, (_, i) => {
    const size = reach * Math.max(0.02, part(i, 0.8191725)) ** (1 / (3 - DENSITY));
    const e = Math.min(NARROWEST, Math.sqrt(part(i, 0.6710436)));
    const along = placeAt(2 * Math.PI * part(i, 0.5497005), e);
    const turn = 2 * Math.PI * part(i, 0.7548777);
    const way = i % 2 ? 1 : -1;
    const wide = Math.sqrt(1 - e * e);
    const swing = way * Math.sqrt(hole.mass / size) / (1 - e * Math.cos(along));
    const [x, y] = [size * (Math.cos(along) - e), size * wide * Math.sin(along)];
    const [vx, vy] = [-swing * Math.sin(along), swing * wide * Math.cos(along)];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return {
      x: hole.position.x + x * cos - y * sin, y: hole.position.y + x * sin + y * cos,
      vx: hole.velocity.x + vx * cos - vy * sin, vy: hole.velocity.y + vx * sin + vy * cos, color: COLORS[i % COLORS.length]
    };
  });
  return { points };
}

// Half a step of drift, the pull of the giants in the middle of the step, half a step of drift.
// A point that comes closer than "edge" is swallowed.
export function stepCrowd({ bodies, crowd, nearTides }, dt) {
  const edge = nearTides?.radius ?? 0;
  const giants = bodies.filter(isGiant).map(({ position, velocity, mass }) => [position.x - 0.5 * dt * velocity.x, position.y - 0.5 * dt * velocity.y, mass]);
  crowd.points = crowd.points.filter((point) => {
    point.x += 0.5 * dt * point.vx;
    point.y += 0.5 * dt * point.vy;
    for (const [x, y, mass] of giants) {
      const [dx, dy] = [x - point.x, y - point.y];
      const away = Math.hypot(dx, dy);
      if (away < edge) return false;
      const pull = mass / away ** 3 * dt;
      point.vx += pull * dx;
      point.vy += pull * dy;
    }
    point.x += 0.5 * dt * point.vx;
    point.y += 0.5 * dt * point.vy;
    return true;
  });
}
