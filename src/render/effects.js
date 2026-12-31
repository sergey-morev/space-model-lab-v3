// What is on the map besides bodies: waves, gas, stars of galaxies, asteroids. Everything here only reads and draws.
import { pointAhead } from "../simulation/ahead.js";
import { HEXAGON } from "./saturn-look.js";
import { RINGS } from "../simulation/rings.js";
import { onScreen, worldToScreen } from "./camera.js";

const RIPPLE_CHUNK = 6;

export function drawLine(context, points, color, width) {
  context.save();
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  });
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
  context.restore();
}

// On ordinary maps compact bodies become one in a moment. Then three rings run over the map: a drawing, as large on every map and at
// every speed. Real waves cross a map at the speed of light, and nobody would see them.
const RINGS_OF_WAVES = 3;
const [RING_LASTS, RING_APART] = [3, 0.45]; // seconds
const firstDrawn = new WeakMap(); // when each one was first seen
export function drawJoined(context, ripples, camera, ratio, time) {
  const { width, height } = context.canvas;
  context.save();
  context.strokeStyle = "#8edbc8";
  for (const place of ripples) {
    if (!firstDrawn.has(place)) firstDrawn.set(place, time);
    const { x, y } = worldToScreen(place, camera, { width, height });
    for (let i = 0; i < RINGS_OF_WAVES; i += 1) {
      const part = (time - firstDrawn.get(place) - i * RING_APART) / RING_LASTS;
      if (part <= 0 || part >= 1) continue;
      context.globalAlpha = 0.75 * (1 - part);
      context.lineWidth = (2.5 - 1.5 * part) * ratio;
      context.beginPath();
      context.arc(x, y, 0.75 * part * Math.max(width, height), 0, 2 * Math.PI);
      context.stroke();
    }
  }
  context.restore();
}

// Gravitational waves leave a pair as a two-armed spiral. Older waves are farther out and fainter.
export function drawRipples(context, { waves, time }, camera, ratio) {
  const { history, merged, config } = waves;
  const size = { width: context.canvas.width, height: context.canvas.height };
  const origin = worldToScreen(merged?.position ?? camera.waveCenter, camera, size);
  const far = Math.hypot(size.width, size.height);
  const first = history.findIndex((item) => (time - item.time) * config.ripple * camera.zoom < far);
  context.save();
  context.strokeStyle = "#8edbc8";
  context.lineWidth = 1.5 * ratio;
  for (let i = Math.max(0, first); first >= 0 && i < history.length - 1; i += RIPPLE_CHUNK) {
    const chunk = history.slice(i, i + RIPPLE_CHUNK + 1);
    if (chunk[0].strength < 0.004) continue;
    const reach = (time - chunk[0].time) * config.ripple;
    context.globalAlpha = Math.min(0.8, 1.1 * chunk[0].strength) / (1 + 0.35 * reach);
    for (const arm of [0, Math.PI]) {
      context.beginPath();
      for (let k = 0; k < chunk.length - 1; k += 1) {
        // Fast turns get extra points between samples, so that the spiral stays round.
        const turn = Math.atan2(Math.sin(chunk[k + 1].angle - chunk[k].angle), Math.cos(chunk[k + 1].angle - chunk[k].angle));
        const parts = Math.max(1, Math.min(12, Math.ceil(Math.abs(turn) / 0.08)));
        for (let part = k ? 1 : 0; part <= parts; part += 1) {
          const sent = chunk[k].time + (chunk[k + 1].time - chunk[k].time) * part / parts;
          const angle = chunk[k].angle + turn * part / parts + arm;
          const radius = (time - sent) * config.ripple * camera.zoom;
          context.lineTo(origin.x + radius * Math.cos(angle), origin.y - radius * Math.sin(angle));
        }
      }
      context.stroke();
    }
  }
  // Two neutron stars also throw out a cloud that glows gold for much longer.
  const cloud = merged?.thrown ? 1 - (time - merged.time) / 6 : 0;
  if (cloud > 0) {
    const radius = (1.05 - cloud ** 3) * 0.9 * config.ripple * camera.zoom;
    const gold = context.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, radius);
    gold.addColorStop(0, "#ffd98a");
    gold.addColorStop(0.6, "#e08a4a");
    gold.addColorStop(1, "#7a3cff00");
    context.globalAlpha = 0.6 * cloud;
    context.fillStyle = gold;
    context.beginPath();
    context.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
    context.fill();
  }
  const flash = merged ? 1 - (time - merged.time) / 0.6 : 0;
  if (flash > 0) {
    const radius = (1.6 - flash) * 0.37 * config.ripple * camera.zoom;
    const glow = context.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, radius);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.3, "#bff3e6");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.globalAlpha = 0.75 * flash;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

