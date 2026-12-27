// Where Phobos and Deimos were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris MAR099.
// Kilometers and kilometers per second from the center of Mars, in the plane of its equator; the third number points out of it.
import { layFlat } from "./lay-flat.js";

export const MARS_IN_SUNS = 42828.375662 / 132712440041.94; // from the pull of both, in km3/s2, same source
const MOONS = Object.freeze({
  phobos: [-7771.918133988324, -5488.424742333546, 12.46983329161276, 1.219116412273486, -1.717365939593554, -0.02385119645289624],
  deimos: [-4533.249923773442, -22997.51585231807, -698.9874570653046, 1.325896169962274, -0.2603746527636873, -0.03373083536702992]
});

// The same in units of a map: lengths of "au" astronomical units, times of "days" days.
export const moonOfMars = (id, au, days) => layFlat(MOONS[id], au, days);
