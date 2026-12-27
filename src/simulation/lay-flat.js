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

// An orbit far from the plane of the map, tipped into it around the line where the two meet. Left as it is, its flat picture would be
// squeezed, and the moon up to 2.4 degrees off along it, for the tilt of Triton. Which way it goes around stays.
export function tipDown([x, y, z, u, v, w]) {
  const [a, b, c] = [y * w - z * v, z * u - x * w, x * v - y * u]; // across the orbit
  const [line, whole, way] = [Math.hypot(a, b), Math.hypot(a, b, c), Math.sign(c)];
  const [cos, sin] = [-b / line, a / line]; // along the line where the planes meet
  const turned = (p, q, r) => {
    const along = p * cos + q * sin;
    const across = (-p * c * sin + q * c * cos + r * (a * sin - b * cos)) / whole; // within the orbit, a quarter turn further
    return [along * cos - way * across * sin, along * sin + way * across * cos, 0];
  };
  return [...turned(x, y, z), ...turned(u, v, w)];
}
