// Where Charon and the four small moons of Pluto were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris PLU060.
// Kilometers and kilometers per second from the center of Pluto, in the plane of its equator.
import { layFlat } from "./lay-flat.js";

export const PLUTO_IN_SUNS = 869.326 / 132712440041.94; // from the pull of both, in km3/s2, same source
const MOONS = Object.freeze({
  charon: [10996.28542545761, -16222.84134031683, -26.14938243084384, 0.1846659522148393, 0.1251488408595644, 0.0001368002280685392],
  styx: [-40297.51266773774, -9733.765027431986, -23.21500708559915, 0.04822918052639012, -0.137900484799074, -8.930725297345496e-05],
  nix: [-389.4573454849424, 46817.98486027392, 72.35281118732382, -0.1223237203974473, 0.0081385681126197, 9.531241828792682e-05],
  kerberos: [-987.6342387234054, -59660.32600905099, -393.687249257503, 0.1500633031804695, 0.00929063789530123, 0.0006405219754700737],
  hydra: [-37836.92967327134, -52968.28985896126, 210.4480626763598, 0.119012695250099, -0.06114126111381724, -0.0004065334435996212]
});

// For dwarf planets NASA counts as north the pole around which they turn counterclockwise. For Pluto that one points to the south
// side of the Solar System. All maps here are seen from the north side, so everything is turned over: Pluto and its moons go clockwise.
const turnedOver = ([x, y, z, u, v, w]) => [x, -y, -z, u, -v, -w];

// The same in units of a map: lengths of "au" astronomical units, times of "days" days.
export const moonOfPluto = (id, au, days) => layFlat(turnedOver(MOONS[id]), au, days);
