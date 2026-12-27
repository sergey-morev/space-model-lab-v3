// Where two moons of Neptune were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris NEP098.
// Kilometers and kilometers per second from the center of Neptune, in the plane of its equator; the third number points out of it,
// to the north side of the Solar System. Proteus runs with the turning of Neptune, Triton against it on an orbit tilted by 157 degrees.
import { layFlat, tipDown } from "./lay-flat.js";

export const NEPTUNE_IN_SUNS = 6835099.97 / 132712440041.94; // from the pull of both, in km3/s2, same source
const MOONS = Object.freeze({
  proteus: [8322.895867404452, -117346.0687674705, -2182.991861095754, 7.60286313551121, 0.542675067647907, 0.01304885907822978],
  triton: tipDown([-174371.108025538, 285004.1307830881, 119126.2668245696, 3.822885186188966, 1.962391663745656, 0.9002734146098594])
});

// The same in units of a map: lengths of "au" astronomical units, times of "days" days.
export const moonOfNeptune = (id, au, days) => layFlat(MOONS[id], au, days);
