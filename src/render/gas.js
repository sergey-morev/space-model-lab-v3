import { NEBULAE } from "../simulation/nebulae.js";

// Paintings of clouds where stars are born. Gas is made of noise: a random pattern of large and small swirls,
// bent by itself. Shapes and colors follow the known pictures roughly; every thread is invented.
const SIZE = 900;
const SOFT = 450; // for soft clouds, which need fewer points

function noiseFrom(seed) {
  const table = new Float32Array(65536);
  let value = seed;
  for (let i = 0; i < table.length; i += 1) {
    value = (value * 1664525 + 1013904223) >>> 0;
    table[i] = value / 4294967296;
  }
  const smooth = (x, y) => {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - x0, y - y0];
    const [sx, sy] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
    const at = (i, j) => table[((i & 255) << 8) | (j & 255)];
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const low = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return top + (low - top) * sy;
  };
  // From 0 to 1, mostly near the middle. sharp: bright threads instead of soft swirls.
  return (x, y, layers = 5, sharp = false) => {
    let [sum, weight, total] = [0, 0.5, 0];
    for (let i = 0; i < layers; i += 1) {
      const layer = smooth(x + 37 * i, y + 17 * i);
      sum += weight * (sharp ? (1 - Math.abs(2 * layer - 1)) ** 2 : layer);
      total += weight;
      weight *= 0.52;
      x *= 2.03;
      y *= 2.03;
    }
    return sum / total;
  };
}

const step = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// Each returns light [r, g, b] and how much of the sky behind is hidden, for a point with the nebula radius as unit.
const POINTS = {
  // A bubble open to one side: a bright bowl, a shell around it, a dark bay reaching in and a straight bright bar.
  orion(x, y, noise) {
    const bend = [noise(1.6 * x + 5, 1.6 * y, 3) - 0.5, noise(1.6 * x, 1.6 * y + 9, 3) - 0.5];
    const [u, v] = [x + 0.55 * bend[0], y + 0.55 * bend[1]];
    const r = Math.hypot(u, v * 1.12);
    const swirl = noise(3.1 * u + 2, 3.1 * v + 3, 6);
    const threads = noise(2.4 * u + 11, 2.4 * v + 7, 5, true);
    const edge = 1 - step(0.8, 1.12, r + 0.35 * (swirl - 0.5));
    const shell = Math.exp(-(((r - 0.88) / 0.085) ** 2));
    const core = Math.exp(-((Math.hypot(x, y) / 0.27) ** 2));
    const middle = Math.exp(-((r / 0.52) ** 2));
    // The dark bay comes in from the upper left and narrows towards the bright middle.
    const inward = -0.55 * x - 0.83 * y;
    const across = 0.83 * x - 0.55 * y + 0.35 * bend[0];
    const bay = step(0.1, 0.3, inward + 0.5 * (swirl - 0.5)) * Math.exp(-((across / (0.05 + 0.2 * Math.max(0, inward))) ** 2)) * (0.55 + 0.45 * threads);
    const along = 0.72 * x + 0.69 * y; // the bar lies across the lower left
    const bar = Math.exp(-(((-0.69 * x + 0.72 * y - 0.3 + 0.1 * (swirl - 0.5)) / 0.022) ** 2) - (along / 0.24) ** 2);
    let light = blend([0.22, 0.12, 0.34], [0.86, 0.29, 0.38], step(0.3, 0.62, swirl));
    light = blend(light, [1, 0.62, 0.55], middle * (0.35 + 0.6 * threads));
    light = blend(light, [0.72, 0.95, 0.92], 0.8 * core);
    const power = edge * (0.18 + 0.62 * swirl * threads + 0.62 * middle * (0.3 + 0.9 * swirl * threads) + 0.55 * shell * threads) + 0.4 * core + 0.4 * bar;
    const dim = 1 - 0.8 * bay * (1 - 0.6 * core);
    return [light.map((c, i) => c * power * dim * 1.25 + bar * [0.5, 0.3, 0.12][i]), edge];
  },
  // Bright threads around a cavity that the young cluster has blown, like legs of a spider.
  tarantula(x, y, noise) {
    const bend = [noise(1.9 * x + 3, 1.9 * y + 8, 4) - 0.5, noise(1.9 * x + 14, 1.9 * y, 4) - 0.5];
    const [u, v] = [x + 0.8 * bend[0], y + 0.8 * bend[1]];
    const r = Math.hypot(x, y);
    const legs = noise(1.7 * u + 6, 1.7 * v + 2, 6, true);
    const fine = noise(4.2 * u, 4.2 * v + 5, 5, true);
    const swirl = noise(2.2 * u + 9, 2.2 * v, 5);
    const edge = 1 - step(0.7, 1.15, r + 0.6 * (swirl - 0.5));
    const cavity = 1 - 0.75 * Math.exp(-(((x - 0.04) / 0.17) ** 2) - ((y + 0.02) / 0.14) ** 2);
    const wall = Math.exp(-(((Math.hypot((x - 0.04) / 1.25, y + 0.02) - 0.25 - 0.75 * bend[0] - 0.4 * bend[1]) / 0.07) ** 2)) * step(0.3, 0.7, fine);
    const near = Math.exp(-((r / 0.5) ** 2));
    let light = blend([0.42, 0.13, 0.16], [0.93, 0.42, 0.26], step(0.35, 0.75, legs));
    light = blend(light, [0.36, 0.72, 0.86], step(0.45, 0.7, swirl) * (0.25 + 0.6 * near));
    light = blend(light, [1, 0.9, 0.78], 0.6 * wall);
    const power = edge * cavity * (0.12 + 1.5 * legs ** 2 * (0.45 + fine) + 0.7 * near * fine + 0.75 * wall * (0.35 + fine));
    return [light.map((c) => 1.25 * c * power), 0.9 * edge];
  }
};

