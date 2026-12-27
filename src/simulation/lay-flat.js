// Real places and speeds are three-dimensional, the map is flat.
import { AU_KM } from "../config.js";

// Distance, speed and direction of flight stay as they are, only the tilt goes. A moon that goes clockwise still does.
// Leaving out the third number instead made Europa run 3.6 degrees ahead within two years.
// In: kilometers and kilometers per second. Out: units of a map, lengths of "au" astronomical units, times of "days" days.
export function layFlat([x, y, z, u, v, w], au, days) {
  const far = Math.hypot(x, y, z);
  const [cos, sin] = [x / Math.hypot(x, y), y / Math.hypot(x, y)];
  const out = (x * u + y * v + z * w) / far;
  const along = (x * v < y * u ? -1 : 1) * Math.sqrt(u * u + v * v + w * w - out * out);
  const [length, speed] = [1 / (AU_KM * au), 86400 * days / (AU_KM * au)];
  return { x: far * cos * length, y: far * sin * length, vx: (out * cos - along * sin) * speed, vy: (out * sin + along * cos) * speed };
}
