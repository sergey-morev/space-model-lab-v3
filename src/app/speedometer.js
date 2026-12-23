// How well this device copes, over the last seconds: frames, the longest wait between two of them, the work in each,
// and which share of the time that should have passed on the map really passed.
const WINDOW = 3000; // milliseconds
const REFRESH = 1000;
const STALL = 1000; // a longer gap is a hidden tab, not a slow device

export function createSpeedometer({ ticksPerSecond }) {
  let frames = [];
  let last = null;
  let shown = null;
  let reading = null;
  const clear = () => { [frames, last, shown, reading] = [[], null, null, null]; };

  return {
    clear,
    // ticks: how many ticks of the map this frame really carried out, a fraction where steps were left out.
    // null while time on the map stands still.
    frame(now, { ticks, physics, drawing }) {
      const gap = last === null ? null : now - last;
      last = now;
      if (gap === null) return reading;
      if (gap > STALL) {
        clear();
        last = now;
        return null;
      }
      frames.push({ now, gap, ticks, physics, drawing });
      while (frames[0].now <= now - WINDOW) frames.shift();
      shown ??= now;
      if (now - shown < REFRESH) return reading;
      shown = now;
      const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
      const time = sum(frames, "gap");
      const moving = frames.filter((item) => item.ticks !== null);
      reading = {
        rate: 1000 * frames.length / time,
        longest: Math.max(...frames.map((item) => item.gap)),
        physics: sum(frames, "physics") / frames.length,
        drawing: sum(frames, "drawing") / frames.length,
        kept: moving.length ? Math.min(1, sum(moving, "ticks") * 1000 / ticksPerSecond / sum(moving, "gap")) : null
      };
      return reading;
    }
  };
}
