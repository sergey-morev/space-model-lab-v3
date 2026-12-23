const clamp = (value) => Math.round(Math.max(0, Math.min(255, value)));
const hex = (rgb) => `#${rgb.map((value) => clamp(value).toString(16).padStart(2, "0")).join("")}`;

// Color of a glowing black body, computed for this project: Planck's law, seen by the standard eye (CIE 1931),
// on an sRGB screen, with the brightest channel full. object-check computes it again and compares.
const GLOW = [
  [1000, "#ff2f00"], [1150, "#ff4600"], [1350, "#ff5d00"], [1900, "#ff8700"], [2000, "#ff8d15"], [2200, "#ff982f"], [2850, "#ffb463"],
  [3600, "#ffcb91"], [4500, "#ffdebc"], [5500, "#ffeee1"], [6550, "#fff9ff"], [7850, "#e5e9ff"], [9650, "#d0dbff"], [11900, "#c1d1ff"],
  [14950, "#b5c9ff"], [24300, "#a6beff"], [40000, "#9fb8ff"]
];
export const glowColor = (kelvin) => stopColor(GLOW, kelvin);

// Color between [kelvin, "#rrggbb"] stops.
export function stopColor(stops, kelvin) {
  const next = stops.findIndex(([at]) => kelvin <= at);
  if (next === 0) return stops[0][1];
  if (next < 0) return stops[stops.length - 1][1];
  const [[from, a], [to, b]] = [stops[next - 1], stops[next]];
  const part = (kelvin - from) / (to - from);
  const channel = (text, i) => Number.parseInt(text.slice(1 + 2 * i, 3 + 2 * i), 16);
  return hex([0, 1, 2].map((i) => channel(a, i) + (channel(b, i) - channel(a, i)) * part));
}
