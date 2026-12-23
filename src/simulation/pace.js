// A clock for giants. Around a billion Suns everything moves thousands of times faster than around one,
// too fast for the fixed step and for the eye. So the sandbox clock runs slower instead: the step stays
// constant during an experiment and masses keep their real values. For gravity alone, a slower clock is the
// same as lighter bodies: the paths do not change.
const CALM_MASS = 50; // Suns; up to here the clock runs as always
const FEEL = 0.07; // how much of a mass difference is still seen as faster motion

const heaviest = (bodies) => bodies.reduce((most, body) => Math.max(most, body.mass), 0);

// Scenes tuned for their own heavy bodies keep the usual clock.
export const calmMassOf = (bodies = []) => Math.max(CALM_MASS, heaviest(bodies));

export function paceOf(bodies, calm = CALM_MASS) {
  const mass = heaviest(bodies);
  return mass <= calm ? 1 : (mass / calm) ** ((FEEL - 1) / 2);
}
