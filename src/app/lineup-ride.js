// Moves the view along a row of things of very different size: by the slider, or by itself from one to the next.
import { lineupText, rowOf } from "../simulation/lineup.js";

const RIDE_MS = 1600; // from one to the next

export function createLineupRide(state, { view, select, reducedMotion }) {
  let ride = null; // { from, to, startMs }

  // The panel tells about the one the row stands at.
  function goTo(along) {
    const before = Math.round(state.ui.along);
    state.ui.along = along;
    const at = Math.round(along);
    if (at !== before) select(rowOf(state.simulation)[at].body?.id ?? null);
    view.fit();
  }

  return {
    slide(along) {
      ride = null;
      goTo(along);
    },
    // To the next larger one, and from the last one back to the start.
    next() {
      const last = state.simulation.lineup.length - 1;
      const from = ride?.to ?? state.ui.along;
      const to = from >= last ? 0 : Math.floor(from) + 1;
      if (reducedMotion || to === 0) {
        ride = null;
        goTo(to);
      } else {
        ride = { from: state.ui.along, to, startMs: null };
      }
    },
    play(nowMs) {
      if (!ride) return;
      const taken = ride.startMs !== null && view.isAdjusted(); // a hand moved the map
      if (!state.simulation.lineup || taken || (!state.ui.along && ride.from)) {
        ride = null; // or the map was opened anew
        return;
      }
      ride.startMs ??= nowMs;
      const part = Math.min(1, (nowMs - ride.startMs) / RIDE_MS);
      goTo(ride.from + (ride.to - ride.from) * part * part * (3 - 2 * part));
      if (part === 1) ride = null;
    },
    // What the panel under the map shows; null on every other map.
    look() {
      const { lineup } = state.simulation;
      if (!lineup) return null;
      const at = Math.round(state.ui.along);
      return { along: state.ui.along, last: lineup.length - 1, text: lineupText(rowOf(state.simulation), at), end: at === lineup.length - 1 };
    }
  };
}
