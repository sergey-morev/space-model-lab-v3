import { lensesOf } from "../simulation/lens.js";
import { drawGlyph } from "./glyphs.js";

// The far sky behind a lens. It is painted once; then every point of the map asks which point of the painting it shows.
const SIZE = 1500;
const REACH = { galaxy: 7, star: 7 }; // scene units from the middle of the painting to its edge
const MOST_POINTS = 230000; // of the map; the rest is smoothed
const TAU = 2 * Math.PI;
const painted = new Map();

function paint(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const unit = SIZE / 2 / REACH[kind];
  const spot = (x, y, r, color, alpha) => {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.35, `${color}cc`);
    gradient.addColorStop(1, `${color}00`);
    c.globalAlpha = alpha;
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  c.fillStyle = "#050505";
  c.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 520; i += 1) {
    const color = ["#ffffff", "#cfdcff", "#ffe2bd", "#ffc9a3"][Math.floor(random() * 4)];
    spot(random() * SIZE, random() * SIZE, 2 + 3.5 * random() ** 3, color, 0.25 + 0.5 * random());
  }
  if (kind === "galaxy") {
    // Smaller galaxies around, then the large one in the middle.
    for (let i = 0; i < 26; i += 1) {
      const [x, y] = [random() * SIZE, random() * SIZE];
      if (Math.hypot(x - SIZE / 2, y - SIZE / 2) > 2.2 * unit) {
        drawGlyph(c, random() < 0.5 ? "galaxy" : "elliptical", { x, y, r: (0.1 + 0.16 * random()) * unit, ratio: 1, color: random() < 0.5 ? "#9db8ff" : "#ffcf9e", progress: random() });
      }
    }
    const middle = SIZE / 2;
    const [turn, flat, reach] = [0.5, 0.62, 1.45 * unit];
    const inDisc = (r, angle, size, color, alpha) => {
      const [x, y] = [r * reach * Math.cos(angle), r * reach * flat * Math.sin(angle)];
      spot(middle + x * Math.cos(turn) - y * Math.sin(turn), middle + x * Math.sin(turn) + y * Math.cos(turn), size, color, alpha);
    };
    spot(middle, middle, reach, "#5c78c8", 0.28);
    for (let i = 0; i < 5200; i += 1) {
      const r = 0.08 + 0.92 * random() ** 0.8;
      const arm = i % 2 * Math.PI - 3.3 * Math.log(r);
      const loose = (random() + random() + random() - 1.5) * (0.5 + 0.35 * r);
      const knot = random() < 0.03 && r > 0.3;
      inDisc(r, arm + loose, knot ? 7 : 2 + 3 * random(), knot ? "#ff9fb4" : r < 0.3 ? "#ffe3b8" : ["#a9c2ff", "#c9d8ff", "#ffffff", "#8fb0ff"][i % 4], (1 - 0.65 * r) * (0.25 + 0.4 * random()));
    }
    spot(middle, middle, 0.42 * reach, "#ffdca8", 0.6);
    spot(middle, middle, 0.16 * reach, "#fff4dc", 1);
  } else {
    spot(SIZE / 2, SIZE / 2, 0.34 * unit, "#ffb45e", 0.55);
    c.globalAlpha = 1;
    c.fillStyle = "#ffe0ad";
    c.beginPath();
    c.arc(SIZE / 2, SIZE / 2, 0.13 * unit, 0, TAU);
    c.fill();
  }
  return { data: c.getImageData(0, 0, SIZE, SIZE).data, unit };
}

export function createSky() {
  const buffer = document.createElement("canvas");
  const target = buffer.getContext("2d");
  let image = null;
  let last = "";

  return function drawSky(context, { lens, bodies }, camera) {
    if (!painted.has(lens.sky)) painted.set(lens.sky, paint(lens.sky));
    const { data, unit } = painted.get(lens.sky);
    const { width, height } = context.canvas;
    const step = Math.max(1, Math.sqrt(width * height / MOST_POINTS));
    const [columns, rows] = [Math.ceil(width / step), Math.ceil(height / step)];
    const scale = step / camera.zoom;
    const [left, top] = [camera.center.x - width / 2 / camera.zoom, camera.center.y + height / 2 / camera.zoom];
    // Masses too light to be noticed are left out.
    const lenses = lensesOf(bodies, lens).filter(({ square }) => Math.sqrt(square) > 0.25 * scale);
    const key = [columns, rows, scale, left, top, lens.sky, ...lenses.flatMap(({ x, y, square }) => [x, y, square])].join();
    if (key !== last) {
      last = key;
      if (!image || image.width !== columns || image.height !== rows) {
        [buffer.width, buffer.height] = [columns, rows];
        image = target.createImageData(columns, rows);
      }
      const pixels = image.data;
      for (let row = 0, at = 0; row < rows; row += 1) {
        const y = top - (row + 0.5) * scale;
        for (let column = 0; column < columns; column += 1, at += 4) {
          const x = left + (column + 0.5) * scale;
          // The same sum as seenAt in lens.js, written out here because it runs for every point of every frame.
          let [skyX, skyY] = [x, y];
          for (let i = 0; i < lenses.length; i += 1) {
            const dx = x - lenses[i].x;
            const dy = y - lenses[i].y;
            const pull = lenses[i].square / (dx * dx + dy * dy + 1e-12);
            skyX -= pull * dx;
            skyY -= pull * dy;
          }
          const u = skyX * unit + SIZE / 2 - 0.5;
          const v = -skyY * unit + SIZE / 2 - 0.5;
          pixels[at + 3] = 255;
          if (!(u >= 0 && v >= 0 && u < SIZE - 1 && v < SIZE - 1)) {
            pixels[at] = pixels[at + 1] = pixels[at + 2] = 5;
            continue;
          }
          const column0 = u | 0;
          const row0 = v | 0;
          const right = u - column0;
          const down = v - row0;
          const from = 4 * (row0 * SIZE + column0);
          const below = from + 4 * SIZE;
          for (let k = 0; k < 3; k += 1) {
            pixels[at + k] = (data[from + k] * (1 - right) + data[from + 4 + k] * right) * (1 - down)
              + (data[below + k] * (1 - right) + data[below + 4 + k] * right) * down;
          }
        }
      }
      target.putImageData(image, 0, 0);
    }
    context.save();
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(buffer, 0, 0, columns * step, rows * step);
    context.restore();
  };
}
