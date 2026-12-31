// Things of very different size in one row and one scale, from the smallest to the largest.
// The row is the same for any list of objects with a known width. Only the camera moves; nothing pulls here.
import { AU_KM } from "../config.js";
import { describe, isResized } from "../objects/catalog.js";
import { STARS } from "../objects/stars.js";
import { radiusOnMap } from "./contact.js";

// Orbits everybody can picture, as a measure. They are rings, not bodies. au: their radius.
export const ORBITS = Object.freeze({
  "earth-orbit": { name: "Earth's orbit", au: 1 },
  "jupiter-orbit": { name: "Jupiter's orbit", au: 5.203 },
  "neptune-orbit": { name: "Neptune's orbit", au: 30.069 }
});

const GAP = 0.12; // between neighbors, as a share of both radii
const SHARE = 0.46; // of the shorter side of the map, for the one the row stands at
const FLOOR = 0.22; // of the height of the map, below its middle

// digits: widths of holes and of some stars are known far less precisely than those of planets, so they are told in two digits.
function widthText(km, digits = 3) {
  const trim = (value) => Number(value.toPrecision(digits)).toLocaleString("en-US");
  return km < 1e6 ? `${trim(km)} km` : km < 1e9 ? `${trim(km / 1e6)} million km` : `${trim(km / 1e9)} billion km`;
}

// The row as it stands. order: names of orbits and ids of bodies. One unit of the map is one AU, and all stand on one floor.
export function rowOf({ bodies, lineup }) {
  let before = null;
  return lineup.map((id) => {
    const body = bodies.find((item) => item.id === id) ?? null;
    const measured = body ? radiusOnMap(body, 1) : ORBITS[id].au;
    const radius = measured || before.radius; // a cloud has no edge to measure
    const x = before ? before.x + before.radius + radius + GAP * (before.radius + radius) : 0;
    before = { id, body, name: body?.name ?? ORBITS[id].name, radius, x, km: measured ? 2 * measured * AU_KM : null };
    return before;
  });
}

const isHole = (body) => ["black-hole", "quasar"].includes(body?.glyph);
// Names that need an article inside a sentence.
const INSIDE = { "the-sun": "the Sun", moon: "the Moon", "omega-centauri": "the Omega Centauri candidate", "andromeda-hole": "the black hole of Andromeda" };

// How well a width is known: that of a hole follows from its mass, that of a famous star stands in stars.js.
// One with another size than the real one is told as ours, at the start of the sentence (title) and inside it (called).
function knownOf({ body, name }) {
  if (!body) return { rough: false, unsure: "", title: name, called: name };
  const { published, dead } = describe(body.object);
  const { rough = false, unsure = "" } = published ? STARS[body.object.named] : {};
  const [ours, late, inside] = [isResized(body.object), dead ? " after its death" : "", INSIDE[body.object.named] ?? name];
  return { rough: rough || isHole(body), unsure, title: ours ? `${name}${late}, our model` : name, called: ours ? `our model of ${inside}${late}` : inside };
}

// What the page says about the one the row stands at: how wide it is, and how that compares with its smaller neighbor.
export function lineupText(row, at) {
  const [own, small] = [row[at], row[at - 1]];
  const { rough, unsure, title } = knownOf(own);
  if (!own.km) return `${title}: a cloud without an edge, so it has no width to compare`;
  const said = `${title}: ${rough ? "about " : ""}${widthText(own.km, rough ? 2 : 3)} wide${unsure ? ` ${unsure}` : ""}`;
  if (!small?.km) return said;
  const ratio = own.km / small.km;
  const { called } = knownOf(small);
  if (Math.abs(ratio - 1) < 0.05) return `${said}, about as wide as ${called}`;
  const [times, word] = ratio > 1 ? [ratio, "wider"] : [1 / ratio, "narrower"];
  return `${said}, ${Number(times.toPrecision(2)).toLocaleString("en-US")} times ${word} than ${called}`;
}

// The view that shows place number "along" of the row, or something between two places: zoom and center.
export function frameOf(row, along, { width, height }) {
  const last = Math.min(Math.floor(along), row.length - 1);
  const [from, to] = [row[last], row[Math.min(last + 1, row.length - 1)]];
  const part = along - last;
  const zoomAt = ({ radius }) => SHARE * Math.min(width, height) / (2 * radius);
  const zoom = zoomAt(from) ** (1 - part) * zoomAt(to) ** part;
  // While it widens, the view moves so that one point of the row stays where it is on the screen.
  const wider = 1 / zoomAt(to) - 1 / zoomAt(from);
  const way = Math.abs(wider) * zoomAt(from) < 1e-6 ? part : (1 / zoom - 1 / zoomAt(from)) / wider;
  return { zoom, center: { x: from.x + (to.x - from.x) * way, y: FLOOR * height / zoom } };
}

// How far a hand may zoom: a little beyond the smallest and the largest.
export function zoomLimits(row, size) {
  const zooms = row.map((_, i) => frameOf(row, i, size).zoom);
  return [Math.min(...zooms) / 4, Math.max(...zooms) * 8];
}
