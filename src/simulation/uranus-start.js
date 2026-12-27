// Where the five large moons of Uranus were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris URA184.
// Kilometers and kilometers per second from the center of Uranus, in the plane of its equator; the third number points out of it,
// to the north side of the Solar System. Seen from there Uranus and these moons really go clockwise.
import { layFlat } from "./lay-flat.js";

export const URANUS_IN_SUNS = 5793950.6103 / 132712440041.94; // from the pull of both, in km3/s2, same source
const MOONS = Object.freeze({
  miranda: [-109440.5384370897, -69369.65706562721, 7314.274850171496, -3.564105518669967, 5.643431609410354, 0.3531649194340636],
  ariel: [175620.6370392055, -75595.74824938153, 0.9630751617296482, -2.171510045460425, -5.054415364413311, -0.0002597286921421915],
  umbriel: [87664.80416905362, -251131.7950492946, -219.7145437550644, -4.412962802569028, -1.51985750583383, -0.002477471299648648],
  titania: [-89682.13413484611, -426680.9626853745, 703.8812304350722, -3.570451096243684, 0.7415488246361878, -0.002522084109831402],
  oberon: [-578720.9832951799, -75058.0997736356, 1410.621361488564, -0.407011341629993, 3.124545558018014, -0.006991302818203704]
});

// The same in units of a map: lengths of "au" astronomical units, times of "days" days.
export const moonOfUranus = (id, au, days) => layFlat(MOONS[id], au, days);