// Gas that was torn off. It turns from its own color to orange, white and blue as it heats up.
// ahead: time since the last step of the simulation.
export function drawGas(context, { debris }, camera, ratio, ahead = 0) {
  const size = { width: context.canvas.width, height: context.canvas.height };
  context.save();
  context.globalCompositeOperation = "lighter";
  for (const piece of debris) {
    const { heat, bound, color, fade = 1 } = piece;
    const at = worldToScreen(pointAhead(piece, ahead), camera, size);
    const width = (heat > 0.6 ? 2.4 : 3) * ratio;
    context.globalAlpha = (bound ? 0.45 + 0.4 * heat : 0.35) * fade;
    context.fillStyle = heat < 0.12 ? color : heat < 0.45 ? "#ff8a3d" : heat < 0.75 ? "#ffd9a0" : "#bcd8ff";
    context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
  }
  context.restore();
}

// Stones of a moon or a planet that was torn apart. Drawn over the planet, whose picture is wider than the planet itself.
export function drawStones(context, { stones }, camera, ratio, ahead = 0) {
  const size = { width: context.canvas.width, height: context.canvas.height };
  const width = 1.7 * ratio;
  context.save();
  for (const stone of stones) {
    const at = worldToScreen(pointAhead(stone, ahead), camera, size);
    context.globalAlpha = 0.85 * (stone.fade ?? 1);
    context.fillStyle = stone.color;
    context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
  }
  context.restore();
}

// Closer than this circle the selected moon or planet is torn apart. below: how far down the picture of the planet reaches.
// km: the same distance in nature. from: that moon or planet; the words stand on the other side, or it would cover them.
export function drawDanger(context, { x, y }, radius, below, ratio, km, from) {
  if (radius < 4 * ratio) return;
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.strokeStyle = "#000000b0"; // so it shows on a bright planet too
  context.lineWidth = 4 * ratio;
  context.stroke();
  context.strokeStyle = "#ffb27a";
  context.fillStyle = "#ffb27a";
  context.lineWidth = 1.6 * ratio;
  context.setLineDash([4 * ratio, 3 * ratio]);
  context.stroke();
  context.font = `${11 * ratio}px system-ui, sans-serif`;
  context.textAlign = "center";
  const side = from?.y > y ? -1 : 1;
  context.textBaseline = side > 0 ? "top" : "bottom";
  context.fillText(`torn apart inside ${Number(km.toPrecision(3)).toLocaleString("en-US")} km`, x, y + side * (Math.max(radius, below) + 5 * ratio));
  context.restore();
}

// The letters of the rings, as soon as they are wide enough for one. scale: pixels for one km.
export function drawRingNames(context, { x, y }, scale, ratio) {
  const [left, down] = [-Math.SQRT1_2, Math.SQRT1_2];
  context.save();
  context.font = `600 ${11 * ratio}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 3 * ratio;
  context.strokeStyle = "#17120a";
  context.fillStyle = "#fff6e0";
  for (const { name, from, to } of RINGS) {
    if (name.length > 1 || (to - from) * scale < 13 * ratio) continue;
    const far = (from + to) / 2 * scale;
    context.strokeText(name, x + left * far, y + down * far);
    context.fillText(name, x + left * far, y + down * far);
  }
  context.restore();
}

// The word stands under the hexagon as soon as it fits there. r: radius of the equator on the screen.
export function drawHexagonName(context, { x, y }, r, ratio) {
  if (HEXAGON.corner * r < 30 * ratio) return;
  context.save();
  context.font = `600 ${11 * ratio}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 3 * ratio;
  context.strokeStyle = "#17120a";
  context.fillStyle = "#fff6e0";
  const below = y + HEXAGON.outer * r + 9 * ratio;
  context.strokeText("hexagon", x, below);
  context.fillText("hexagon", x, below);
  context.restore();
}

