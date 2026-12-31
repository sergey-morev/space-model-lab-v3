// What a detector could tell from the waves of a pair: the pitch and its rise give the chirp mass, the strength then gives the distance.
// Abbott et al. 2016, "The basic physics of the binary black hole merger GW150914". Numbers in, numbers out.
// Seen from straight above, without the stretching by expanding space, and only while the orbits are round.
import { HALF_HORIZON_KM } from "./waves.js";

const SPEED_OF_LIGHT = 299792.458; // km/s
const KM_PER_MPC = 3.0856776e19;
const LIGHT_YEARS = 3.2615638e6; // in one megaparsec
const SUN_SECONDS = HALF_HORIZON_KM / SPEED_OF_LIGHT; // G M / c^3 for one Sun
const TURN = 2; // waves in one turn of the pair: on an orbit that is not round the tone has fallen by then
const STRAIGHT = 0.98; // pitch^(-8/3) has to fall along a straight line this well (square of the correlation)

export const ARM = 4000; // meters, one arm of LIGO
export const [NEAREST, FARTHEST] = [10, 1000]; // Mpc, for the slider

export const lightYears = (mpc) => mpc * LIGHT_YEARS;

// The mix of both masses that sets how fast the tone rises, in Suns.
export const chirpMass = (one, other) => (one * other) ** 0.6 / (one + other) ** 0.2;

// How fast pitch^(-8/3) falls, in hertz and seconds, tells the chirp mass.
export const massFromFall = (fall) => (5 / 256 * Math.PI ** (-8 / 3) * fall) ** 0.6 / SUN_SECONDS;

// The share by which lengths change. size: km, what the pair gives by itself, see recordWaves.
export const strengthAt = (size, mpc) => size / (mpc * KM_PER_MPC);

// How far such a pair must be: Mpc. loud: strength on arrival divided by pitch^(2/3), the same during the whole recording.
export const distanceFrom = (chirp, loud) => 4 * (chirp * SUN_SECONDS) ** (5 / 3) * Math.PI ** (2 / 3) * SPEED_OF_LIGHT / (loud * KM_PER_MPC);

// The slider: equal steps multiply the distance by the same number.
export const farOf = (share) => Number((NEAREST * (FARTHEST / NEAREST) ** share).toPrecision(3));
export const shareOf = (mpc) => Math.log(mpc / NEAREST) / Math.log(FARTHEST / NEAREST);

// Reads the recorded tone. mass is null while too little was heard. uneven: these orbits are not round, the simple formula does not fit.
export function readWaves({ heard }, secondsPerUnit) {
  if (!heard) return null;
  const { frequency, lowest, times, tones, both, size, loud, begun, last, uneven } = heard;
  const straight = both ** 2 / (times * tones);
  const ready = !uneven && (last - begun) * lowest > TURN && both < 0 && straight > STRAIGHT;
  return { hz: frequency / secondsPerUnit, size, loud: loud * secondsPerUnit ** (2 / 3), uneven, mass: ready ? massFromFall(-both / times * secondsPerUnit ** (8 / 3 - 1)) : null };
}
