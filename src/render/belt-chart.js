// How many asteroids have orbits of each size: the gaps cannot be seen on the map, because every orbit is stretched.
const RANGE = [1.9, 5.6]; // AU
const BINS = 92;
const MARKS = [[2.502, "3:1"], [2.825, "5:2"], [3.28, "2:1"], [3.97, "Hildas"], [5.2, "Trojans"]];

export function drawBeltChart(context, sizes, { width, height }, ratio) {
  const wide = Math.min(width - 24 * ratio, 420 * ratio);
  const tall = Math.min(0.2 * height, 74 * ratio);
  const [left, base] = [12 * ratio, height - 24 * ratio];
  const counts = new Array(BINS).fill(0);
  for (const size of sizes) {
    const bin = Math.floor((size - RANGE[0]) / (RANGE[1] - RANGE[0]) * BINS);
    if (bin >= 0 && bin < BINS) counts[bin] += 1;
  }
  const most = Math.max(8, ...counts);
  const at = (size) => left + (size - RANGE[0]) / (RANGE[1] - RANGE[0]) * wide;
  context.save();
  context.fillStyle = "#0a0a0acc";
  context.fillRect(left - 6 * ratio, base - tall - 32 * ratio, wide + 12 * ratio, tall + 50 * ratio);
  context.fillStyle = "#c9b89c";
  counts.forEach((count, i) => context.fillRect(left + i * wide / BINS, base - tall * count / most, wide / BINS - 0.5 * ratio, tall * count / most));
  context.font = `${10 * ratio}px Inter, system-ui, sans-serif`;
  context.textAlign = "center";
  for (const [size, name] of MARKS) {
    context.fillStyle = "#8edbc855";
    context.fillRect(at(size) - 0.5 * ratio, base - tall - 2 * ratio, ratio, tall + 2 * ratio);
    context.fillStyle = "#a9d9cd";
    context.fillText(name, at(size), base - tall - 6 * ratio);
  }
  context.fillStyle = "#9a9a9a";
  for (const size of [2, 3, 4, 5]) context.fillText(String(size), at(size), base + 12 * ratio);
  context.textAlign = "left";
  context.fillText("Asteroids by size of orbit, in Earth-Sun distances", left, base - tall - 20 * ratio);
  context.restore();
}
