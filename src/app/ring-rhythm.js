// Marks the place in the rings of Saturn that keeps time with Mimas, and brings the view close enough to see it.
import { rhythmOf } from "../simulation/rings.js";

const FILLS = 0.33; // of the shorter side of the map, from Saturn to Mimas

export function createRingRhythm(state, { view }) {
  const possible = () => {
    const { bodies, flat } = state.simulation;
    return Boolean(flat) && bodies.some(({ object }) => object?.named === "saturn") && bodies.some(({ object }) => object?.named === "mimas");
  };

  return {
    // What the button says now, or null. While Mimas flies away or falls in, there is nothing to mark, but the button stays.
    offer: () => (possible() ? { text: state.ui.rhythm ? "Hide the rhythm" : "Rhythm of the rings", on: state.ui.rhythm } : null),

    press() {
      if (!possible()) return;
      state.ui.rhythm = !state.ui.rhythm;
      const found = state.ui.rhythm && rhythmOf(state.simulation);
      if (!state.ui.rhythm) state.ui.hint = "The rings are drawn at their true width. What you see of them never changes here.";
      else if (!found) state.ui.hint = "Mimas does not circle Saturn now, so there is no rhythm.";
      if (!found) return;
      const { planet, moon } = found;
      const { width, height } = view.size();
      const zoom = FILLS * Math.min(width, height) / Math.hypot(moon.position.x - planet.position.x, moon.position.y - planet.position.y);
      if (zoom > state.camera.zoom) {
        state.ui.following = false;
        view.centerOn(planet.position);
        view.zoomBy(zoom / state.camera.zoom);
      }
      state.ui.hint = "Ice on the green circle goes around twice while Mimas does it once. The small tugs add up, and the bright B ring ends there. Drag Mimas: the circle moves.";
    }
  };
}
