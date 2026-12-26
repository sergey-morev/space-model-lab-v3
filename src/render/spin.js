// How far each body has turned on the screen (D-v3-086). How long a turn really takes comes from objects/turning.js.
import { describe, inferObject } from "../objects/catalog.js";
import { turnedAt } from "./earth-look.js";

// Real turns take from half a second to dozens of years. Here ten times longer looks 1.6 times slower, so that one can
// see at a glance that Jupiter turns faster than Earth. hours: below 0 for a body that turns backwards.
const DAY = 14; // seconds for one turn of Earth
const QUICKEST = 1.1; // seconds. The two beams of a pulsar flash, and fast flashes can harm people with photosensitive epilepsy
export const secondsPerTurn = (hours) => Math.sign(hours) * Math.max(QUICKEST, DAY * (Math.abs(hours) / 24) ** 0.2);

// Bodies of invented scenes know only their mass. They turn like the object that the panel names for them.
const paceOf = (body, before) => {
  if (body.turn) return 1 / secondsPerTurn(body.turn);
  if (before?.mass === body.mass) return before.pace;
  const { turn } = describe(inferObject(body.mass));
  return turn ? 1 / secondsPerTurn(turn) : 0;
};

// By the clock of a map bodies turn as long as they really do, and stand still while it is paused. A fast clock would make
// them flicker, so none turns more often than once in LEAST seconds.
const LEAST = 2;
const byClock = (body, passed, seconds) => {
  const turns = 24 * Math.max(0, passed) / body.turn; // after a restart the clock is back at 0
  return Math.sign(turns) * Math.min(Math.abs(turns), seconds / LEAST);
};

// The Earth stands where it really was. From another time it turns on until it is there, never more often than once in EARTH_LEAST
// seconds: at the usual speed of its map it turns a little more than once a second.
const EARTH_LEAST = 0.75;
const isEarth = (body) => body.object?.named === "earth";
function towardsTruth(share, days, passed, seconds) {
  const most = seconds / EARTH_LEAST;
  if (Math.abs(passed) > most) return share + most;
  const missing = (((turnedAt(days) - share) % 1) + 1) % 1;
  return share + (missing > 1 - 1e-6 ? 0 : Math.min(missing, most));
}

// Each frame adds a little to what was there. A body whose size or age changes turns on from where it is, only faster or slower.
// days: the clock of the map, or nothing where turns are compressed as above. Returns the angle of a body in radians.
export function createSpin() {
  let [seen, clock] = [new Map(), null];
  return (bodies, time, days = null) => {
    if ((days === null) !== (clock === null)) seen = new Map(); // into the world of a planet or out of it: Jupiter opens with its Red Spot in front
    const passed = days === null ? null : days - (clock ?? days);
    clock = days;
    const next = new Map(bodies.map((body) => {
      const before = seen.get(body.id);
      const pace = paceOf(body, before); // turns in one second
      const seconds = before ? Math.max(0, time - before.time) : 0;
      const real = passed !== null && body.turn;
      const share = real && isEarth(body) ? (before ? towardsTruth(before.share, days, passed, seconds) : turnedAt(days)) : !before ? (real ? 0 : time * pace) : before.share + (real ? byClock(body, passed, seconds) : seconds * pace);
      return [body.id, { share: share % 1, time, pace, mass: body.mass }];
    }));
    seen = next;
    return ({ id }) => 2 * Math.PI * next.get(id).share;
  };
}