function paintPoints(kind, reach) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext("2d");
  const image = c.createImageData(SIZE, SIZE);
  const noise = noiseFrom(kind === "orion" ? 42 : 30);
  for (let row = 0, at = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1, at += 4) {
      const [light, cover] = POINTS[kind]((column / SIZE * 2 - 1) * reach, (row / SIZE * 2 - 1) * reach, noise);
      const brightest = Math.max(light[0], light[1], light[2], 1e-6);
      const alpha = Math.min(1, Math.max(brightest, 0.55 * cover));
      for (let i = 0; i < 3; i += 1) image.data[at + i] = 255 * Math.min(1, light[i] / alpha);
      image.data[at + 3] = 255 * alpha;
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

// The pillars: [middle, half width, lean, height] in parts of the painting, the tallest first.
const PILLARS = [[-0.42, 0.17, 0.12, 1], [0.14, 0.115, 0.2, 0.7], [0.55, 0.095, 0.2, 0.47]];

// Dust is dark brown and lit at its edge. depth: 0 at the edge, 1 deep inside.
function dustColor(depth, texture) {
  const rim = Math.exp(-((depth / 0.16) ** 2));
  const dust = blend([0.1, 0.055, 0.045], [0.5, 0.29, 0.17], texture * (1 - 0.6 * depth));
  return blend(dust, [1, 0.8, 0.52], 0.7 * rim * (0.3 + 0.9 * texture));
}

function paintDust(pointAt, size = SIZE) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  const image = c.createImageData(size, size);
  for (let row = 0, at = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1, at += 4) {
      const [solid, depth, texture] = pointAt(column / size * 2 - 1, row / size);
      if (solid <= 0) continue;
      const color = dustColor(depth, texture);
      for (let i = 0; i < 3; i += 1) image.data[at + i] = 255 * Math.min(1, color[i]);
      image.data[at + 3] = 255 * solid;
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

// Drawn standing on their base, so that the tips can sink while they wear away. y is 0 at the highest tip.
function paintPillars() {
  const noise = noiseFrom(16);
  return paintDust((x, y) => {
    const large = noise(2.3 * x + 3, 3.2 * y, 3) - 0.5;
    const rough = noise(7 * x + 8, 11 * y + 4, 5) - 0.5;
    let inside = -1;
    for (const [middle, half, lean, height] of PILLARS) {
      const down = (y - 1 + height * 0.95) / height; // 0 at the tip of this pillar
      if (down <= 0) continue;
      const lumps = 0.55 + 0.9 * noise(20 * middle + 7, 5.5 * y, 3);
      const wide = half * (0.5 + 0.95 * down ** 1.6) * lumps * Math.min(1, Math.sqrt(down * 14));
      const center = middle + lean * (0.5 - down) + 0.3 * large;
      inside = Math.max(inside, 1 - Math.abs(x - center + 0.16 * rough) / Math.max(1e-3, wide));
    }
    return [step(0, 0.08, inside), Math.min(1, Math.max(0, inside)), noise(4 * x + 5 * rough, 6 * y + 3 * large, 5, true)];
  });
}

// The cloud they stand on, as wide as the sky behind.
const GROUND = 0.647; // its height in the painting
function paintGround() {
  const noise = noiseFrom(77);
  return paintDust((x, y) => {
    const hill = GROUND - 0.03 - 0.16 * (noise(2.6 * x + 5, 1, 5) - 0.5) - 0.05 * Math.exp(-((x / 0.3) ** 2));
    const rough = noise(6 * x, 9 * y, 5) - 0.5;
    const inside = (y - hill) * 9 + 0.5 * rough;
    const fade = 1 - step(0.55, 0.95, Math.hypot(x, 1.1 * (y * 2 - 1)) + 0.5 * rough);
    return [step(0, 0.12, inside) * fade, Math.min(1, Math.max(0, inside)), noise(3.4 * x + 2 * rough, 7 * y, 5, true)];
  }, SOFT);
}

// Glowing gas behind the pillars.
function paintBackdrop() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SOFT;
  const c = canvas.getContext("2d");
  const image = c.createImageData(SOFT, SOFT);
  const noise = noiseFrom(611);
  for (let row = 0, at = 0; row < SOFT; row += 1) {
    const y = row / SOFT * 2 - 1;
    for (let column = 0; column < SOFT; column += 1, at += 4) {
      const x = column / SOFT * 2 - 1;
      const swirl = noise(1.4 * x + 4, 1.4 * y, 6);
      const threads = noise(2.2 * x + 2 * swirl, 2.2 * y + 7, 5, true);
      const color = blend(blend([0.05, 0.24, 0.3], [0.2, 0.52, 0.55], swirl), [0.72, 0.5, 0.28], step(-0.2, 1.1, y + 0.8 * (swirl - 0.5)) * 0.7);
      const power = 0.35 + 0.6 * threads * swirl + 0.35 * step(0.6, -1, y);
      for (let i = 0; i < 3; i += 1) image.data[at + i] = 255 * Math.min(1, color[i] * power);
      image.data[at + 3] = 255 * (1 - step(0.62, 1, Math.hypot(x, y) + 0.4 * (swirl - 0.5)));
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

const painted = new Map();
const once = (name, paint) => {
  if (!painted.has(name)) painted.set(name, paint());
  return painted.get(name);
};

function star(c, x, y, r, color, alpha) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, 4 * r);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.18, color);
  gradient.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha;
  c.fillStyle = gradient;
  c.fillRect(x - 4 * r, y - 4 * r, 8 * r, 8 * r);
}

// Young stars, always at the same places. spread: how far from the middle, in light-years.
function drawStars(context, { count, spread, tight, size }, center, zoom, alpha) {
  let seed = 5;
  const random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), seed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    const [angle, r, bright] = [random() * 2 * Math.PI, spread * random() ** tight, random() ** 3];
    const color = ["#bcd4ff", "#ffffff", "#ffe0bd"][Math.floor(random() * 3)];
    star(context, center.x + r * zoom * Math.cos(angle), center.y + r * zoom * Math.sin(angle), size * (0.6 + 1.8 * bright), color, alpha * (0.45 + 0.55 * bright));
  }
}

