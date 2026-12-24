// How far each body has turned on the screen (D-v3-086). How long a turn really takes comes from objects/turning.js.
import { describe, inferObject } from "../objects/catalog.js";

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

// Each frame adds a little to what was there. A body whose size or age changes turns on from where it is, only faster or slower.
// Returns the angle of a body in radians.
export function createSpin() {
  let seen = new Map();
  return (bodies, time) => {
    const next = new Map(bodies.map((body) => {
      const before = seen.get(body.id);
      const pace = paceOf(body, before); // turns in one second
      const share = before ? before.share + Math.max(0, time - before.time) * pace : time * pace;
      return [body.id, { share: share % 1, time, pace, mass: body.mass }];
    }));
    seen = next;
    return ({ id }) => 2 * Math.PI * next.get(id).share;
  };
}
