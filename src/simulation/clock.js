import { APP_CONFIG } from "../config.js";

// Simulation steps in one tick for a position of the speed slider. From 10 up they are equal. Below, each notch is
// almost twice as slow as the one before, down to one step in 20 ticks at 1. Below 1 each notch is exactly twice as
// slow: 0 is one half, -4 is 1/32. The step itself never changes.
const USUAL = 10;
const AT_ONE = 0.05;
export const [SLOWEST, FASTEST] = [-4, 30];
export function stepsPerTick(speed) {
  if (speed >= USUAL) return speed;
  return speed >= 1 ? USUAL * (AT_ONE / USUAL) ** ((USUAL - speed) / (USUAL - 1)) : AT_ONE * 2 ** (speed - 1);
}

// Time of the simulation in one tick.
export const timePerTick = (speed, pace = 1) => stepsPerTick(speed) * APP_CONFIG.physics.timeStep * pace;

// The speed as the page writes it.
export const speedText = (speed) => (speed >= 1 ? String(speed) : `1/${2 ** (1 - speed)}`);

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
