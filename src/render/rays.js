// Draws a black hole from the side and the light that comes to it from the left (D-v3-149).
import { worldToScreen } from "./camera.js";
import { CIRCLE, lightPath } from "../simulation/light-path.js";

const REACH = 10; // of the many rays, on both sides of the middle
const APART = 0.5;
const [CAUGHT, PASSED, CHOSEN] = ["#ff9d4d90", "#8fb7ff90", "#ffffff"];

let fan = null;
const manyRays = () => (fan ??= Array.from({ length: 2 * REACH / APART + 1 }, (_, i) => APART * i - REACH).map((aim) => {
  const { caught, points } = lightPath(Math.abs(aim));
  return { caught, points: aim < 0 ? points.map(({ x, y }) => ({ x, y: -y })) : points };
}));

export function drawRays(context, camera, { aim, many, ratio }) {
  const size = { width: context.canvas.width, height: context.canvas.height };
  const at = (point) => worldToScreen(point, camera, size);
  const middle = at({ x: 0, y: 0 });
  const line = (points, color, width) => {
    context.beginPath();
    points.map(at).forEach(({ x, y }, i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.strokeStyle = color;
    context.lineWidth = width * ratio;
    context.stroke();
  };
  const round = (radius) => {
    context.beginPath();
    context.arc(middle.x, middle.y, radius * camera.zoom, 0, 2 * Math.PI);
  };
  context.save();
  context.lineJoin = "round";

  // The line straight to the middle, from which the aim is counted.
  context.setLineDash([4 * ratio, 6 * ratio]);
  line([{ x: -1000, y: 0 }, { x: -1, y: 0 }], "#ffffff40", 1);
  context.setLineDash([]);
  if (many) for (const { caught, points } of manyRays()) line(points, caught ? CAUGHT : PASSED, 1);

  const { points } = lightPath(aim);
  line(points, CHOSEN, 2);

  round(1);
  context.fillStyle = "#000";
  context.fill();
  round(1);
  context.strokeStyle = "#ffb066";
  context.lineWidth = 1.5 * ratio;
  context.stroke();
  context.setLineDash([3 * ratio, 4 * ratio]);
  round(CIRCLE);
  context.strokeStyle = "#8edbc8";
  context.lineWidth = ratio;
  context.stroke();
  context.setLineDash([]);

  // An arrow head shows where the light comes from.
  const start = at({ x: 0, y: aim });
  const tip = Math.max(24 * ratio, middle.x - 6 * camera.zoom);
  context.beginPath();
  context.moveTo(tip, start.y);
  context.lineTo(tip - 10 * ratio, start.y - 5 * ratio);
  context.lineTo(tip - 10 * ratio, start.y + 5 * ratio);
  context.fillStyle = CHOSEN;
  context.fill();

  context.font = `${12 * ratio}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.fillStyle = "#8edbc8";
  context.shadowColor = "#000";
  context.shadowBlur = 4 * ratio;
  context.fillText("light can circle here", middle.x, middle.y + CIRCLE * camera.zoom + 16 * ratio);
  context.restore();
}
