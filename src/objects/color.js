const clamp = (value) => Math.round(Math.max(0, Math.min(255, value)));
const hex = (rgb) => `#${rgb.map((value) => clamp(value).toString(16).padStart(2, "0")).join("")}`;

// Approximate color of a glowing black body (Tanner Helland's fit, 1000-40000 K).
export function glowColor(kelvin) {
  const t = Math.max(1000, Math.min(40000, kelvin)) / 100;
  return hex([
    t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332,
    t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755,
    t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04
  ]);
}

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
