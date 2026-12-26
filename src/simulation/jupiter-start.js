// Where Jupiter's four large moons were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris JUP365.
// Kilometers and kilometers per second from the center of Jupiter, in the plane of its equator; the third number points out of it.
import { layFlat } from "./lay-flat.js";

export const JUPITER_IN_SUNS = 126686531.9 / 132712440041.94; // from the pull of both, in km3/s2, same source
const MOONS = Object.freeze({
  io: [395606.1733838709, 141741.8872515257, 189.1573917695059, -5.901610291958841, 16.36893388898594, -0.008283465721035554],
  europa: [-550086.8769330137, -373441.3030726971, 3004.633291923295, 7.818746808948386, -11.45481330118307, 0.09251029349055262],
  ganymede: [-800013.6895574973, -711009.0782943792, 2007.406695703336, 7.239924318581273, -8.122625759405912, -0.03361507999704383],
  callisto: [268135.1563866833, 1862471.511664024, -6375.706853918964, -8.115188443478589, 1.229849810881831, 0.006461202354324458]
});

// The same in units of a map: lengths of "au" astronomical units, times of "days" days.
export const moonStart = (id, au, days) => layFlat(MOONS[id], au, days);
