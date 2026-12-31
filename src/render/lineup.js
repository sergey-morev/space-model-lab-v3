// Draws a row of things in one scale (D-v3-139): every width is true, so nothing glows beyond its edge, which would make it wider.
import { worldToScreen } from "./camera.js";
import { drawBodies } from "./bodies-glow.js";

const SEEN = 0.4; // pixels: a smaller radius is left out
const NAMED = 4; // pixels: a narrower one gets no name
const SURFACES = new Set(["star", "giant"]); // stars with a surface to paint; young ones and remnants stay plain
const HOLES = new Set(["black-hole", "quasar"]);

function drawHole(context, x, y, r, ratio) {
  context.beginPath();
  context.arc(x, y, r, 0, 2 * Math.PI);
  context.fillStyle = r < 2 * ratio ? "#ffb066" : "#000";
  context.fill();
  if (r < 2 * ratio) return;
  // The rim lies inside the horizon, so it adds nothing to the width.
  context.lineWidth = Math.min(2 * ratio, 0.3 * r);
  context.beginPath();
  context.arc(x, y, r - context.lineWidth / 2, 0, 2 * Math.PI);
  context.strokeStyle = "#ffb066";
  context.stroke();
}

function drawDisc(context, x, y, r, color) {
  context.beginPath();
  context.arc(x, y, r, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
}

function drawOrbit(context, x, y, r, ratio) {
  context.beginPath();
  context.arc(x, y, r, 0, 2 * Math.PI);
  context.setLineDash([7 * ratio, 5 * ratio]);
  context.lineWidth = 1.5 * ratio;
  context.strokeStyle = "#8fb7ff";
  context.stroke();
  context.setLineDash([]);
}

// at: the number of the one the row stands at. Its name comes first when there is little room.
export function drawLineup(context, row, camera, { ratio, at, selectedId = null, painted = false, time = 0, simple = false }) {
  const { width, height } = context.canvas;
  const things = row.map((item, i) => {
    const { x, y } = worldToScreen({ x: item.x, y: item.radius }, camera, { width, height });
    return { ...item, i, r: item.radius * camera.zoom, sx: x, sy: y };
  }).filter(({ sx, sy, r }) => r > SEEN && Math.hypot(sx - Math.max(0, Math.min(width, sx)), sy - Math.max(0, Math.min(height, sy))) < r); // some part of it is on the map

  context.save();
  const floor = worldToScreen({ x: 0, y: 0 }, camera, { width, height }).y;
  context.fillStyle = "#ffffff24";
  context.fillRect(0, floor, width, Math.max(1, ratio));
  const worlds = [];
  for (const { body, sx, sy, r } of things) {
    if (!body) drawOrbit(context, sx, sy, r, ratio);
    else if (HOLES.has(body.glyph)) drawHole(context, sx, sy, r, ratio);
    else if (painted && (body.object.kind !== "star" || SURFACES.has(body.glyph)) && r > 3 * ratio && r < 2 * Math.max(width, height)) worlds.push({ ...body, position: { x: sx, y: -sy }, r });
    else drawDisc(context, sx, sy, r, body.color);
  }
  if (worlds.length) {
    const flat = { zoom: 1, center: { x: width / 2, y: -height / 2 } }; // places are pixels already
    drawBodies(context, worlds, flat, { ratio, time, simple, lit: false, bare: true, radiusOf: (body) => body.r });
  }

  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.font = `${13 * ratio}px system-ui, sans-serif`;
  const taken = [];
  for (const thing of [...things].sort((a, b) => Math.abs(a.i - at) - Math.abs(b.i - at))) {
    const { id, name, sx, sy, r } = thing;
    if (id === selectedId && thing.i !== at) {
      context.beginPath();
      context.arc(sx, sy, r + 4 * ratio, 0, 2 * Math.PI);
      context.strokeStyle = "#8edbc8";
      context.lineWidth = 1.5 * ratio;
      context.stroke();
    }
    if (r < NAMED * ratio) continue;
    const half = context.measureText(name).width / 2 + 4 * ratio;
    const above = sy - r - 9 * ratio;
    // Beside a larger neighbor the name moves to the left.
    const spots = [[Math.max(half, Math.min(width - half, sx)), above], [sx + r - half, above]];
    const inside = spots.length;
    const covers = (x, y) => things.some((other) => other.id !== id && Math.hypot(Math.max(0, Math.abs(other.sx - x) - half), Math.max(0, Math.abs(other.sy - (y - 5 * ratio)) - 7 * ratio)) < other.r);
    // Of a giant only an edge is on the map: its name goes inside, wherever there is room.
    if (r > 0.5 * height) for (const share of [0.3, 0.2, 0.12, 0.45]) spots.push([Math.max(half, Math.min(width - half, sx)), share * height]);
    const found = spots.find(([x, y], n) => y > 40 * ratio && !taken.some((box) => Math.abs(box.x - x) < box.half + half && Math.abs(box.y - y) < 17 * ratio)
      && (n < inside ? x >= half && Math.abs(x - sx) <= Math.max(r, half) && !covers(x, y) : [-half, half].every((side) => Math.hypot(x + side - sx, y - sy) < r)));
    if (!found) continue;
    taken.push({ x: found[0], y: found[1], half });
    context.fillStyle = thing.i === at ? "#ffffff" : "#c4c4c4";
    context.fillText(name, ...found);
  }
  context.restore();
}

export function lineupThingAt(row, camera, point, size, ratio) {
  const near = row.filter(({ body }) => body).map((item) => {
    const { x, y } = worldToScreen({ x: item.x, y: item.radius }, camera, size);
    return { item, r: item.radius * camera.zoom, away: Math.hypot(point.x - x, point.y - y) };
  }).filter(({ r, away }) => away <= Math.max(r, 12 * ratio) && r > SEEN);
  return near.sort((a, b) => a.away - a.r - (b.away - b.r))[0]?.item.body ?? null;
}