// Where a stone keeps time with Mimas. reach: of the rings in pixels. above: on which side the words stand; those about the danger take the other one.
export function drawRhythm(context, { x, y }, { radius, km }, { zoom, reach, ratio, above }) {
  const far = radius * zoom;
  context.save();
  context.beginPath();
  context.arc(x, y, far, 0, 2 * Math.PI);
  context.strokeStyle = "#000000b0";
  context.lineWidth = 3.4 * ratio;
  context.stroke();
  context.strokeStyle = "#8edbc8";
  context.lineWidth = 1.4 * ratio;
  context.stroke();
  context.font = `${11 * ratio}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = above ? "bottom" : "top";
  context.lineWidth = 3 * ratio;
  context.strokeStyle = "#090909";
  context.fillStyle = "#8edbc8";
  const words = [`2 turns for 1 of Mimas: ${(50 * Math.round(km / 50)).toLocaleString("en-US")} km`, x, y + (above ? -1 : 1) * (Math.max(far, reach) + 6 * ratio)];
  context.strokeText(...words);
  context.fillText(...words);
  context.restore();
}

// Blue: invisible mass. Pink: hot gas. The same colors as in the famous picture of the Bullet Cluster.
export function drawCluster(context, { bodies, cluster, ahead = 0 }, camera, ratio) {
  const size = { width: context.canvas.width, height: context.canvas.height };
  const cloud = ({ x, y }, reach, color, strength) => {
    const at = worldToScreen({ x, y }, camera, size);
    const radius = Math.max(1, reach * camera.zoom);
    const glow = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
    glow.addColorStop(0, `${color}ff`);
    glow.addColorStop(0.35, `${color}88`);
    glow.addColorStop(1, `${color}00`);
    context.globalAlpha = strength;
    context.fillStyle = glow;
    context.fillRect(at.x - radius, at.y - radius, 2 * radius, 2 * radius);
  };
  context.save();
  context.globalCompositeOperation = "lighter";
  for (const { position, core } of bodies.filter((body) => body.core)) cloud(position, 2.6 * core, "#3f5fe0", 0.5);
  for (const gas of cluster.clouds) cloud(pointAhead(gas, ahead), 2.2 * gas.size, "#ff5f93", 0.5);
  const width = 1.6 * ratio;
  context.globalAlpha = 0.8;
  context.fillStyle = "#ffdcae";
  for (const item of cluster.small) {
    const at = worldToScreen(pointAhead(item, ahead), camera, size);
    context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
  }
  context.restore();
}

// Stars of galaxies: the inner ones are old and yellow, the others have the color of their galaxy.
export function drawStars(context, stars, camera, ratio, breadth = 1.7, ahead = 0) {
  const size = { width: context.canvas.width, height: context.canvas.height };
  const width = breadth * ratio;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 0.75;
  for (const star of stars) {
    const { color, inner, fade } = star;
    if (fade !== undefined) context.globalAlpha = 0.75 * fade;
    const at = worldToScreen(pointAhead(star, ahead), camera, size);
    context.fillStyle = inner ? "#ffe9c9" : color;
    context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
    if (fade !== undefined) context.globalAlpha = 0.75;
  }
  context.restore();
}

// Asteroids are dots. Grains close to Earth burn up in its air: drawn as streaks along their path.
// dots: false when the graphics card draws them.
export function drawRocks(context, { points }, camera, { ratio, ahead = 0, dots = true }) {
  if (dots) drawStars(context, points, camera, ratio, camera.zoom > 55 * ratio ? 1.6 : 1, ahead); // finer dots on wide maps
  const size = { width: context.canvas.width, height: context.canvas.height };
  for (const point of points) {
    if (!point.lit) continue;
    const { x: vx, y: vy } = onScreen({ x: point.vx, y: point.vy });
    const at = worldToScreen(pointAhead(point, ahead), camera, size);
    const long = 13 * ratio / (Math.hypot(vx, vy) || 1);
    drawLine(context, [{ x: at.x - long * vx, y: at.y - long * vy }, at], "#fff3d0", 1.6 * ratio);
  }
}

// The inner disc flares up when gas falls in.
export function drawFlare(context, screen, bodyRadius, heat) {
  const radius = bodyRadius * (2.5 + 3 * heat);
  const glow = context.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, radius);
  glow.addColorStop(0, "#dcebff");
  glow.addColorStop(0.45, "#ffb066");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.save();
  context.globalAlpha = 0.85 * Math.min(1, heat);
  context.fillStyle = glow;
  context.beginPath();
  context.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}