const REACH = 1.25; // of the paintings around the radius of a nebula

// onlyStars: the gas has been drawn by the graphics card. Its stars are finer, and there are more of them.
export function drawBirthplace(context, kind, years, center, zoom, onlyStars = false) {
  const { radius, light } = NEBULAE[kind];
  const stars = onlyStars ? { ...NEBULAE[kind].stars, count: 4 * NEBULAE[kind].stars.count } : NEBULAE[kind].stars;
  const dot = Math.max(1, Math.min(context.canvas.width, context.canvas.height) / 700) * (onlyStars ? 0.55 : 1);
  context.save();
  if (kind === "pillars") {
    const today = radius(0);
    const wide = 3.4 * today * zoom;
    if (!onlyStars) context.drawImage(once("backdrop", paintBackdrop), center.x - wide / 2, center.y - wide / 2, wide, wide);
    drawStars(context, { ...stars, size: dot }, center, zoom, 0.9);
    const tall = radius(years) * zoom;
    const across = 1.45 * today * zoom;
    const base = center.y + 0.5 * today * zoom;
    // Stars that were hidden in the tallest pillar come out as its tip sinks below them.
    for (const [x, height] of [[-0.46, 0.9], [-0.42, 0.72], [0.08, 0.58], [-0.38, 0.47], [0.5, 0.38], [0.14, 0.3]]) {
      star(context, center.x + x * across / 2, base - height * today * zoom, 2.6 * dot, "#ffb27a", Math.max(0, Math.min(1, (height * today - radius(years)) / (0.06 * today))));
    }
    context.globalAlpha = 1;
    if (tall > 1 && !onlyStars) context.drawImage(once("pillars", paintPillars), center.x - across / 2, base - tall, across, tall);
    if (!onlyStars) context.drawImage(once("ground", paintGround), center.x - wide / 2, center.y - wide / 2, wide, wide);
  } else {
    const size = 2 * REACH * radius(years) * zoom;
    context.globalAlpha = light(years);
    if (size > 1 && !onlyStars) context.drawImage(once(kind, () => paintPoints(kind, REACH)), center.x - size / 2, center.y - size / 2, size, size);
    drawStars(context, { ...stars, size: dot }, center, zoom, 1);
  }
  context.restore();
}
