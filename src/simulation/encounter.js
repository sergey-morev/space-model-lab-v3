// How close two bodies came during the last step. Two heavy ones can fall through each other within one, and be far apart again at its end.
export function nearest(a, b, dt) {
  const [x, y] = [a.position.x - b.position.x, a.position.y - b.position.y];
  const [u, v] = [(a.velocity.x - b.velocity.x) * dt, (a.velocity.y - b.velocity.y) * dt];
  const back = Math.max(0, Math.min(1, (x * u + y * v) / (u * u + v * v || 1)));
  return Math.hypot(x - back * u, y - back * v);
}
