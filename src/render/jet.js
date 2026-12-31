// Draws a jet that goes to one side, with its bright knots and its name (D-v3-141).
import { jetOf } from "../objects/jets.js";
import { UNIT_LIGHT_YEARS } from "../simulation/discs.js";

const COLOR = [169, 200, 255];
const SEEN = 3; // pixels: a shorter one is left out
const NAMED = 60; // pixels: a shorter one gets no name
const BESIDE_HOLE = 8; // radii of the dark middle, as long as the jets of a quasar are drawn
const color = (alpha) => `rgba(${COLOR.join(", ")}, ${alpha})`;

// The jet of a body as it goes on the screen, or null. radius: of the dark middle of a hole, in pixels. stars: whether the map has the scale of galaxies.
export function jetOn(body, { x, y }, { radius, zoom, stars, ratio }) {
  const jet = jetOf(body.object);
  if (!jet || (jet.toScale && !stars)) return null;
  const length = jet.toScale ? jet.lightYears / UNIT_LIGHT_YEARS * zoom : BESIDE_HOLE * radius;
  const light = jet.toScale ? 1 : Math.min(1, 2 * (1 - (body.progress ?? 0))); // goes out with the disc of the hole
  if (length < SEEN * ratio || light < 0.02) return null;
  const turn = -jet.up * Math.PI / 180;
  return {
    ...jet, x, y, length, turn, tip: { x: x + length * Math.cos(turn), y: y + length * Math.sin(turn) },
    light,
    name: length < NAMED * ratio ? null : jet.toScale ? `jet, ${jet.lightYears.toLocaleString("en-US")} light-years` : "jet, not to scale"
  };
}

export function drawJet(context, { x, y, length, turn, width, knots, lightYears, light }, ratio) {
  const half = width * Math.PI / 360;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.translate(x, y);
  context.rotate(turn);
  const fade = context.createLinearGradient(0, 0, length, 0);
  for (const [at, alpha] of [[0, 0.09], [0.7, 0.065], [1, 0]]) fade.addColorStop(at, color(alpha * light));
  context.fillStyle = fade;
  // Eleven equal layers, as many wider than the measured width as narrower: there it is half as bright as in the middle.
  for (let i = 0; i < 11; i += 1) {
    const edge = Math.max(0.5 * ratio, (1.7 - 0.14 * i) * length * Math.tan(half));
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(length, -edge);
    context.lineTo(length, edge);
    context.fill();
  }
  for (const [far, bright] of knots) {
    const at = far / lightYears * length;
    const r = Math.max(1.5 * ratio, 1.3 * at * Math.tan(half));
    const spot = context.createRadialGradient(at, 0, 0, at, 0, r);
    spot.addColorStop(0, `rgba(255, 255, 255, ${0.9 * bright * light})`);
    spot.addColorStop(0.4, color(0.5 * bright * light));
    spot.addColorStop(1, color(0));
    context.fillStyle = spot;
    context.fillRect(at - r, -r, 2 * r, 2 * r);
  }
  context.restore();
}

// Which part of the way to the tip lies on the map, with room for a name: [from, to], or null if none does.
function partSeen({ x, y, tip }, { width, height }, margin) {
  let [from, to] = [0, 1];
  for (const [start, end, most] of [[x, tip.x, width], [y, tip.y, height]]) {
    const enter = (margin - start) / (end - start);
    const leave = (most - margin - start) / (end - start);
    from = Math.max(from, Math.min(enter, leave));
    to = Math.min(to, Math.max(enter, leave));
  }
  return from < to ? [from, to] : null;
}

// Writes the name above the farthest part of the jet that is on the map. Returns what names of bodies have to stay clear of.
export function drawJetName(context, jet, ratio) {
  const { x, y, tip, name } = jet;
  const along = (share) => ({ x: x + share * (tip.x - x), y: y + share * (tip.y - y) });
  const taken = [0.2, 0.4, 0.6, 0.8, 1].map(along).map((at) => ({ x: at.x - 6 * ratio, y: at.y - 6 * ratio, width: 12 * ratio, height: 12 * ratio }));
  const seen = partSeen(jet, context.canvas, 40 * ratio);
  if (!name || !seen) return taken;
  const share = seen[1];
  context.save();
  context.font = `${11 * ratio}px system-ui, sans-serif`;
  const width = context.measureText(name).width;
  const at = along(share);
  const above = 20 * ratio + share * jet.length * Math.tan(jet.width * Math.PI / 360);
  const box = { x: Math.max(4 * ratio, Math.min(context.canvas.width - width - 4 * ratio, at.x - width / 2)), y: Math.max(4 * ratio, at.y - above), width, height: 14 * ratio };
  context.textBaseline = "top";
  context.textAlign = "left";
  context.lineWidth = 3 * ratio;
  context.strokeStyle = "#090909";
  context.fillStyle = color(1);
  context.strokeText(name, box.x, box.y);
  context.fillText(name, box.x, box.y);
  context.restore();
  return [...taken, box];
}
