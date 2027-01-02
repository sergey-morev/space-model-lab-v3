// What a black hole that does not spin looks like with a thin disc of gas around it, seen from far away. Numbers in, numbers out.
// Lengths are counted in radii of the horizon, so one picture is true for a hole of any mass. The paths of light follow light-path.js.
// The disc: Page and Thorne, 1974. How it is seen: Luminet, 1979.
import { EDGE, stepLight } from "./light-path.js";

export const INNER = 3; // closer in no gas can keep circling
export const [RIM, FADES] = [10, 8]; // chosen: here our disc ends, and from here on it fades
export const [STEEPEST, FIRST_TILT] = [85, 80]; // degrees; 0 is straight from above
const PICTURES = 3; // the disc is seen directly, around the hole, and once more as a thin ring; further rings are far too thin to see

// The light that leaves the disc, as a share of its brightest place. Derived here from equation 12 of Page and Thorne;
// the closed form in Luminet's equation 15 has one third where one half belongs, or it would not give the values and the figures of his own paper.
const shine = (r) => {
  const [root, three, six] = [Math.sqrt(2 * r), Math.sqrt(3), Math.sqrt(6)];
  return (root - six + three / 2 * Math.log((root + three) * (six - three) / ((root - three) * (six + three)))) / ((2 * r - 3) * root ** 5);
};
export const BRIGHTEST = 4.776; // the place of the brightest gas
const MOST = shine(BRIGHTEST);
export const lightOf = (r) => (r <= INNER || r >= RIM ? 0 : shine(r) / MOST * Math.min(1, (RIM - r) / (RIM - FADES)));

// By how much light is stretched on its way from gas at this distance: by gravity, and by the motion of the gas.
// across: how far the ray passes beside the axis of the disc, more than 0 on the side that moves away from us.
export const stretch = (r, across) => (1 + across / Math.sqrt(2 * r ** 3)) / Math.sqrt(1 - 1.5 / r);

// All paths in one table: aim times 1 / distance, for every aim and every angle around the hole, counted from us.
// The aims crowd around the edge of the shadow, where a hair decides between caught and free.
const [AIMS, ANGLES] = [640, 768]; // aims on each side of the edge
const [WIDEST, FINE, FARTHEST] = [RIM + 2.5, 1e-3, PICTURES * Math.PI];
const spread = [EDGE, WIDEST - EDGE].map((width) => Math.log(1 + width / FINE));
const GONE = -1; // the light is out in the open again and never comes back

let table = null;
function makeTable() {
  const rows = new Float32Array(2 * (AIMS + 1) * (ANGLES + 1));
  const step = FARTHEST / ANGLES;
  for (const side of [0, 1]) {
    for (let i = 0; i <= AIMS; i += 1) {
      const off = Math.max(1e-9, FINE * (Math.exp(spread[side] * i / AIMS) - 1));
      const aim = Math.max(1e-6, side ? EDGE + off : EDGE - off);
      let at = (side * (AIMS + 1) + i) * (ANGLES + 1);
      let [u, v] = [0, 1 / aim];
      let steps = aim < 0.5 ? 8 : 1; // light aimed at the middle falls in fast
      if (aim < 0.02) steps = 64;
      rows[at] = 0;
      for (let k = 1; k <= ANGLES; k += 1) {
        at += 1;
        for (let n = 0; n < steps && u >= 0 && u < 2; n += 1) [u, v] = stepLight(u, v, step / steps);
        rows[at] = u < 0 ? GONE : aim * Math.min(u, 2); // beyond the horizon only "inside" matters
      }
    }
  }
  return rows;
}

// How far from the hole the light with this aim is, at this angle around the hole from us. 1 or less: inside; Infinity: it has left.
export function distanceAt(aim, angle) {
  table ??= makeTable();
  const side = aim > EDGE ? 1 : 0;
  const row = Math.log(1 + Math.abs(aim - EDGE) / FINE) / spread[side] * AIMS;
  if (row >= AIMS) return side ? Infinity : 0;
  const column = angle / FARTHEST * ANGLES;
  const [i, k] = [Math.floor(row), Math.min(ANGLES - 1, Math.floor(column))];
  const [a, b] = [row - i, column - k];
  const at = (side * (AIMS + 1) + i) * (ANGLES + 1) + k;
  const [one, two, three, four] = [table[at], table[at + 1], table[at + ANGLES + 1], table[at + ANGLES + 2]];
  if (one < 0 || two < 0 || three < 0 || four < 0) return Infinity;
  const share = (1 - a) * ((1 - b) * one + b * two) + a * ((1 - b) * three + b * four);
  return share > 0 ? aim / share : Infinity;
}

