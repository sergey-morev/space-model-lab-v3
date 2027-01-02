import { solverOf } from "../physics/solvers/index.js";
import { pairGap } from "../simulation/waves.js";
import { drawChart } from "./chart.js";

const WINDOW = 8; // time units shown

// The strip at the bottom of the map: how the waves stretch space, as a detector would record it.
export function initWavePanel(document, sound) {
  const button = document.getElementById("wave-sound");
  button.addEventListener("click", () => {
    sound.toggle();
    button.textContent = sound.isOn() ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(sound.isOn()));
  });
  const panel = document.getElementById("wave-panel");
  const readout = document.getElementById("wave-readout");
  const physics = document.getElementById("footer-physics");
  const newtonian = physics.textContent;
  const canvas = document.getElementById("wave-trace");

  return function update(simulation, secondsPerUnit) {
    const { waves, time, rays, look } = simulation;
    panel.hidden = !waves;
    const label = waves ? "Newtonian + gravitational waves" : rays || look ? "Path of light by Einstein's exact law" : solverOf(simulation).id === "newton" ? newtonian : solverOf(simulation).name;
    if (physics.textContent !== label) physics.textContent = label;
    if (!waves) return;
    const parts = [];
    if (waves.frequency > 0) parts.push(`Waves: ${Math.round(waves.frequency / secondsPerUnit)} Hz`);
    const apart = waves.separation ?? pairGap(simulation.bodies); // before the first step nothing is recorded yet
    if (apart !== null) parts.push(`${Math.round(apart * waves.config.km).toLocaleString("en-US")} km apart`);
    else if (waves.merged) parts.push(`Merged. ${Number(waves.merged.lost.toPrecision(2))} Suns of mass left as waves${waves.merged.thrown ? `, ${waves.merged.thrown} as glowing gas` : ""}`);
    const text = parts.join(" · ") || "No pair of black holes or neutron stars";
    if (readout.textContent !== text) readout.textContent = text;

    const from = Math.max(0, time - WINDOW);
    drawChart(canvas, { color: "#8edbc8", line: 1.25 }, (context, width, height) => {
      for (const { time: at, angle, strength } of waves.history) {
        if (at >= from) context.lineTo((at - from) / WINDOW * width, height / 2 * (1 - 0.92 * strength * Math.cos(2 * angle)));
      }
    });
  };
}
