// Names of bodies, arrows to bodies outside the view and the mark of the center of mass.
import { worldToScreen } from "./camera.js";
import { reachOf } from "./glyphs.js";
import { UNIT_LIGHT_YEARS } from "../simulation/discs.js";

const STEP = 10000; // light-years, so that the text does not flicker

// Seen from above, a galaxy looks the same at any height, so its name says how high it is over the heaviest one.
export function withHeight(body, bodies) {
  if (!bodies.some((item) => item.height)) return body;
  const over = (body.height ?? 0) - (bodies.reduce((most, item) => (item.mass > most.mass ? item : most)).height ?? 0);
  const lightYears = Math.round(Math.abs(over) * UNIT_LIGHT_YEARS / STEP) * STEP;
  return lightYears ? { ...body, name: `${body.name}, ${lightYears.toLocaleString("en-US")} light-years ${over > 0 ? "above" : "below"}` } : body;
}

export function drawLabels(context, bodies, { selectedId, ratio, screenOf, radiusOf, plain = () => true, taken = [] }) {
  const { canvas } = context;
  const padding = 3 * ratio;
  const margin = 6 * ratio;
  const projected = bodies.map((body) => ({ body, screen: screenOf(body), radius: radiusOf(body) * reachOf(body.glyph) }));
  const occupied = projected.map(({ screen, radius }) => ({
    x: screen.x - radius - padding, y: screen.y - radius - padding,
    width: 2 * (radius + padding), height: 2 * (radius + padding)
  })).concat(taken);
  const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

  context.save();
  context.textBaseline = "top";
  // Selected labels get first choice. Placement uses screen rectangles only;
  // it never changes world state, hit targets, or body projection.
  projected.sort((a, b) => Number(b.body.id === selectedId) - Number(a.body.id === selectedId));
  for (const { body, screen, radius } of projected) {
    if (screen.x < 0 || screen.x > canvas.width || screen.y < 0 || screen.y > canvas.height) continue;
    const selected = body.id === selectedId;
    const label = body.name ?? body.id ?? "body";
    context.font = `${(selected ? 13 : 12) * ratio}px system-ui, sans-serif`;
    const width = Math.min(canvas.width - 2 * margin, context.measureText(label).width + 2 * padding);
    const height = 18 * ratio;
    let placement;
    let leastOverlap = Infinity;
    for (const offset of [0, -1, 1, -2, 2, -3, 3]) {
      for (const side of [1, -1]) {
        const candidate = {
          x: Math.max(margin, Math.min(canvas.width - margin - width,
            side > 0 ? screen.x + radius + 7 * ratio : screen.x - radius - 7 * ratio - width)),
          y: Math.max(margin, Math.min(canvas.height - margin - height, screen.y - height / 2 + offset * height)),
          width, height
        };
        const area = occupied.reduce((sum, box) => sum + overlap(candidate, box), 0);
        if (area < leastOverlap) {
          placement = candidate;
          leastOverlap = area;
        }
        if (area === 0) break;
      }
      if (leastOverlap === 0) break;
    }
    occupied.push(placement);
    const anchor = {
      x: Math.max(placement.x, Math.min(placement.x + width, screen.x)),
      y: Math.max(placement.y, Math.min(placement.y + height, screen.y))
    };
    context.globalAlpha = 0.45;
    context.strokeStyle = body.color ?? "#c7d3e1";
    context.lineWidth = ratio;
    context.beginPath();
    const far = Math.hypot(anchor.x - screen.x, anchor.y - screen.y);
    const edge = radiusOf(body) / far; // the line starts at the edge, or it would cross a planet seen from close by
    context.moveTo(screen.x + edge * (anchor.x - screen.x), screen.y + edge * (anchor.y - screen.y));
    context.lineTo(anchor.x, anchor.y);
    if (edge < 1 && plain(body)) context.stroke(); // no line across a drawn disc
    context.globalAlpha = selected ? 1 : 0.85;
    context.lineWidth = 3 * ratio;
    context.strokeStyle = "#090909";
    context.fillStyle = "#d3dce8";
    context.strokeText(label, placement.x + padding, placement.y + padding, width - 2 * padding);
    context.fillText(label, placement.x + padding, placement.y + padding, width - 2 * padding);
  }
  context.restore();
}

