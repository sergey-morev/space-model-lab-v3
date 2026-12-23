import { APP_CONFIG } from "../config.js";

// Simulation steps in one tick for a position of the speed slider. From 10 up they are equal. Below, each notch is
// almost twice as slow as the one before, down to one step in 20 ticks. The step itself never changes.
const USUAL = 10;
const SLOWEST = 0.05;
export const stepsPerTick = (speed) => (speed >= USUAL ? speed : USUAL * (SLOWEST / USUAL) ** ((USUAL - speed) / (USUAL - 1)));

// Converts display-frame timestamps into whole fixed-rate ticks, so the
// simulation rate does not depend on the monitor refresh rate. Browser time
// only decides how many ticks run; it never becomes a physics dt.
export function createTickClock({ ticksPerSecond, maxCatchUpMs } = APP_CONFIG.simulation) {
  // Starting half a tick in keeps timestamp jitter on a display running at the
  // tick rate from alternating between zero and two ticks per frame.
  const initialPending = 0.5;
  let previousMs = null;
  let pending = initialPending;

  return {
    advance(nowMs) {
      const elapsedMs = previousMs === null ? 0 : Math.max(0, nowMs - previousMs);
      previousMs = nowMs;
      // Time beyond the cap (hidden tab, long stall) is dropped, not replayed.
      pending += Math.min(elapsedMs, maxCatchUpMs) * ticksPerSecond / 1000;
      const ticks = Math.floor(pending);
      pending -= ticks;
      return ticks;
    },
    reset() {
      previousMs = null;
      pending = initialPending;
    }
  };
}
