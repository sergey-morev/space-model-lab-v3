import { NEBULAE } from "../simulation/nebulae.js";

// Paints each nebula once on a canvas of its own. Its growth is then only a change of scale:
// real clouds of this kind also keep their pattern while they grow.
const SIZE = 1200;
const TAU = Math.PI * 2;
const TILT = { crab: -0.65, ring: 0.5 };
const UNIT = { crab: 520, ring: 330 }; // pixels per nebula radius; the Ring leaves room for its halo
const painted = new Map();

function randomFrom(seed) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function cloud(c, x, y, r, color, alpha) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha;
  c.fillStyle = gradient;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function thread(c, points, color, width, alpha) {
  c.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0 || i === points.length - 1) return c.lineTo(x, y);
    const [nx, ny] = points[i + 1];
    return c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  });
  c.strokeStyle = color;
  c.lineWidth = width;
  c.globalAlpha = alpha;
  c.stroke();
}

function paintCrab(c, unit, random) {
  for (const [r, color, alpha] of [[0.95, "#34509a", 0.6], [0.7, "#6f96dd", 0.4], [0.35, "#b9cff5", 0.2]]) cloud(c, 0, 0, r * unit, color, alpha);
  for (let i = 0; i < 150; i += 1) {
    const [angle, r] = [random() * TAU, Math.sqrt(random()) * 0.85];
    cloud(c, r * unit * Math.cos(angle), r * unit * Math.sin(angle), (0.06 + 0.16 * random()) * unit, ["#7fa4e8", "#c98d86", "#b8563f"][Math.floor(random() * 3)], 0.14);
  }
  const colors = ["#ff8a4c", "#e5533d", "#ffb978", "#ff6f55", "#e07a5a", "#8fd9b4"];
  // Threads grow in bunches from knots, mostly outwards, and break up towards the edge.
  for (let i = 0; i < 230; i += 1) {
    const [angle, r] = [random() * TAU, 0.25 + 0.62 * Math.sqrt(random())];
    const color = colors[Math.floor(random() * colors.length)];
    const [x, y] = [r * Math.cos(angle), r * Math.sin(angle)];
    cloud(c, x * unit, y * unit, (0.02 + 0.05 * random()) * unit, color, 0.35);
    for (let k = 0; k < 3 + 4 * random(); k += 1) {
      let heading = angle + (random() - 0.5) * 3.4;
      let [px, py] = [x, y];
      const points = [[px * unit, py * unit]];
      for (let step = 0; step < 4 + 6 * random(); step += 1) {
        heading += (random() - 0.5) * 1.5;
        px += 0.034 * Math.cos(heading);
        py += 0.034 * Math.sin(heading);
        if (Math.hypot(px, py) > 0.99) break;
        points.push([px * unit, py * unit]);
      }
      if (points.length < 3) continue;
      thread(c, points, color, 7 + 7 * random(), 0.05);
      thread(c, points, color, 0.8 + 2.4 * random() ** 2, 0.3 + 0.4 * random());
    }
  }
}

function paintRing(c, unit, random) {
  cloud(c, 0, 0, 1.7 * unit, "#7a2c2a", 0.35);
  for (let i = 0; i < 44; i += 1) {
    const [angle, r] = [i / 44 * TAU + 0.1 * random(), 1.2 + 0.25 * random()];
    cloud(c, r * unit * Math.cos(angle), r * unit * Math.sin(angle), (0.16 + 0.12 * random()) * unit, "#b4493a", 0.16);
  }
  const body = c.createRadialGradient(0, 0, 0, 0, 0, 1.08 * unit);
  for (const [at, color] of [[0, "#2a5c8a88"], [0.35, "#3a86a0aa"], [0.55, "#63bfa9dd"], [0.68, "#b9d98a"], [0.8, "#ffc870"], [0.92, "#ea6a3c"], [1, "#a8322e00"]]) body.addColorStop(at, color);
  c.globalAlpha = 0.75;
  c.fillStyle = body;
  c.beginPath();
  c.arc(0, 0, 1.08 * unit, 0, TAU);
  c.fill();
  for (let i = 0; i < 520; i += 1) {
    const angle = random() * TAU;
    const from = 0.55 + 0.4 * random();
    const length = 0.05 + 0.13 * random();
    const bend = (random() - 0.5) * 0.12;
    const at = (r, a) => [r * unit * Math.cos(a), r * unit * Math.sin(a)];
    const color = from < 0.68 ? "#9fe6cf" : from < 0.82 ? "#ffe0a0" : "#ff9a66";
    thread(c, [at(from, angle), at(from + length / 2, angle + bend), at(from + length, angle + bend * 1.4)], color, 1 + 3 * random(), 0.1 + 0.16 * random());
  }
}

function painting(kind) {
  if (!painted.has(kind)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const c = canvas.getContext("2d");
    c.translate(SIZE / 2, SIZE / 2);
    c.rotate(TILT[kind]);
    c.scale(1, NEBULAE[kind].shape);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    (kind === "crab" ? paintCrab : paintRing)(c, UNIT[kind], randomFrom(1054));
    painted.set(kind, canvas);
  }
  return painted.get(kind);
}

// center: canvas point of the middle; zoom: pixels per light-year.
// onlyFlash: the cloud itself has been drawn by the graphics card.
export function drawNebula(context, kind, years, center, zoom, onlyFlash = false) {
  const { radius, light, flash, today } = NEBULAE[kind];
  const pixels = radius(years) * zoom;
  const size = SIZE * pixels / UNIT[kind];
  context.save();
  context.globalAlpha = Math.min(1, 1.15 * light(years) / light(today)) * Math.min(1, years / (0.02 * today));
  if (size > 1 && !onlyFlash) context.drawImage(painting(kind), center.x - size / 2, center.y - size / 2, size, size);
  const burst = flash ? Math.exp(-years / flash) : 0;
  if (burst > 0.02) {
    context.globalCompositeOperation = "lighter";
    cloud(context, center.x, center.y, 3.2 * zoom * (0.35 + 0.65 * burst), "#fff4e0", burst);
    cloud(context, center.x, center.y, 0.8 * zoom, "#ffffff", burst);
  }
  context.restore();
}
