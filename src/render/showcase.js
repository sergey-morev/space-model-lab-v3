// Objects side by side with Beauty on (D-v3-086). The same drawings as on the maps, each made to fill its cell.
// Sizes here are compressed even more than in the plain drawing, but a larger body never becomes the smaller one of its family.
import { drawBeauty, isHole, SHADOW } from "./beauty.js";
import { drawBodies, drawShells } from "./bodies-glow.js";

const MIDDLE = 0.07; // cells above the middle, to leave room for the name
const CELL = 108; // one cell in units of the sizes below

// Radius of a body in its cell. size: its radius in the plain drawing.
const FAMILY = {
  star: (size) => 8 + 0.68 * size, giant: (size) => 8 + 0.68 * size,
  cloud: (size) => 0.8 * size, protostar: (size) => 0.75 * size, nebula: (size) => 0.6 * size, supernova: (size) => 0.5 * size,
  comet: () => 7, ringed: (size) => 8 + 1.1 * size,
  "white-dwarf": (size) => 6 + 1.1 * size, neutron: () => 9, pulsar: () => 6, magnetar: () => 7
};
const radiusIn = ({ glyph, visualRadius }) => (FAMILY[glyph] ?? ((size) => 13 + 1.1 * size))(visualRadius);
// Of the gas around a body, and of the tail of a comet.
const SCALE = { supernova: 0.42, nebula: 0.85, comet: 0.5 };
const shadowIn = ({ glyph, visualRadius }) => (glyph === "quasar" ? 7 : Math.min(13, 5 + 0.5 * visualRadius));
const PUSHED = { comet: { x: -0.24, y: 0.15 } }; // room for its tail

export function drawShowcase(context, bodies, camera, { ratio, time, simple }) {
  const unit = camera.zoom / CELL;
  const placed = bodies.map((body) => {
    const { x, y } = PUSHED[body.glyph] ?? { x: 0, y: 0 };
    return { ...body, position: { x: body.position.x + x, y: body.position.y + y - MIDDLE } };
  });
  const options = { ratio, time, simple, scaleOf: (body, shell = false) => unit * (SCALE[shell ? body.shell.glyph : body.glyph] ?? 1) };
  drawShells(context, placed, camera, options);
  drawBeauty(context, { bodies: placed }, placed.filter(isHole).map((body) => ({ body, unit: unit * shadowIn(body) / SHADOW })), camera, { ...options, jets: 6.5 });
  // Nothing lights anything else here: the light comes from the upper left.
  drawBodies(context, placed, camera, { ...options, radiusOf: (body) => unit * radiusIn(body), lit: false });
}
