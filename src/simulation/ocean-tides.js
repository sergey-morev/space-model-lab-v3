// How high the sea would stand on a calm Earth covered by water: the height of the tide in balance with gravity.
// Height = tidal potential / gravity (Balbus 2014, equation 2.1). The potential is taken whole and not as the usual
// first term, so it holds for a close Moon too (Furno and Kuehn 2007, equation 6). Heights of several bodies add up.
// Coasts, depth, friction and the turning of the Earth make real tides very different. Nothing here acts back on the motion.
import { AU_KM } from "../config.js";
import { radiusOnMap } from "./contact.js";
import { sunAt } from "./far-sun.js";

const PLACES = 180; // looked at around the Earth, two degrees apart
const WATER = [273, 373]; // K, at the pressure of our air
const SMALL = 0.01; // of the radius: above this the sea no longer rests on a round Earth and the rule ends
const COUNTS = 0.1; // of the tide of the Moon, chosen: a smaller share of the Sun is no longer told
const LINED_UP = 22.5; // degrees; chosen, a quarter of the way from new Moon to half Moon

// Height of the sea in radii of the planet. mass: compared with the planet. away: distance in radii of the planet.
// angle: from the direction to the body, seen from the center.
export function heightAt(mass, away, angle) {
  const toward = Math.cos(angle);
  return mass * (1 / Math.sqrt(away * away + 1 - 2 * away * toward) - 1 / away - toward / (away * away));
}

function rangeOf(earth, pulls) {
  let [high, low] = [-Infinity, Infinity];
  for (let i = 0; i < PLACES; i += 1) {
    const height = seaAt(pulls, i * 2 * Math.PI / PLACES);
    [high, low] = [Math.max(high, height), Math.min(low, height)];
  }
  // The highest place under a single body lies exactly below it, and between the places looked at otherwise.
  for (const { angle } of pulls) high = Math.max(high, seaAt(pulls, angle));
  return { high: high * earth, low: low * earth, spread: (high - low) * earth };
}

const seaAt = (pulls, angle) => pulls.reduce((sum, pull) => sum + heightAt(pull.mass, pull.away, angle - pull.angle), 0);

// The Earth of a map and the tide on it now, in meters. null: no Earth with a sea is there.
export function tideOn({ sea, bodies, au, sun, sunLate, time }) {
  if (!sea) return null;
  const earth = bodies.filter(({ object }) => object?.named === "earth").reduce((most, body) => (body.mass > (most?.mass ?? 0) ? body : most), null);
  if (!earth) return null;
  if (!(earth.object.temperature > WATER[0] && earth.object.temperature < WATER[1])) return { earth, dry: true };
  const radius = radiusOnMap(earth, au);
  const meters = radius * au * AU_KM * 1000;
  const from = (name, mass, { x, y }) => {
    const [dx, dy] = [x - earth.position.x, y - earth.position.y];
    return { name, mass: mass / earth.mass, away: Math.max(1.01, Math.hypot(dx, dy) / radius), angle: Math.atan2(dy, dx) };
  };
  const others = bodies.filter((body) => body !== earth);
  const pulls = others.map((body) => from(body.name, body.mass, body.position));
  if (sun) pulls.push({ ...from("Sun", 1, sunAt(sun, sunLate + time)), outside: true });
  const moon = others.length === 1 && others[0].object?.named === "moon" ? pulls[0] : null;
  const range = rangeOf(meters, pulls);
  const shares = pulls.map((pull) => ({ ...pull, spread: rangeOf(meters, [pull]).spread }));
  // With the Moon brought close the Sun hardly counts, and spring and neap tide mean nothing any more.
  const named = moon && sun && shares.at(-1).spread > COUNTS * shares[0].spread;
  return {
    earth, pulls: shares, ...range,
    beyond: range.high > SMALL * meters, phase: named ? phaseOf(moon.angle - pulls.at(-1).angle) : null,
    heightAt: (angle) => seaAt(pulls, angle) * meters
  };
}

// ahead: how far the Moon is ahead of the Sun in the sky, radians.
function phaseOf(ahead) {
  const degrees = Math.abs(Math.atan2(Math.sin(ahead), Math.cos(ahead))) * 180 / Math.PI;
  if (degrees < LINED_UP) return { tide: "spring", moon: "new Moon" };
  if (degrees > 180 - LINED_UP) return { tide: "spring", moon: "full Moon" };
  return Math.abs(degrees - 90) < LINED_UP ? { tide: "neap", moon: "half Moon" } : { tide: "between", moon: null };
}
