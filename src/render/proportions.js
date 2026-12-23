// Two ways to draw sizes. The usual one squeezes a billion times into a few pixels, so everything is easy to see.
// The other one keeps one rule for all: a body a thousand times wider is drawn ten times wider.
// True proportions would leave nothing but the Sun: Earth is 109 times narrower.
import { describe } from "../objects/catalog.js";

const LARGEST = 18; // pixels for the largest body on the map
const SMALLEST = 1.2;
const radii = new WeakMap(); // objects never change, a slider makes a new one

export function trueRadius(body) {
  const { object } = body;
  if (!object) return null;
  if (!radii.has(object)) radii.set(object, describe(object).radius ?? null);
  return radii.get(object);
}

export const largestOf = (bodies) => Math.max(0, ...bodies.map((body) => trueRadius(body) ?? 0));

// zoom in CSS pixels per unit: closer in, everything grows a little.
export const growth = (zoom) => Math.max(1, Math.min(2.2, (zoom / 60) ** 0.35));

export function relativeRadius(body, largest, zoom) {
  const radius = trueRadius(body);
  if (!radius || !largest) return body.visualRadius ?? 4;
  // The cloud around a comet is far wider than its nucleus.
  const least = body.object.kind === "comet" ? 3 : SMALLEST;
  return Math.max(least, LARGEST * growth(zoom) * Math.cbrt(radius / largest));
}
