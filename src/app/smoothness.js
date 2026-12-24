// Watches whether the page keeps up while the graphics card draws beauty, draws it simpler if it does not, and goes back to the plain drawing if that is not enough.
import { canGlow } from "../render/surface.js";

const SLOW_MS = 45; // under about 22 frames per second. A phone that saves power shows 30, which is fine.
const PAUSE_MS = 500; // longer waits come from a hidden tab, not from slow drawing
const WATCHED = 90; // frames

export function createSmoothness(state) {
  let last = null;
  let [seen, slow] = [0, 0];
  return function watch(nowMs) {
    const wait = nowMs - (last ?? nowMs);
    last = nowMs;
    if (!state.ui.beauty || !state.simulation.beautiful) {
      [seen, slow] = [0, 0];
      return;
    }
    if (!canGlow()) {
      state.ui.beauty = false;
      state.ui.hint = "This browser cannot draw what glows, so here is the plain drawing.";
      return;
    }
    if (wait <= 0 || wait > PAUSE_MS) return;
    seen += 1;
    if (wait > SLOW_MS) slow += 1;
    if (seen < WATCHED) return;
    if (slow > 0.7 * WATCHED && !state.ui.simple) {
      state.ui.simple = true;
      state.ui.hint = "This device is slow, so what glows is drawn with less detail.";
    } else if (slow > 0.7 * WATCHED) {
      state.ui.beauty = false;
      state.ui.hint = "This device is too slow for the beautiful drawing, so the plain one is back. The button Beauty turns it on again.";
    }
    [seen, slow] = [0, 0];
  };
}
