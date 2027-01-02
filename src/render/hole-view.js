// Draws what a black hole looks like with a thin disc (D-v3-151). Every point is computed in hole-look.js, here it gets its color.
// The processor does it, so the picture is the same with and without a graphics card. It is computed once and then only shown:
// first coarse, then fine, a few rows in each frame, so that the slider stays quick.
import { screenToWorld, worldToScreen } from "./camera.js";
import { glowColor } from "../objects/color.js";
import { EDGE } from "../simulation/light-path.js";
import { RIM, createLook, namesOf } from "../simulation/hole-look.js";

const [ROUGH, COARSE, FINE] = [4e3, 3e4, 9e5]; // how many points a picture may have
const PATIENCE = 9; // milliseconds in one frame
const QUICK = 12; // and for a coarse picture: a slower device gets fewer points
const THIN = [EDGE - 0.06, EDGE + 0.7]; // here the picture has threads narrower than a point, so more places are looked at
const WITHIN = RIM + 2.6;

// Color and brightness belong together: gas whose light arrives k times stronger looks as if it were hotter by the fourth root of k.
// How hot the brightest gas is, 4,500 K, is chosen for the eye. Around holes of a few Suns real discs shine in X-rays, which no eye sees.
const STEPS = 1024;
const MOST = 4; // no light is stronger than this
const palette = new Uint8ClampedArray(3 * (STEPS + 1));
for (let i = 0; i <= STEPS; i += 1) {
  const light = MOST * (i / STEPS) ** 2;
  const color = glowColor(4500 * light ** 0.25);
  const bright = (1 - Math.exp(-2.2 * light)) ** (1 / 1.7);
  for (let part = 0; part < 3; part += 1) palette[3 * i + part] = bright * parseInt(color.slice(1 + 2 * part, 3 + 2 * part), 16);
}

// A picture that is filled from above. area: the part of space it shows; cell: the width of a point in space.
function createSheet({ tilt, straight }, { left, top, width, height }, points) {
  const cell = Math.sqrt(width * height / points);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width: Math.max(1, Math.round(width / cell)), height: Math.max(1, Math.round(height / cell)) });
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  const look = createLook(tilt, straight);
  const [dx, dy] = [width / canvas.width, height / canvas.height];
  let row = 0;
  const lightAt = (x, y) => {
    const aim = Math.hypot(x, y);
    if (straight || aim < THIN[0] || aim > THIN[1]) return look.light(x, y);
    let sum = 0;
    for (let i = -1.5; i < 2; i += 1) for (let k = -1.5; k < 2; k += 1) sum += look.light(x + i * dx / 4, y + k * dy / 4);
    return sum / 16;
  };
  return {
    canvas, area: { left, top, width, height },
    fill(until) {
      while (row < canvas.height) {
        const y = top - (row + 0.5) * dy;
        for (let i = 0, at = 4 * row * canvas.width; i < canvas.width; i += 1, at += 4) {
          const light = lightAt(left + (i + 0.5) * dx, y);
          const from = 3 * Math.round(STEPS * Math.sqrt(Math.min(MOST, light) / MOST));
          image.data[at] = palette[from];
          image.data[at + 1] = palette[from + 1];
          image.data[at + 2] = palette[from + 2];
          image.data[at + 3] = 255;
        }
        row += 1;
        if (performance.now() > until) break;
      }
      if (row < canvas.height) return false;
      pen.putImageData(image, 0, 0);
      return true;
    }
  };
}

