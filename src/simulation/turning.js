// Measures how the orbit of one body turns: the direction of its closest point, from one pass to the next.
const FULL = 2 * Math.PI;
const STRONG = 0.01; // G M / (c^2 p): beyond this the formula of 1915 is off by 5% and more, by comparison with the exact orbit of a light body
const ROUND = 0.02; // an orbit rounder than this has no closest point worth following
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const createTurning = (id) => ({ id, center: null, last: null, first: null, passes: 0, turned: 0, angle: 0, far: 0, expected: null, strong: false, round: false });

// The body that holds another one, never one much lighter than itself, or the Sun would circle Mercury: not the strongest pull, or the Moon would belong to the Sun.
export const holderOf = (bodies, body) => bodies.filter((item) => item !== body && item.mass > 0 && 2 * item.mass > body.mass)
  .map((item) => ({ item, grip: item.mass / Math.hypot(item.position.x - body.position.x, item.position.y - body.position.y) ** 3 }))
  .sort((a, b) => b.grip - a.grip)[0]?.item;

// The ellipse a body would follow from here under Newton's law alone.
function ellipse(center, body) {
  const [x, y] = [body.position.x - center.position.x, body.position.y - center.position.y];
  const [u, w] = [body.velocity.x - center.velocity.x, body.velocity.y - center.velocity.y];
  const [mass, far, spin] = [center.mass + body.mass, Math.hypot(x, y), x * w - y * u];
  const [ex, ey] = [w * spin / mass - x / far, -u * spin / mass - y / far];
  return { angle: Math.atan2(ey, ex), e: Math.hypot(ex, ey), width: spin * spin / mass, mass, far, way: Math.sign(spin), outward: x * u + y * w };
}

// lightSpeed: in units of the map. The expected angle per turn is the formula of 1915, 6 pi G M / (c^2 a (1 - e^2)).
export function stepTurning(simulation) {
  const { turning, bodies, time, lightSpeed } = simulation;
  const body = bodies.find((item) => item.id === turning.id);
  const center = body && (bodies.find((item) => item.id === turning.center) ?? holderOf(bodies, body));
  if (!center) return;
  turning.center = center.id;
  const now = { ...ellipse(center, body), time };
  const { last } = turning;
  turning.last = now;
  turning.bound = now.e < 1;
  turning.round = now.e < ROUND;
  if (!turning.bound || turning.round) return;
  // Taken at the far point, where the body is slowest and Newton's ellipse describes the orbit best.
  if (now.far >= turning.far) {
    turning.far = now.far;
    const strength = lightSpeed ? now.mass / (lightSpeed ** 2 * now.width) : 0;
    turning.strong = strength > STRONG;
    turning.expected = strength && !turning.strong ? 3 * FULL * strength : null;
  }
  if (!last || last.outward >= 0 || now.outward < 0) return;
  turning.far = 0;
  const part = last.outward / (last.outward - now.outward);
  const [angle, at] = [last.angle + part * wrap(now.angle - last.angle), last.time + part * (time - last.time)];
  if (turning.first === null) {
    turning.first = at;
  } else {
    turning.turned += now.way * wrap(angle - turning.angle);
    turning.passes += 1;
    turning.period = (at - turning.first) / turning.passes;
  }
  turning.angle = angle;
}
