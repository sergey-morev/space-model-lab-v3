// Where the six inner large moons of Saturn were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris SAT441.
// Kilometers and kilometers per second from the center of Saturn, in the plane of its equator; the third number points out of it.
import { layFlat } from "./lay-flat.js";

export const SATURN_IN_SUNS = 37931206.234 / 132712440041.94; // from the pull of both, in km3/s2, same source
const MOONS = Object.freeze({
  mimas: [-180140.6070254126, -31354.17815755709, 1455.577744070071, 2.300240036697735, -14.33700909669115, 0.3825420387348115],
  enceladus: [-236696.2729023412, -10219.81009856361, -32.65557860375816, 0.5377221267849146, -12.68162884567826, -0.001300999383899271],
  tethys: [-292431.3425441638, -36084.78359581432, -5368.388394429665, 1.390710764796438, -11.26485926643464, 0.06428512185036883],
  dione: [-376069.7534713079, 21360.31495710967, -177.672012596212, -0.5559875862829404, -10.03250849614933, -0.001850060009135124],
  rhea: [323885.580321016, 416478.5189667332, 2679.268833711423, -6.692805336365613, 5.200829417925641, 0.01918264770420086],
  titan: [1241834.002655872, 184703.417670913, 6331.965030383049, -0.7548340192905338, 5.368277580865311, -0.02010449610308418]
});

// The same in units of a map: lengths of "au" astronomical units, times of "days" days.
export const moonOfSaturn = (id, au, days) => layFlat(MOONS[id], au, days);