// What is seen at a place beside the middle of the hole, from a given tilt. x to the right, y up.
// Returns { picture, r, across } of the gas there, or null. picture: 0 direct, 1 around the hole, 2 the ring.
// straight: as if light did not bend.
export function createLook(tilt, straight = false) {
  const [sine, cosine] = [Math.sin(tilt * Math.PI / 180), Math.cos(tilt * Math.PI / 180)];
  const found = { picture: 0, r: 0, across: 0 };
  const gas = (picture, r, x) => Object.assign(found, { picture, r, across: x * sine });

  function place(x, y) {
    const aim = Math.hypot(x, y);
    if (straight) {
      const r = Math.hypot(x, y / cosine);
      const hidden = aim < 1 && -y * sine / cosine < Math.sqrt(1 - aim * aim); // behind the hole
      return r > INNER && r < RIM && !hidden ? gas(0, r, x) : null;
    }
    if (aim === 0) return null;
    // The ray crosses the plane of the disc at this angle around the hole, and again after every half turn.
    const first = Math.atan2(cosine, -sine * y / aim);
    for (let picture = 0; picture < PICTURES; picture += 1) {
      const r = distanceAt(aim, first + picture * Math.PI);
      if (r <= 1 || r === Infinity) return null;
      if (r > INNER && r < RIM) return gas(picture, r, x); // the gas lets no light through
    }
    return null;
  }

  return {
    place,
    // Light that arrives from there, all colors together; 1 is what the brightest gas sends out.
    light(x, y) {
      const seen = place(x, y);
      return seen ? lightOf(seen.r) / stretch(seen.r, seen.across) ** 4 : 0;
    }
  };
}

// How many times brighter the side that comes toward us is than the other, for the brightest gas.
export function sidesOf(tilt, straight = false) {
  let [low, high] = [EDGE, WIDEST];
  for (let i = 0; i < 40; i += 1) {
    const middle = (low + high) / 2;
    if (distanceAt(middle, Math.PI / 2) < BRIGHTEST) low = middle;
    else high = middle;
  }
  const across = (straight ? BRIGHTEST : low) * Math.sin(tilt * Math.PI / 180);
  return (stretch(BRIGHTEST, across) / stretch(BRIGHTEST, -across)) ** 4;
}

export const tiltText = (tilt, straight) => {
  const height = 90 - tilt;
  const from = height === 90 ? "You look straight from above" : `You look from ${height}° above the disc`;
  const times = sidesOf(tilt, straight);
  return `${from}${straight ? ", in straight light" : ""}. ${times < 1.05 ? "All sides are equally bright" : `Left is ${times < 10 ? times.toFixed(1) : Math.round(times)} times brighter than right`}`;
};
export const NAMES = "White dashes: the horizon. Green dashes: the edge of the shadow. The hair-thin ring lies just outside it.";
export const STRAIGHT = "Now light goes straight, as if the hole did not bend it. The far side lies flat behind the hole, and nothing is seen around it.";

// The part of space the map shows: the whole disc, and room for the words above and below.
export function lookFrame({ width, height }) {
  const zoom = Math.min(width / (2 * (RIM + 1.5)), 0.64 * height / (2 * (RIM - 0.5)));
  return { zoom, center: { x: 0, y: -0.045 * height / zoom } };
}

// Where the words of the button Names belong, on the line through the middle: the top of the far side, the front edge, and the
// lower edge of what is seen around the hole, if the front of the disc leaves it free.
export function namesOf(tilt, straight = false) {
  const look = createLook(tilt, straight);
  const last = (way, picture, from) => {
    let end = null;
    for (let y = from; y < RIM + 2.5; y += 0.02) if (look.place(0, way * y)?.picture === picture) end = way * y;
    return end;
  };
  return { far: last(1, 0, 0.5), near: last(-1, 0, 0.02), under: straight ? null : last(-1, 1, EDGE) };
}
