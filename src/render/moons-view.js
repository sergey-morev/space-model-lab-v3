import { angleOf, moonsOf } from "../simulation/moons.js";

const WIDEST = 12; // pixels per step of the scale below
const WIDE_MAP = 0.09; // on a wide map the circles shrink with the zoom, so that they do not cover it
const TIGHTEST = 1.7;
const NAMES_FROM = 8;

// Where moons are drawn: in the right order, but far closer together than they are. At true distances they
// would hide inside the dot of their planet. planet: { x, y, r, reach } on the screen, room: free space around it.
export function placeMoons(moons, planet, { room, clock, ratio, zoom = Infinity, growth = 1 }) {
  if (!moons.length) return { step: 0, dots: [] };
  const edge = planet.r * planet.reach + 1.5 * ratio;
  const steps = Math.log(Math.max(...moons.map(({ far }) => far)));
  const step = Math.min(WIDEST * growth * ratio, WIDE_MAP * zoom * ratio, (room - edge) / steps);
  if (step < TIGHTEST * ratio) return { step: 0, dots: [] };
  return {
    step,
    dots: moons.map((moon) => {
      const angle = angleOf(moon, clock);
      const away = edge + step * Math.log(moon.far);
      return { moon, away, x: planet.x + away * Math.cos(angle), y: planet.y + away * Math.sin(angle), r: Math.max(0.7 * ratio, planet.r * Math.cbrt(moon.size)) };
    })
  };
}

export function drawMoons(context, { bodies, moonClocks }, level, { screenOf, radiusOf, reachOf, ratio, zoom, growth, selected }) {
  const heaviest = bodies.reduce((most, body) => (!most || body.mass > most.mass ? body : most), null);
  if (!heaviest) return;
  const middle = screenOf(heaviest);
  context.save();
  for (const body of bodies) {
    const moons = moonsOf(body, bodies, level);
    if (!moons.length) continue;
    const { x, y } = screenOf(body);
    const room = body === heaviest ? Infinity : 0.7 * Math.hypot(x - middle.x, y - middle.y);
    const { step, dots } = placeMoons(moons, { x, y, r: radiusOf(body), reach: reachOf(body.glyph) }, { room, clock: moonClocks?.[body.object.named] ?? 0, ratio, zoom, growth });
    const withNames = step >= NAMES_FROM * ratio || (body.id === selected && step > 4 * ratio);
    context.lineWidth = 0.7 * ratio;
    context.font = `${10 * ratio}px system-ui, sans-serif`;
    context.textBaseline = "middle";
    for (const { moon, away, x: mx, y: my, r } of dots) {
      if (moon.name) {
        context.globalAlpha = 0.16;
        context.strokeStyle = "#ffffff";
        context.beginPath();
        context.arc(x, y, away, 0, 2 * Math.PI);
        context.stroke();
      }
      context.globalAlpha = moon.name ? 1 : 0.7;
      context.fillStyle = moon.color;
      context.beginPath();
      context.arc(mx, my, r, 0, 2 * Math.PI);
      context.fill();
      if (moon.name && withNames) {
        // Names point away from the planet, so they do not cross it.
        context.globalAlpha = 0.75;
        context.fillStyle = "#c9c9c9";
        context.textAlign = mx < x ? "right" : "left";
        context.fillText(moon.name, mx + (mx < x ? -1 : 1) * (r + 3 * ratio), my);
      }
    }
  }
  context.restore();
}
