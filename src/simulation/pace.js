// A clock for giants. Around a billion Suns everything moves thousands of times faster than around one,
// too fast for the fixed step and for the eye. So the sandbox clock runs slower instead: the step stays
// constant during an experiment and masses keep their real values. For gravity alone, a slower clock is the
// same as lighter bodies: the paths do not change.
const CALM_MASS = 50; // Suns; up to here the clock runs as always
const FEEL = 0.07; // how much of a mass difference is still seen as faster motion

const heaviest = (bodies) => bodies.reduce((most, body) => Math.max(most, body.mass), 0);

// Scenes tuned for their own heavy bodies keep the usual clock.
export const calmMassOf = (bodies = []) => Math.max(CALM_MASS, heaviest(bodies));

// least: a mass the clock always counts with, for maps where things move fast although nothing heavy is left.
// quick: how much faster the clock runs where even the heaviest body is light, as around a planet.
export function paceOf(bodies, calm = CALM_MASS, least = 0, quick = 1) {
  const mass = Math.max(least, heaviest(bodies));
  return quick * (mass <= calm ? 1 : (mass / calm) ** ((FEEL - 1) / 2));
}
