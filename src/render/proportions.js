// Two ways to draw sizes. The usual one squeezes a billion times into a few pixels, so everything is easy to see.
// The other one keeps one rule for all: a body a thousand times wider is drawn ten times wider.
// True proportions would leave nothing but the Sun: Earth is 109 times narrower.
import { describe } from "../objects/catalog.js";

const LARGEST = 18; // pixels for the largest body a scene opens with
const SWELLING = 0.8; // how fast something wider than that still grows on the map, or a giant would cover everything
const SMALLEST = 1.2;
const radii = new WeakMap(); // objects never change, a slider makes a new one

export function trueRadius(body) {
  const { object } = body;
  if (!object) return null;
  if (!radii.has(object)) radii.set(object, describe(object).radius ?? null);
  return radii.get(object);
}

// What all sizes of a scene are compared with: the largest body it opens with, or the Sun on an empty map.
// It stays while bodies are changed, added or removed, so a slider changes the size of its own body only.
export const yardstickOf = (bodies) => Math.max(0, ...bodies.map((body) => trueRadius(body) ?? 0)) || 1;

// zoom in CSS pixels per unit: closer in, everything grows a little.
export const growth = (zoom) => Math.max(1, Math.min(2.2, (zoom / 60) ** 0.35));

export function relativeRadius(body, yardstick, zoom) {
  const radius = trueRadius(body);
  if (!radius) return body.visualRadius ?? 4;
  // The cloud around a comet is far wider than its nucleus.
  const least = body.object.kind === "comet" ? 3 : SMALLEST;
  const wide = Math.cbrt(radius / yardstick);
  return Math.max(least, LARGEST * growth(zoom) * (wide > 1 ? 1 + SWELLING * Math.log(wide) : wide));
}
