// The speed test of several cases in a row, so that one screenshot tells what each way to compute gravity costs.
export const SPEED = 10;
export const CASES = Object.freeze([
  { name: "Solar System, Newton", scene: "solar-system", solver: "newton", many: 1 },
  { name: "Solar System, precise Newton", scene: "solar-system", solver: "precise", many: 1 },
  { name: "Solar System, Einstein", scene: "solar-system", solver: "einstein", many: 1 },
  { name: "Einstein, many asteroids", scene: "solar-system", solver: "einstein", many: 5 },
  { name: "Crowd of stars, Newton", scene: "star-crowd", solver: "newton", many: 1 },
  { name: "Crowd of stars, Einstein", scene: "star-crowd", solver: "einstein", many: 1 }
].map(Object.freeze));
const EACH = 5000; // milliseconds: two to get going, three to measure
const STALL = 1000;

// apply opens a case and starts its measuring anew; holds tells whether it still runs undisturbed;
// describe names what is on the map; restore brings back what was there before;
// letGo takes back only what the test itself has set, when someone takes over.
export function createSpeedSeries({ apply, holds, describe, restore, letGo }) {
  let [index, since, last] = [null, null, null];
  let rows = [];
  let stopped = false;
  const open = (next) => {
    [index, since, last] = [next, null, null];
    apply(CASES[next]);
  };

  return {
    state: () => ({ running: index !== null, index, name: CASES[index]?.name, total: CASES.length, speed: SPEED, rows, stopped }),
    start() {
      [rows, stopped] = [[], false];
      open(0);
    },
    close() {
      const running = index !== null;
      [index, rows, stopped] = [null, [], false];
      if (running) restore();
    },
    frame(now, reading) {
      if (index === null) return;
      if (!holds(CASES[index])) {
        // Someone has taken over: their choice stays, and half a test is not shown as a whole one.
        const test = CASES[index];
        [index, stopped] = [null, true];
        letGo(test);
        return;
      }
      if (since === null || now - last > STALL) since = now;
      last = now;
      if (now - since < EACH || !reading) return;
      rows.push({ name: CASES[index].name, what: describe(), ...reading });
      if (index + 1 < CASES.length) {
        open(index + 1);
      } else {
        index = null;
        restore();
      }
    }
  };
}
