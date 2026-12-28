// The button that draws everything around a planet in one scale, and the line that says how much too big it is drawn otherwise.
import { radiusOnMap } from "../simulation/contact.js";
import { isEater } from "../simulation/tides.js";

const FITS = 1.05; // drawn less than this much too big counts as true

const times = (value) => (value < 9.95 ? value.toFixed(1) : Number(value.toPrecision(2)).toLocaleString("en-US"));

// How many times too big each body is drawn, the heaviest first. drawn: its radius in pixels of the canvas.
// Black holes and neutron stars are left out: they are never drawn in scale.
export function enlarged({ bodies, au }, zoom, drawn) {
  return bodies.filter((body) => !isEater(body) && radiusOnMap(body, au) > 0).sort((a, b) => b.mass - a.mass)
    .map((body) => ({ name: body.name, by: drawn(body) / (radiusOnMap(body, au) * zoom) }));
}

export function sizeText(list, on) {
  const wrong = list.filter(({ by }) => by >= FITS);
  if (!wrong.length) return "Sizes and distances in one scale.";
  const span = (some) => { const [low, high] = [Math.min, Math.max].map((pick) => times(pick(...some.map(({ by }) => by)))); return low === high ? low : `${low} to ${high}`; };
  if (on) return `All in one scale, except ${wrong.length === 1 ? `the dot: ${wrong[0].name}, ${span(wrong)}` : `the dots, up to ${span(wrong).split(" ").at(-1)}`} times too big.`;
  const [first, ...others] = list;
  if (wrong.length === 1) return `Distances in scale. Times too big: ${wrong[0].name} ${span(wrong)}.`;
  if (first.by < FITS) return `Distances and ${first.name} in scale, others ${span(wrong)} times too big.`;
  return `Distances in scale. Times too big: ${first.name} ${times(first.by)}, ${others.length === 1 ? others[0].name : "others"} ${span(others)}.`;
}

export function createTrueSizes(state, { renderer }) {
  const possible = () => state.simulation.turns && state.simulation.bodies.length > 0;

  return {
    // What the button and the line say now, or null.
    offer: () => (possible() ? { on: state.ui.real, line: sizeText(enlarged(state.simulation, state.camera.zoom, renderer.radiusOf), state.ui.real) } : null),

    press() {
      if (!possible()) return;
      state.ui.real = !state.ui.real;
      state.ui.hint = state.ui.real ? "This is how empty space is: bodies as large as they are for these distances. Zoom in to see them." : "Bodies are drawn too big again, so they are easy to see.";
    }
  };
}
