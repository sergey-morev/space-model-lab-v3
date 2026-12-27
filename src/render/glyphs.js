// Small drawings of space objects. Presentation only: sizes and shapes are symbolic.
// Each drawing gets a radius in canvas pixels, a color, stage progress 0..1 and a clock in seconds.

import { drawGround } from "./earth-look.js";
import { BELTS, heightOf, LEAN as JUPITER_LEAN, SPOT, TALL, WIDE } from "./jupiter-look.js";
import { LEAN, OPEN, REACH as RINGS_REACH, WIDE as SATURN_WIDE, drawRings } from "./rings-look.js";
import { TALL as SATURN_TALL, drawFromAbove, drawFromSide } from "./saturn-look.js";
import { NEPTUNE_REACH, NEPTUNE_RINGS, NEPTUNE_WIDE, drawNeptune } from "./neptune-look.js";
import { REACH as URANUS_REACH, URANUS_RINGS, WIDE as URANUS_WIDE, drawCap } from "./uranus-look.js";

const TAU = Math.PI * 2;

function disc(c, x, y, r, fill, alpha = 1) {
  c.globalAlpha = alpha;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function glow(c, x, y, r, color, alpha) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, `${color}00`);
  disc(c, x, y, r, gradient, alpha);
}

function ellipse(c, x, y, rx, ry, turn, color, width, alpha, from = 0, to = TAU) {
  c.globalAlpha = alpha;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, from, to);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

// A pair of opposite cones: pulsar beams, protostar and quasar jets.
function beams(c, x, y, length, spread, angle, color, alpha) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, length);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha;
  c.fillStyle = gradient;
  for (const turn of [angle, angle + Math.PI]) {
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, length, turn - spread, turn + spread);
    c.fill();
  }
}

// The jets of a quasar whose disc is seen from the side. light: 1 at its brightest.
export function drawJets(context, { x, y, length, light, time }) {
  context.save();
  for (const spread of [0.02, 0.035, 0.05, 0.065, 0.08]) beams(context, x, y, length, spread, -Math.PI / 2, "#a9c8ff", (0.22 + 0.03 * Math.sin(time * 2)) * light); // soft at the sides
  context.restore();
}

// night: the direction of the Sun on a map that tells day from night, radians. The other half is dark then.
function shade(c, x, y, r, night) {
  if (night !== undefined) {
    c.globalAlpha = 0.8;
    c.beginPath();
    c.arc(x, y, r * 1.01, night + Math.PI / 2, night + 1.5 * Math.PI);
    c.fillStyle = "#000000";
    c.fill();
    return;
  }
  const gradient = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r * 1.05);
  gradient.addColorStop(0, "#ffffff38");
  gradient.addColorStop(0.45, "#00000000");
  gradient.addColorStop(1, "#000000a0");
  disc(c, x, y, r, gradient);
}

function bands(c, x, y, r, alpha) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  c.globalAlpha = alpha;
  for (const [at, height, color] of [[-0.62, 0.2, "#000000"], [-0.2, 0.16, "#ffffff"], [0.12, 0.26, "#000000"], [0.6, 0.16, "#ffffff"]]) {
    c.fillStyle = color;
    c.fillRect(x - r, y + at * r, 2 * r, height * r);
  }
  c.restore();
}

function shine(c, x, y, r, color) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.55, color);
  gradient.addColorStop(1, color);
  disc(c, x, y, r, gradient);
}

// A tail that starts at the coma and widens; bend moves its far end to the side.
function tail(c, x, y, angle, bend, length, start, end, color, alpha) {
  const at = (along, side) => {
    const turn = bend * (along / length) ** 1.5 * length;
    return [x + along * Math.cos(angle) - (side + turn) * Math.sin(angle), y + along * Math.sin(angle) + (side + turn) * Math.cos(angle)];
  };
  const gradient = c.createRadialGradient(x, y, 0, x, y, length);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha;
  c.fillStyle = gradient;
  c.beginPath();
  const parts = Array.from({ length: 9 }, (_, i) => i / 8);
  for (const part of parts) c.lineTo(...at(part * length, start + (end - start) * part));
  for (const part of parts.toReversed()) c.lineTo(...at(part * length, -start - (end - start) * part));
  c.fill();
}

