// The speed test on the map: numbers to compare devices and ways to compute gravity, meant for a screenshot.
import { solverOf } from "../physics/solvers/index.js";
import { speedText as positionText } from "../simulation/clock.js";

// Weightless points that move: asteroids, faint stars, stars and gas of galaxies.
export const dotsOf = ({ rocks, crowd, discs, cluster, tides }) => [rocks?.points, crowd?.points, discs?.stars, cluster?.small, tides?.debris, tides?.stones].reduce((sum, list) => sum + (list?.length ?? 0), 0);

export const countText = (simulation) => `${simulation.bodies.length} ${simulation.bodies.length === 1 ? "body" : "bodies"} and ${dotsOf(simulation)} dots`;

export function speedText({ simulation, ui }, reading, scene) {
  const what = `${countText(simulation)} · ${scene}\n${simulation.solvable ? `${solverOf(simulation).name} · ` : ""}speed ${positionText(ui.speed)}`;
  if (!reading) return `Measuring for a few seconds…\n${what}`;
  const { rate, longest, physics, drawing, kept } = reading;
  return [
    `${rate.toFixed(0)} frames per second · longest wait ${longest.toFixed(0)} ms`,
    `Each frame: physics ${physics.toFixed(1)} ms, drawing ${drawing.toFixed(1)} ms`,
    kept === null ? "Time stands still" : `Time on the map runs at ${(100 * kept).toFixed(0)}% of what it should`,
    what
  ].join("\n");
}

export function initSpeedPanel(document) {
  const panel = document.getElementById("speed-panel");
  const button = document.getElementById("toggle-speed-test");
  return function update(state, reading, scene) {
    panel.hidden = !state.ui.speedTest;
    button.setAttribute("aria-pressed", String(Boolean(state.ui.speedTest)));
    if (panel.hidden) return;
    const text = speedText(state, reading, scene);
    if (panel.textContent !== text) panel.textContent = text;
  };
}
