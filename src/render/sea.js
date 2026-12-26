// The sea around the Earth, drawn far too high: in true proportion a tide would be thinner than any line.
const LEAST = 0.05; // of the drawn radius: the sea at low water
const MOST = 0.5; // a tide of 1 m gets half of this, and no tide gets more, so the picture stays readable
const STEPS = 90;

// How far the water reaches in radii of the drawn Earth, in one direction.
export function reachOfSea({ low, spread, heightAt }, angle) {
  return 1 + LEAST + (spread > 0 ? MOST * spread / (spread + 1) * (heightAt(angle) - low) / spread : 0);
}

export function drawSea(context, tide, { x, y }, radius, ratio) {
  context.save();
  context.beginPath();
  for (let i = 0; i < STEPS; i += 1) {
    const angle = i * 2 * Math.PI / STEPS;
    const far = radius * reachOfSea(tide, angle);
    context[i ? "lineTo" : "moveTo"](x + far * Math.cos(angle), y + far * Math.sin(angle));
  }
  context.closePath();
  context.fillStyle = "#2f7fd06b";
  context.strokeStyle = "#8fd0ffd0";
  context.lineWidth = 1.2 * ratio;
  context.fill();
  context.stroke();
  context.restore();
}