const DRAW = {
  // progress: how much ice turns into gas. tail: direction on the screen and lean of the dust.
  comet(c, { x, y, r, ratio, color, progress = 0, tail: { angle, lean } = { angle: -0.6, lean: 0.8 } }) {
    if (progress > 0) {
      const length = 95 * ratio * progress;
      tail(c, x, y, angle, 0.55 * lean, 0.8 * length, r * 0.7, r * 2.6, "#ffe9c4", 0.5);
      tail(c, x, y, angle, 0, length, r * 0.5, r * 0.9, "#7fb9ff", 0.75);
      glow(c, x, y, r * (1.2 + 2 * progress), "#bfeee0", 0.3 + 0.5 * progress);
    }
    disc(c, x, y, r * 0.75, color);
    shade(c, x, y, r * 0.75);
  },
  // A lump, always the same one.
  asteroid(c, { x, y, r, color }) {
    c.globalAlpha = 1;
    c.beginPath();
    for (let i = 0; i < 24; i += 1) {
      const angle = i / 24 * TAU;
      const reach = r * (0.95 + 0.12 * Math.sin(2 * angle + 0.6) + 0.07 * Math.sin(3 * angle + 2) + 0.05 * Math.sin(5 * angle));
      c.lineTo(x + reach * Math.cos(angle), y + reach * Math.sin(angle));
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    disc(c, x - 0.3 * r, y + 0.2 * r, 0.2 * r, "#000000", 0.28);
    disc(c, x + 0.35 * r, y - 0.25 * r, 0.14 * r, "#000000", 0.28);
    shade(c, x, y, r * 0.95);
  },
  rocky(c, { x, y, r, color, night }) {
    disc(c, x, y, r, color);
    shade(c, x, y, r, night);
  },
  // view: how it is seen, see earth-look.js. Without it from the side, and it does not turn.
  earth(c, { x, y, r, color, night, view }) {
    disc(c, x, y, r, color);
    disc(c, x, y, r, "#123a78", 0.6);
    c.globalAlpha = 1;
    drawGround(c, x, y, r, view);
    shade(c, x, y, r, night);
  },
  ice(c, { x, y, r, color, night }) {
    disc(c, x, y, r, color);
    shade(c, x, y, r, night);
    ellipse(c, x, y, r * 1.7, r * 0.45, -1.1, color, Math.max(1, r * 0.09), 0.6);
  },
  gas(c, { x, y, r, color, night }) {
    disc(c, x, y, r, color);
    bands(c, x, y, r, 0.22);
    shade(c, x, y, r, night);
  },
  // Wider than tall, with its great belts and the Great Red Spot at their real places. It does not turn here.
  jupiter(c, { x, y, r, color, night }) {
    c.translate(x, y);
    c.rotate(-JUPITER_LEAN);
    c.scale(WIDE, TALL);
    c.save();
    disc(c, 0, 0, r, color);
    c.clip();
    for (const [from, to, dark] of BELTS) {
      c.globalAlpha = 0.35 * Math.abs(dark);
      c.fillStyle = dark > 0 ? "#5a2f18" : "#fff6e6";
      c.fillRect(-r, heightOf(from) * r, 2 * r, (heightOf(to) - heightOf(from)) * r);
    }
    c.restore();
    c.globalAlpha = 0.9;
    c.beginPath();
    c.ellipse(0.25 * r, heightOf(SPOT.at) * r, SPOT.wide / 2 / WIDE * r, SPOT.high / 2 / TALL * r, 0, 0, TAU);
    c.fillStyle = "#c05a3c";
    c.fill();
    shade(c, 0, 0, r, night);
  },
  // Rings: the far half behind the planet, the near half in front.
  ringed(c, { x, y, r, color }) {
    const ring = (from, to) => drawRings(c, { x, y, r, open: OPEN, lean: LEAN, from, to });
    ring(Math.PI, TAU);
    c.save();
    c.translate(x, y);
    c.rotate(LEAN);
    c.scale(SATURN_WIDE, SATURN_TALL);
    disc(c, 0, 0, r, color);
    drawFromSide(c, r);
    shade(c, 0, 0, r);
    c.restore();
    ring(0, Math.PI);
  },
  // The same from above, on the map of its moons: true circles, and the bands of the planet run around its pole.
  saturn(c, { x, y, r, color, km }) {
    drawRings(c, { x, y, r, km });
    const wide = r * SATURN_WIDE;
    disc(c, x, y, wide, color);
    drawFromAbove(c, { x, y, r: wide });
    shade(c, x, y, wide);
  },
  // Uranus on the map of its moons: thin rings, and a bright cap around the pole.
  uranus(c, { x, y, r, color, km, ratio }) {
    URANUS_RINGS.draw(c, { x, y, r, km, ratio });
    const wide = r * URANUS_WIDE;
    disc(c, x, y, wide, color);
    drawCap(c, { x, y, r: wide });
    shade(c, x, y, wide);
  },
  neptune(c, { x, y, r, km, ratio }) {
    NEPTUNE_RINGS.draw(c, { x, y, r, km, ratio });
    drawNeptune(c, { x, y, r: r * NEPTUNE_WIDE });
    shade(c, x, y, r * NEPTUNE_WIDE);
  },
  brown(c, { x, y, r, color }) {
    glow(c, x, y, r * 1.9, color, 0.4);
    disc(c, x, y, r, color);
    bands(c, x, y, r, 0.3);
  },
  star(c, { x, y, r, color }) {
    glow(c, x, y, r * 2.1, color, 0.45);
    shine(c, x, y, r, color);
  },
  giant(c, { x, y, r, color }) {
    glow(c, x, y, r * 1.5, color, 0.5);
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "#fff4e0");
    gradient.addColorStop(0.4, color);
    gradient.addColorStop(1, `${color}90`);
    disc(c, x, y, r, gradient);
  },
  cloud(c, { x, y, r, color, progress, time }) {
    // Clumps drift around the center and close in as the cloud contracts.
    for (let i = 0; i < 9; i += 1) {
      const angle = i * 2.4 + time * (0.12 + 0.5 * progress);
      const reach = r * (0.25 + 0.75 * ((i * 0.37) % 1)) * (1 - 0.75 * progress);
      glow(c, x + reach * Math.cos(angle), y + reach * 0.75 * Math.sin(angle), r * (0.75 - 0.25 * progress), color, 0.3);
    }
    glow(c, x, y, r * 0.5, "#ffd9b0", 0.15 + 0.75 * progress);
  },
  protostar(c, { x, y, r, color, progress }) {
    const fade = 1 - progress;
    beams(c, x, y, r * 4, 0.12, -Math.PI / 2 + 0.35, "#9fd4ff", 0.7 * fade);
    glow(c, x, y, r * 1.8, color, 0.5);
    for (const size of [3, 2.4, 1.8]) ellipse(c, x, y, r * size, r * size * 0.28, 0.35, "#e0905a", r * 0.22, 0.15 + 0.5 * fade);
    shine(c, x, y, r, color);
  },
  // left: only the gas is drawn, around what the star has become, and how much of its light there still is.
  nebula(c, { x, y, r, ratio, color, progress, left }) {
    const size = (14 + 34 * progress) * ratio;
    const alpha = 0.75 * (1 - 0.7 * progress);
    const gradient = c.createRadialGradient(x, y, size * 0.3, x, y, size);
    gradient.addColorStop(0, "#58d6c400");
    gradient.addColorStop(0.65, "#58d6c4");
    gradient.addColorStop(0.85, "#e0657e");
    gradient.addColorStop(1, "#e0657e00");
    disc(c, x, y, size, gradient, alpha * (left ?? 1));
    if (left === undefined) shine(c, x, y, r, color);
  },
  supernova(c, { x, y, r, ratio, color, progress, left }) {
    const size = r + 70 * ratio * Math.sqrt(progress);
    const fade = 1 - progress;
    glow(c, x, y, size * 1.2, color, (0.9 * fade + 0.05) * (left ?? 1));
    const gradient = c.createRadialGradient(x, y, size * 0.55, x, y, size);
    gradient.addColorStop(0, "#ff8a5000");
    gradient.addColorStop(0.8, "#ff8a50");
    gradient.addColorStop(1, "#7db8ff00");
    disc(c, x, y, size, gradient, (0.2 + 0.7 * fade) * (left ?? 1));
    if (left === undefined) disc(c, x, y, Math.max(3 * ratio, r * fade), "#ffffff");
  },
  "white-dwarf"(c, { x, y, r, color }) {
    glow(c, x, y, r * 2.4, color, 0.7);
    disc(c, x, y, r * 0.8, "#ffffff");
  },
  neutron(c, { x, y, r, color }) {
    glow(c, x, y, r * 3, color, 0.8);
    disc(c, x, y, r * 0.8, "#ffffff");
    ellipse(c, x, y, r * 1.3, r * 1.3, 0, color, Math.max(1, r * 0.12), 0.8);
  },
  pulsar(c, { x, y, r, color, time }) {
    beams(c, x, y, r * 6, 0.16, 0.6 + time * 2.2, "#8fd0ff", 0.9);
    DRAW.neutron(c, { x, y, r, color });
  },
  magnetar(c, { x, y, r, color, time }) {
    const tilt = 0.4 + 0.15 * Math.sin(time);
    for (const size of [1.5, 2.3, 3.2]) {
      for (const side of [-1, 1]) {
        ellipse(c, x + side * size * r * Math.cos(tilt), y + side * size * r * Math.sin(tilt), size * r, size * r * 0.62, tilt, color, Math.max(1, r * 0.13), 0.75);
      }
    }
    glow(c, x, y, r * 2.6, color, 0.8);
    disc(c, x, y, r * 0.8, "#ffffff");
  },
  // progress: how far its disc has faded.
  "black-hole"(c, { x, y, r, color, progress = 0 }) {
    const light = 1 - 0.7 * progress;
    glow(c, x, y, r * 2.6, color, 0.35 * light);
    ellipse(c, x, y, r * 2.1, r * 0.6, -0.3, color, r * 0.32, 0.9 * light);
    disc(c, x, y, r, "#000000");
    ellipse(c, x, y, r * 1.08, r * 1.08, 0, "#ffe2b8", Math.max(1, r * 0.12), 0.95);
    // The near half of the disc passes in front.
    ellipse(c, x, y, r * 2.1, r * 0.6, -0.3, color, r * 0.32, 0.95 * light, 0.15, Math.PI - 0.15);
  },
  // Turns counterclockwise, with progress 1 the other way.
  galaxy(c, { x, y, r, color, progress }) {
    const side = progress > 0.5 ? 1 : -1; // the arms trail
    glow(c, x, y, r * 1.35, color, 0.3);
    for (let i = 0; i < 90; i += 1) {
      const reach = 0.2 + 1.05 * (i >> 1) / 44;
      const angle = side * (-3.6 * Math.log(reach) + 0.35 * Math.sin(i * 2.4) / (1 + reach)) + (i % 2) * Math.PI;
      disc(c, x + r * reach * Math.cos(angle), y + r * reach * 0.8 * Math.sin(angle), r * (0.13 - 0.06 * reach), i % 5 ? color : "#ffffff", 0.75 - 0.35 * reach);
    }
    glow(c, x, y, r * 0.5, "#fff0d2", 1);
  },
  elliptical(c, { x, y, r, color }) {
    glow(c, x, y, r * 1.35, color, 0.55);
    glow(c, x, y, r * 0.8, color, 0.7);
    glow(c, x, y, r * 0.4, "#fff6e4", 1);
  },
  // Nothing to see but a mark: the mass itself is drawn as a glow on the map.
  halo(c, { x, y, r, ratio, color }) {
    glow(c, x, y, r * 1.2, color, 0.45);
    for (let i = 0; i < 8; i += 1) ellipse(c, x, y, r, r, 0, color, 1.5 * ratio, 0.9, i * TAU / 8, (i + 0.55) * TAU / 8);
  },
  // The middle of a galaxy on a map where its stars are drawn one by one.
  core(c, { x, y, r, color }) {
    glow(c, x, y, r * 0.9, color, 0.7);
    glow(c, x, y, r * 0.4, "#fff6e4", 1);
  },
  quasar(c, { x, y, r, color, progress = 0, time }) {
    const light = 1 - 0.75 * progress;
    beams(c, x, y, r * 7, 0.09, -Math.PI / 2 - 0.3, "#a9c8ff", (0.85 + 0.1 * Math.sin(time * 2)) * (1 - progress));
    glow(c, x, y, r * 3.4, "#fff0d0", 0.75 * light);
    ellipse(c, x, y, r * 2.4, r * 0.7, -0.3, "#fff6e0", r * 0.55, 0.95 * light);
    disc(c, x, y, r * 0.75, "#000000");
    ellipse(c, x, y, r * 2.4, r * 0.7, -0.3, color, r * 0.4, 0.95 * light, 0.15, Math.PI - 0.15);
  }
};

// How far a drawing reaches, in radii: marks and labels stay outside of a disc.
const REACH = { ringed: RINGS_REACH, saturn: RINGS_REACH, uranus: URANUS_REACH, neptune: NEPTUNE_REACH, "black-hole": 2.35, quasar: 2.7 };
export const REACH_NAMES = Object.freeze(Object.keys(REACH));
export const reachOf = (name) => REACH[name] ?? 1;

export const GLYPHS = Object.freeze(Object.keys(DRAW));

export const EXPLODED = 16; // radius of an explosion, for its shell
// Gas thrown off earlier, under the drawing of the body itself.
export function drawShell(context, { glyph, left }, options) {
  drawGlyph(context, glyph, { ...options, r: glyph === "supernova" ? EXPLODED * options.ratio : 0, color: "#ff8a50", progress: 1, left });
}

export function drawGlyph(context, name, options) {
  context.save();
  (DRAW[name] ?? DRAW.rocky)(context, options);
  context.restore();
}
