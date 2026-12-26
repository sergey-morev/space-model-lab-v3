// Where the Moon and the Sun were on 1 January 2000 at noon, and how fast: NASA JPL, Horizons, ephemeris DE441.
// Kilometers and kilometers per second in the plane of the orbit of the Earth; the third number points out of it.
import { layFlat } from "./lay-flat.js";

const SUN_PULL = 132712440041.279; // km3/s2, all three from NASA JPL, Astrodynamic Parameters
export const EARTH_IN_SUNS = 398600.435507 / SUN_PULL;
export const MOON_IN_SUNS = 4902.800118 / SUN_PULL;

const MOON = [-291608.3841877129, -274979.7416731504, 36271.19662699287, 0.6435313889889519, -0.7309839826871004, -0.01150646473918648]; // from the center of the Earth
const SUN = [26502576.88971310, -144693955.6279910, 170.4331902042031, 29.78644078798413, 5.478176822344240, -4.197340759137802e-5]; // from the center of mass of Earth and Moon

export const moonOfEarth = (au, days) => layFlat(MOON, au, days);
export const sunOfEarth = (au, days) => layFlat(SUN, au, days);
