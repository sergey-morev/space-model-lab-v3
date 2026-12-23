import { solverOf } from "../physics/solvers/index.js";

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
    const { waves, time } = simulation;
    panel.hidden = !waves;
    const label = waves ? "Newtonian + gravitational waves" : solverOf(simulation).id === "newton" ? newtonian : solverOf(simulation).name;
    if (physics.textContent !== label) physics.textContent = label;
    if (!waves) return;
    const parts = [];
    if (waves.frequency > 0) parts.push(`Waves: ${Math.round(waves.frequency / secondsPerUnit)} Hz`);
    if (waves.separation !== null) parts.push(`${Math.round(waves.separation * waves.config.km).toLocaleString("en-US")} km apart`);
    else if (waves.merged) parts.push(`Merged. ${Number(waves.merged.lost.toPrecision(2))} Suns of mass left as waves${waves.merged.thrown ? `, ${waves.merged.thrown} as glowing gas` : ""}`);
    const text = parts.join(" · ") || "No pair of black holes or neutron stars";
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
