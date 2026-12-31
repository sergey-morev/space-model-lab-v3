// Things of very different size in one row and one scale, from the smallest to the largest.
// The row is the same for any list of objects with a known width. Only the camera moves; nothing pulls here.
import { AU_KM } from "../config.js";
import { describe } from "../objects/catalog.js";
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
export function widthText(km, digits = 3) {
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
const called = (name) => (/^(Sun|Moon|Omega Cen)/.test(name) ? `the ${name}` : name.startsWith("Black hole") ? `the b${name.slice(1)}` : name);

// How well a width is known: that of a hole follows from its mass, that of a famous star stands in stars.js.
function knownOf({ body, name }) {
  if (isHole(body)) return { rough: true, name };
  const { published, strayed } = body ? describe(body.object) : {};
  const { rough = false, unsure = "" } = published ? STARS[body.object.named] : {};
  return { rough, unsure, name: strayed ? `${name}, our model` : name };
}

// What the page says about the one the row stands at: how wide it is, and how that compares with its smaller neighbor.
export function lineupText(row, at) {
  const [own, small] = [row[at], row[at - 1]];
  if (!own.km) return `${own.name}: a cloud without an edge, so it has no width to compare`;
  const { rough, unsure, name } = knownOf(own);
  const said = `${name}: ${rough ? "about " : ""}${widthText(own.km, rough ? 2 : 3)} wide${unsure ? ` ${unsure}` : ""}`;
  if (!small?.km) return said;
  const ratio = own.km / small.km;
  if (Math.abs(ratio - 1) < 0.05) return `${said}, about as wide as ${called(small.name)}`;
  const [times, word] = ratio > 1 ? [ratio, "wider"] : [1 / ratio, "narrower"];
  return `${said}, ${Number(times.toPrecision(2)).toLocaleString("en-US")} times ${word} than ${called(small.name)}`;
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