// Small arrows at the edge point to bodies outside the view.
export function drawOffscreenMarkers(context, bodies, { ratio, screenOf }) {
  const { canvas } = context;
  const inset = 14 * ratio;
  const middle = { x: canvas.width / 2, y: canvas.height / 2 };
  context.save();
  for (const body of bodies) {
    const screen = screenOf(body);
    if (screen.x >= 0 && screen.x <= canvas.width && screen.y >= 0 && screen.y <= canvas.height) continue;
    const dx = screen.x - middle.x;
    const dy = screen.y - middle.y;
    const scale = Math.min((middle.x - inset) / Math.abs(dx || 1e-9), (middle.y - inset) / Math.abs(dy || 1e-9));
    context.setTransform(1, 0, 0, 1, middle.x + dx * scale, middle.y + dy * scale);
    context.rotate(Math.atan2(dy, dx));
    context.beginPath();
    context.moveTo(8 * ratio, 0);
    context.lineTo(-5 * ratio, 6 * ratio);
    context.lineTo(-5 * ratio, -6 * ratio);
    context.fillStyle = body.color ?? "#e6edf5";
    context.fill();
  }
  context.restore();
}

// A Sun far outside the map: an arrow towards it, below the line of hints. Seen from far away it is a dot at its place.
export function drawFarSun(context, screen, ratio) {
  const { width, height } = context.canvas;
  const [dx, dy] = [screen.x - width / 2, screen.y - height / 2];
  const inset = 52 * ratio;
  const scale = Math.min(1, (width / 2 - inset) / Math.abs(dx || 1e-9), (height / 2 - inset) / Math.abs(dy || 1e-9));
  const [x, y] = [width / 2 + dx * scale, height / 2 + dy * scale];
  context.save();
  context.fillStyle = "#ffd76a";
  context.translate(x, y);
  context.save();
  context.rotate(Math.atan2(dy, dx));
  context.beginPath();
  if (scale < 1) {
    context.moveTo(10 * ratio, 0);
    context.lineTo(-5 * ratio, 6 * ratio);
    context.lineTo(-5 * ratio, -6 * ratio);
  } else {
    context.arc(0, 0, 5 * ratio, 0, 2 * Math.PI);
  }
  context.fill();
  context.restore();
  context.font = `${12 * ratio}px system-ui, sans-serif`;
  context.textBaseline = "middle";
  context.textAlign = dx > 0 ? "right" : "left"; // towards the middle of the map
  context.fillText("Sun", (dx > 0 ? -14 : 14) * ratio, 0);
  context.restore();
}

// name: written beside the mark, where the place itself is the point of the map. above: something large stands below it.
export function drawBarycenterMarker(context, barycenter, camera, ratio, name = "", above = false) {
  if (!barycenter?.finite) {
    return;
  }

  const screen = worldToScreen(barycenter, camera, context.canvas);
  const radius = 6 * ratio;
  const arm = 10 * ratio;

  context.save();
  context.globalAlpha = 0.86;
  context.strokeStyle = "#8fe3ff";
  context.lineWidth = Math.max(1, ratio);
  context.beginPath();
  context.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  context.moveTo(screen.x - arm, screen.y);
  context.lineTo(screen.x - radius * 0.45, screen.y);
  context.moveTo(screen.x + radius * 0.45, screen.y);
  context.lineTo(screen.x + arm, screen.y);
  context.moveTo(screen.x, screen.y - arm);
  context.lineTo(screen.x, screen.y - radius * 0.45);
  context.moveTo(screen.x, screen.y + radius * 0.45);
  context.lineTo(screen.x, screen.y + arm);
  if (name) {
    context.font = `${11 * ratio}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = above ? "bottom" : "top";
    context.fillStyle = "#8fe3ff";
    context.fillText(name, screen.x, screen.y + (above ? -1 : 1) * (arm + 3 * ratio));
  }
  context.stroke();
  context.restore();
}
