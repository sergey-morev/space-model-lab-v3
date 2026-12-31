// What gravitational waves carry away, and how long a pair would need without help from the map. Numbers in, numbers out.
import { HALF_HORIZON_KM } from "./waves.js";

const SPEED_OF_LIGHT = 299792.458; // km/s
const YEAR = 3.15576e7; // seconds
const SUN_ERG = 1.98841e33 * (SPEED_OF_LIGHT * 1e5) ** 2; // E = m c^2 for one Sun
const SUN_SHINES = 3.828e33 * YEAR * 1e10; // erg of light in 10 billion years, with the official brightness of the Sun of today

export const ergOf = (suns) => suns * SUN_ERG;

// The same energy as the light that so many stars like the Sun give in 10 billion years.
export const shiningSuns = (suns) => ergOf(suns) / SUN_SHINES;

// Peters (1964): how many years waves alone need to bring two compact bodies together from a round orbit of this width.
export const yearsToMerge = (one, other, km) => 5 / 256 * km ** 4 / (HALF_HORIZON_KM ** 3 * one * other * (one + other)) / SPEED_OF_LIGHT / YEAR;
