// The dark sky with its stars behind the map. Near black holes the stars are bent.
import { bentPoint } from "../simulation/lens.js";

const STAR_BASE_COUNT = 120;
const STAR_MAX_COUNT = 240;

function createSeededRandom(seed) {
  let value = seed >>> 0;

  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function createBackdrop() {
  let starCache = { width: 0, height: 0, stars: [] };

  function ensureStarfield(canvas) {
    if (starCache.width === canvas.width && starCache.height === canvas.height) {
      return;
    }

    const count = Math.min(
      STAR_MAX_COUNT,
      Math.max(STAR_BASE_COUNT, Math.floor((canvas.width * canvas.height) / 9500))
    );
    const random = createSeededRandom(1337 + canvas.width * 17 + canvas.height * 31);
    const stars = [];

    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * canvas.width,
        y: random() * canvas.height,
        radius: 0.35 + random() * 1.15,
        alpha: 0.16 + random() * 0.62
      });
    }

    starCache = {
      width: canvas.width,
      height: canvas.height,
      stars
    };
  }

  // Paints over the last picture. holes: black holes on the screen, each with the radius of its ring.
  return function clear(canvas, holes, ratio) {
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(
      canvas.width * 0.45,
      canvas.height * 0.38,
      0,
      canvas.width * 0.5,
      canvas.height * 0.5,
      Math.max(canvas.width, canvas.height) * 0.72
    );
    gradient.addColorStop(0, "#101010");
    gradient.addColorStop(0.55, "#090909");
    gradient.addColorStop(1, "#050505");

    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);

    ensureStarfield(canvas);
    context.save();
    for (const star of starCache.stars) {
      const radius = star.radius * ratio;
      const { x, y, hole, stretch } = holes.length ? bentPoint(star, holes) : star;
      context.globalAlpha = star.alpha;
      context.beginPath();
      if (stretch > 1.15) {
        // Close to a hole a star is pulled into an arc around it.
        const [angle, away] = [Math.atan2(y - hole.y, x - hole.x), Math.hypot(x - hole.x, y - hole.y)];
        const half = Math.min(0.7, stretch * radius / away);
        context.arc(hole.x, hole.y, away, angle - half, angle + half);
        context.strokeStyle = "#dddddd";
        context.lineWidth = 1.6 * radius;
        context.lineCap = "round";
        context.stroke();
        continue;
      }
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = "#dddddd";
      context.fill();
    }
    context.restore();
  };
}
