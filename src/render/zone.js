import { lampsOf, lightAt, zoneOf } from "../simulation/starlight.js";
import { screenToWorld, worldToScreen } from "./camera.js";

const COLOR = [96, 214, 142];
const CELL = 5; // screen pixels per sample, for the zone of several stars
const FAINT = 1e-3; // share of the light below which a star does not change the shape of the zone
const LOOK = 3; // screen pixels between the points where zoneSeen looks for green
const ENOUGH = 6; // so many green points are seen at a glance
let map = null;

// Whether green can be seen on the map: "seen", "covered" by the stars, which are drawn larger than they are, or "outside"
// the picture, with the distance of the belt from its brightest star in AU. radiusOf gives the drawn radius of a body.
export function zoneSeen(bodies, au, camera, size, ratio, radiusOf) {
  const lamps = lampsOf(bodies);
  const suns = lamps.filter((lamp) => lamp.inner);
  if (suns.length === 0) return { state: "none" };
  const main = suns.reduce((best, lamp) => (lamp.luminosity > best.luminosity ? lamp : best));
  const discs = bodies.filter((body) => lamps.some((lamp) => lamp.position === body.position))
    .map((body) => ({ ...worldToScreen(body.position, camera, size), radius: radiusOf(body) }));
  let green = 0;
  for (let x = 0; x < size.width; x += LOOK * ratio) {
    for (let y = 0; y < size.height; y += LOOK * ratio) {
      const { hot, warm } = lightAt(suns, au, screenToWorld({ x, y }, camera, size));
      if (hot < 1 && warm > 1 && !discs.some((disc) => Math.hypot(x - disc.x, y - disc.y) < disc.radius)) green += 1;
      if (green === ENOUGH) return { state: "seen" };
    }
  }
  const [inner, outer] = zoneOf(main, au);
  const drawn = Math.max(...discs.map((disc) => disc.radius), 2 * LOOK * ratio);
  return outer * camera.zoom <= drawn ? { state: "covered" } : { state: "outside", from: inner * au };
}

// Paints the belt where water could be liquid. One star has a ring; several stars share a zone of any shape.
export function drawZone(context, bodies, au, camera, size, ratio) {
  const lamps = lampsOf(bodies);
  const suns = lamps.filter((lamp) => lamp.inner);
  const brightest = Math.max(0, ...suns.map((lamp) => lamp.luminosity));
  const main = suns.filter((lamp) => lamp.luminosity > FAINT * brightest);
  if (main.length === 0) return;
  context.save();
  if (main.length === 1) {
    const { x, y } = worldToScreen(main[0].position, camera, size);
    const [inner, outer] = zoneOf(main[0], au).map((radius) => radius * camera.zoom);
    context.beginPath();
    context.arc(x, y, outer, 0, 2 * Math.PI);
    context.arc(x, y, inner, 0, 2 * Math.PI, true);
    context.fillStyle = `rgba(${COLOR}, 0.16)`;
    context.fill();
    context.strokeStyle = `rgba(${COLOR}, 0.5)`;
    context.lineWidth = ratio;
    for (const radius of [inner, outer]) {
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.stroke();
    }
  } else {
    const cell = CELL * ratio;
    const [width, height] = [Math.ceil(size.width / cell), Math.ceil(size.height / cell)];
    map ??= document.createElement("canvas");
    if (map.width !== width || map.height !== height) Object.assign(map, { width, height });
    const pen = map.getContext("2d");
    const image = pen.createImageData(width, height);
    for (let i = 0; i < width * height; i += 1) {
      const point = screenToWorld({ x: (i % width + 0.5) * cell, y: (Math.floor(i / width) + 0.5) * cell }, camera, size);
      const { hot, warm } = lightAt(main, au, point);
      // Soft over a few percent of light, so the edge is smooth.
      const inside = Math.max(0, Math.min(1, (1.03 - hot) / 0.06)) * Math.max(0, Math.min(1, (warm - 0.97) / 0.06));
      image.data.set([...COLOR, 56 * inside], 4 * i);
    }
    pen.putImageData(image, 0, 0);
    context.imageSmoothingEnabled = true;
    context.drawImage(map, 0, 0, width * cell, height * cell);
  }
  context.restore();
}
