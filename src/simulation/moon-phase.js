// The phase of the Moon as people on the Earth see it now. The Sun always lights the half that faces it; the rest is a matter of view.
import { sunAt } from "./far-sun.js";

// Each name covers an eighth of the way around, with new, half and full Moon in the middle of theirs, as for the tide.
const NAMES = ["New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Third quarter", "Waning crescent"];

// lit: share of the disc. null: the map has no Sun outside, or not both the Earth and the Moon.
export function moonPhase({ bodies, sun, clockBefore, time }) {
  if (!sun) return null;
  const [earth, moon] = ["earth", "moon"].map((name) => bodies.find(({ object }) => object?.named === name));
  if (!earth || !moon) return null;
  const place = sunAt(sun, clockBefore + time);
  const angle = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
  const ahead = angle(earth.position, moon.position) - angle(earth.position, place); // of the Sun, in the sky
  const part = ((ahead / (2 * Math.PI)) % 1 + 1) % 1;
  const lit = (1 + Math.cos(angle(moon.position, place) - angle(moon.position, earth.position))) / 2;
  return { lit, waxing: part < 0.5, name: NAMES[Math.round(part * 8) % 8] };
}
