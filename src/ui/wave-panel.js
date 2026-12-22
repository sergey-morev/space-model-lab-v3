import { KM_PER_UNIT } from "../simulation/waves.js";

const WINDOW = 8; // time units shown

// The strip at the bottom of the map: how the waves stretch space, as a detector would record it.
export function initWavePanel(document) {
  const panel = document.getElementById("wave-panel");
  const readout = document.getElementById("wave-readout");
  const physics = document.getElementById("footer-physics");
  const newtonian = physics.textContent;
  const canvas = document.getElementById("wave-trace");

  return function update({ waves, time }, secondsPerUnit) {
    panel.hidden = !waves;
    const label = waves ? "Newtonian + gravitational waves" : newtonian;
    if (physics.textContent !== label) physics.textContent = label;
    if (!waves) return;
    const parts = [];
    if (waves.frequency > 0) parts.push(`Waves: ${Math.round(waves.frequency / secondsPerUnit)} Hz`);
    if (waves.separation !== null) parts.push(`${Math.round(waves.separation * KM_PER_UNIT).toLocaleString("en-US")} km apart`);
    else if (waves.merged) parts.push(`Merged. ${waves.merged.lost.toFixed(1)} Suns of mass left as waves`);
    const text = parts.join(" · ") || "No pair of black holes";
    if (readout.textContent !== text) readout.textContent = text;

    const ratio = window.devicePixelRatio || 1;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight].map((size) => Math.max(1, Math.round(size * ratio)));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);
    context.beginPath();
    const from = Math.max(0, time - WINDOW);
    for (const { time: at, angle, strength } of waves.history) {
      if (at >= from) context.lineTo((at - from) / WINDOW * width, height / 2 * (1 - 0.92 * strength * Math.cos(2 * angle)));
    }
    context.strokeStyle = "#8edbc8";
    context.lineWidth = 1.25 * ratio;
    context.lineJoin = "round";
    context.stroke();
  };
}