function drawNames(context, at, { tilt, straight, ratio }) {
  const { far, near, under } = namesOf(tilt, straight);
  const middle = at({ x: 0, y: 0 });
  const zoom = at({ x: 1, y: 0 }).x - middle.x;
  const ring = (radius, color) => {
    context.beginPath();
    context.arc(middle.x, middle.y, radius * zoom, 0, 2 * Math.PI);
    context.strokeStyle = color;
    context.stroke();
  };
  context.setLineDash([4 * ratio, 4 * ratio]);
  context.lineWidth = 1.5 * ratio;
  ring(1, "#ffffff");
  if (!straight) ring(EDGE, "#8edbc8");
  context.font = `${12 * ratio}px system-ui, sans-serif`;
  context.textBaseline = "alphabetic";
  context.shadowColor = "#000";
  context.shadowBlur = 4 * ratio;
  const say = (text, y, x = middle.x - context.measureText(text).width / 2, color = "#ffffff") => {
    context.fillStyle = color;
    for (let i = 0; i < 2; i += 1) context.fillText(text, x, y); // twice, for a darker edge around the letters
  };
  const line = (y) => middle.y - y * zoom;
  say(tilt === 0 ? "the disc" : "far side of the disc", line(far) - 8 * ratio);
  const below = under !== null && under < near - 0.3; // whether the front of the disc leaves it free
  const inside = below || -near * zoom > 60 * ratio; // the word stands on the disc if that is wide enough
  if (tilt > 0) say("near side", line(near) + (inside ? -7 : 16) * ratio);
  if (below) say("far side from below, seen around the hole", line(under) + 18 * ratio);

  // What the dashes mean, in one line below everything, but not beyond the edge a disc seen from above would have.
  const dashes = straight ? [["horizon", "#ffffff"]] : [["horizon", "#ffffff"], ["edge of the shadow", "#8edbc8"]];
  const [dash, gap] = [26 * ratio, 16 * ratio];
  let x = middle.x - (dashes.reduce((sum, [text]) => sum + dash + context.measureText(text).width, 0) + gap * (dashes.length - 1)) / 2;
  const y = Math.min(line(Math.min(near, under ?? 0)) + (below || !inside ? 38 : 20) * ratio, middle.y + RIM * zoom);
  for (const [text, color] of dashes) {
    context.beginPath();
    context.moveTo(x, y - 4 * ratio);
    context.lineTo(x + dash - 6 * ratio, y - 4 * ratio);
    context.strokeStyle = color;
    context.stroke();
    say(text, y, x + dash, color);
    x += dash + context.measureText(text).width + gap;
  }
  context.setLineDash([]);
}

// whole: for a saved picture, everything at once.
export function createHoleView({ whole = false } = {}) {
  let front = null; // what is shown
  let next = null; // what is being computed
  let wanted = "";
  let coarse = COARSE;
  return {
    draw(context, camera, { tilt, straight, names, ratio }) {
      const size = { width: context.canvas.width, height: context.canvas.height };
      const look = `${tilt} ${straight}`;
      const corner = screenToWorld({ x: 0, y: 0 }, camera, size);
      const end = screenToWorld({ x: size.width, y: size.height }, camera, size);
      const [left, right] = [Math.max(-WITHIN, corner.x), Math.min(WITHIN, end.x)];
      const [top, bottom] = [Math.min(WITHIN, corner.y), Math.max(-WITHIN, end.y)];
      const key = `${look} ${left} ${right} ${top} ${bottom} ${camera.zoom}`;
      if (key !== wanted) {
        wanted = key;
        next = null;
        if (right > left && top > bottom) {
          const area = { left, top, width: right - left, height: top - bottom };
          const points = Math.min(whole ? 4 * FINE : FINE, area.width * area.height * camera.zoom ** 2);
          next = { sheet: createSheet({ tilt, straight }, area, points), look };
          const has = front?.look === look ? front.sheet.area : null;
          const covers = has && has.left <= left && has.top >= top && has.left + has.width >= right && has.top - has.height <= bottom;
          if (!covers && !whole) {
            front = { sheet: createSheet({ tilt, straight }, area, Math.min(coarse, points)), look };
            const start = performance.now();
            front.sheet.fill(Infinity);
            coarse = Math.max(ROUGH, Math.min(COARSE, coarse * QUICK / Math.max(1, performance.now() - start)));
          }
        } else front = null;
      } else if (next && next.started !== true) next.started = true; // not in the frame in which something changed
      if (next && (whole || next.started) && next.sheet.fill(whole ? Infinity : performance.now() + PATIENCE)) [front, next] = [next, null];

      const at = (point) => worldToScreen(point, camera, size);
      context.save();
      context.fillStyle = "#000";
      context.fillRect(0, 0, size.width, size.height);
      if (front) {
        const { canvas, area } = front.sheet;
        const from = at({ x: area.left, y: area.top });
        context.imageSmoothingEnabled = true;
        context.drawImage(canvas, from.x, from.y, area.width * camera.zoom, area.height * camera.zoom);
      }
      if (names) drawNames(context, at, { tilt, straight, ratio });
      context.restore();
    }
  };
}
