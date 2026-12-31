// Moves the view along a row of things of very different size: by the slider, or by itself from one to the next.
import { lineupText, rowOf } from "../simulation/lineup.js";

const RIDE_MS = 1600; // from one to the next

export function createLineupRide(state, { view, select, reducedMotion }) {
  let ride = null; // { from, to, at, startMs }; at: where the ride left the view

  // The panel tells about the one the row stands at.
  function goTo(along) {
    const before = Math.round(state.ui.along);
    state.ui.along = along;
    const at = Math.round(along);
    if (at !== before) select(rowOf(state.simulation)[at].body?.id ?? null);
    view.fit();
  }

  return {
    // A new start of the map: the ride ends, and the row stands at its first place again.
    restart() {
      ride = null;
      if (!state.simulation.lineup) return;
      goTo(0);
      select(state.simulation.lineup[0]);
    },
    slide(along) {
      ride = null;
      goTo(along);
    },
    // To the next larger one, and from the last one back to the start.
    next() {
      const last = state.simulation.lineup.length - 1;
      const at = Math.round(state.ui.along); // the one the panel tells about, so that the button does what it says
      const to = at === last ? 0 : Math.min(last, (ride?.to ?? at) + 1);
      if (reducedMotion || to === 0) {
        ride = null;
        goTo(to);
      } else {
        ride = { from: state.ui.along, to, at: state.ui.along, startMs: null };
      }
    },
    play(nowMs) {
      if (!ride) return;
      const taken = ride.startMs !== null && view.isAdjusted(); // a hand moved the map
      if (!state.simulation.lineup || taken || state.ui.along !== ride.at) {
        ride = null; // or the map was opened anew
        return;
      }
      ride.startMs ??= nowMs;
      const part = Math.min(1, (nowMs - ride.startMs) / RIDE_MS);
      ride.at = ride.from + (ride.to - ride.from) * part * part * (3 - 2 * part);
      goTo(ride.at);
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
