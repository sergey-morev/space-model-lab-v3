// The switches of the toolbar that change what is shown or how it is computed, each with a line that says what it means.
import { comparable } from "../simulation/apart.js";
import { SOLVERS } from "../physics/solvers/index.js";
import { canGlow } from "../render/surface.js";

// refillRocks gives the map its asteroids anew, restring the strings of stars that follow the orbits of one law; lawChosen starts a comparison of two laws anew; loadChanged tells that the work per step is different now.
export function createSwitches(state, { restartDrift, refillRocks, restring, lawChosen, loadChanged, zoneSeen }) {
  return {
    onToggleZone() {
      state.ui.zone = !state.ui.zone;
      if (!state.ui.zone) return;
      const { state: seen, from } = zoneSeen();
      state.ui.hint = {
        none: "Nothing here shines like a star, so there is no habitable zone.",
        seen: "Green: water could be liquid on a planet like Earth. Drag a planet in or out.",
        covered: "In this wide view the green zone is too small to see. Zoom in on the star.",
        outside: `The green zone is outside this picture. It begins ${from >= 1000 ? Math.round(from).toLocaleString("en-US") : Number(from?.toPrecision(2))} AU from the brightest star.`
      }[seen];
    },
    onToggleSizes() {
      state.ui.sizes = !state.ui.sizes;
      state.ui.real = false; // or this switch would change nothing one could see
      state.ui.hint = state.ui.sizes
        ? "Sizes compared: a body a thousand times wider is drawn ten times wider. What outgrows the largest body of the start grows more slowly. Black holes and neutron stars are drawn far larger than that, or you could not see them."
        : "Sizes made easy to see: small bodies are drawn much larger than they should be.";
    },
    onToggleBeauty() {
      state.ui.beauty = !state.ui.beauty && canGlow();
      state.ui.simple = false; // tried anew
      state.ui.hint = state.ui.beauty
        ? "Beauty: surfaces, flames, tails and discs are drawn. Computed are the side light comes from, where tails point, and how light bends around a black hole."
        : canGlow() ? "Plain drawing: only what the simulation follows. Easier for a slow device." : "This browser cannot draw it, so the plain drawing stays.";
    },
    onToggleSpeedTest() {
      state.ui.speedTest = !state.ui.speedTest;
    },
    onMoons(level) {
      state.ui.moons = level;
      if (level !== "off") state.ui.hint = `Zoom in on a planet${level === "all" ? ": small dots are moons of invented places" : ""}. Moons are drawn too close to it and on a slower clock of each planet, and gravity of other bodies does not move them.`;
    },
    onMany(value) {
      const { simulation } = state;
      simulation.many = Number(value);
      loadChanged();
      refillRocks();
      state.ui.hint = simulation.many > 1 ? "Five times as many. If time slows down, this device needs fewer." : simulation.many ? "The usual number of asteroids." : "Without asteroids the page has far less to compute.";
    },
    onSolver(id) {
      state.simulation.solver = id;
      state.ui.solver = id;
      loadChanged();
      restring();
      restartDrift();
      const { name, price, notice } = SOLVERS.find((solver) => solver.id === id);
      state.ui.hint = `${name}. ${price.split(". ")[0].replace(/\.$/, "")}. ${notice ?? (id === "newton" && comparable(state.simulation) ? "Compare shows how far bodies drift from their places." : "More in the panel: How gravity is computed.")}`;
      lawChosen();
    }
  };
}
