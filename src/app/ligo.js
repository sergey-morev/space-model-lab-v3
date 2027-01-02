// The part "What LIGO reads" of the merger scenes: how far away the visitor puts the pair, and the task with a hidden distance.
import { farOf, readWaves, shareOf } from "../simulation/wave-reading.js";

export function createLigo(state) {
  let scene = null; // what the scene says about its waves; a scene that is chosen, again or for the first time, starts from its own distance
  let open = false;
  let far, hidden, found;

  const turnTo = (waves) => {
    if (waves.config === scene) return;
    scene = waves.config;
    [far, hidden, found] = [scene.far, null, null];
  };

  return {
    startAnew() { scene = null; },
    onOpen() { open = !open; },
    onFar(share) {
      far = farOf(share);
      found = null;
    },
    // Hides a distance well away from the slider, or tells it.
    onHide() {
      if (hidden === null) [hidden, found] = [farOf((shareOf(far) + 0.15 + 0.7 * Math.random()) % 1), null];
      else [hidden, found] = [null, hidden];
    },
    look() {
      const { waves, daysPerUnit } = state.simulation;
      if (!waves) return null;
      turnTo(waves);
      return { open, far, share: shareOf(far), hidden, found, measured: scene.measured, merged: Boolean(waves.merged), pair: waves.heard?.pair, reading: readWaves(waves, daysPerUnit * 86400) };
    }
  };
}
